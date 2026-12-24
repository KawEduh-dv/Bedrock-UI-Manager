// Apoio dos testes de trabalho não salvo: cada caso abre o Electron com perfil próprio
// e fecha a janela de verdade. Só o resultado das caixas nativas é simulado.
import { _electron } from 'playwright';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-unsaved-')));
const running = [];

export async function launch(profile) {
  const env = { ...process.env, STUDIO_TEST: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({
    args: ['.', '--user-data-dir=' + path.join(temp, profile)],
    env,
    timeout: 120000,
  });
  running.push(app);
  const p = await app.firstWindow();
  const errors = [];
  p.on('pageerror', error => errors.push(String(error?.message || error)));
  p.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.show();
    win.webContents.setBackgroundThrottling(false);
  });
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  return { app, p, errors };
}
export const dispose = async app => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(win => win.destroy())).catch(() => {});
  await app.close().catch(() => {});
};
// Rascunhos que estão de fato no disco, em userData/recovery.
export async function draftFiles(profile) {
  const names = await fs.readdir(path.join(temp, profile, 'recovery')).catch(() => []);
  return names.filter(name => name.endsWith('.json'));
}
// Caixas nativas não são automatizáveis: registra o que pediriam e devolve a resposta.
export const stubBox = (app, response) =>
  app.evaluate(({ dialog }, response) => {
    globalThis.__boxes = [];
    dialog.showMessageBox = async (_window, options) => {
      globalThis.__boxes.push(options || _window);
      return { response };
    };
  }, response);
export const boxes = app => app.evaluate(() => globalThis.__boxes);
export const stubSave = (app, file) =>
  app.evaluate(({ dialog }, file) => {
    globalThis.__saves = [];
    dialog.showSaveDialog = async (_window, options) => {
      globalThis.__saves.push(options || _window);
      return file ? { canceled: false, filePath: file } : { canceled: true };
    };
  }, file);
export const saves = app => app.evaluate(() => globalThis.__saves);
export const stubOpen = (app, files) =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
// Pede o fechamento como o X da janela. Devolve true se a janela fechou.
export async function requestClose(app, p, wait = 900) {
  const closed = p.waitForEvent('close', { timeout: wait }).then(
    () => true,
    () => false,
  );
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => {});
  return closed;
}
export async function openFile(app, p, file) {
  await stubOpen(app, [file]);
  await p.locator('#open').click({ force: true });
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument()?.name === name && !document.querySelector('dialog.operation-preview[open]'),
    path.basename(file),
    { timeout: 90000 },
  );
  await p.waitForTimeout(200);
}
export async function focusCode(p, needle) {
  await p.locator('#code').click({ force: true });
  await p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  await p.evaluate(needle => {
    const editor = window.studioTest.editor.workspace.editor,
      model = editor.getModel(),
      offset = model.getValue().indexOf(needle) + needle.length;
    editor.setPosition(model.getPositionAt(offset));
    editor.focus();
  }, needle);
}
// O botão fica dentro do menu Arquivo.
export const saveAll = p => p.evaluate(() => document.getElementById('saveall').click());
export const documentState = p =>
  p.evaluate(() => {
    const d = window.studioTest.getDocument();
    return { name: d.name, dirty: d.dirty, text: d.text };
  });
export const uiFile = async (name, data) => {
  const file = path.join(temp, name);
  await fs.writeFile(file, JSON.stringify(data, null, 2));
  return file;
};
export const screen = {
  namespace: 'r',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      {
        t: {
          type: 'image',
          texture: 'textures/ui/white_background',
          size: [80, 40],
          offset: [10, 20],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
        },
      },
      {
        lab: {
          type: 'label',
          text: 'Antes',
          size: [100, 12],
          offset: [10, 100],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
        },
      },
    ],
  },
};
export async function selectControl(p, name) {
  await p.evaluate(name => {
    const test = window.studioTest,
      item = test.getScene().items.find(node => node.runtimeName === name);
    test.selectItem(item);
  }, name);
  await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(group => (group.open = true)));
  await p.waitForTimeout(100);
}
export async function typeInField(p, field, text) {
  await field.scrollIntoViewIfNeeded();
  await field.click();
  await p.keyboard.press('Control+a');
  await p.keyboard.type(text);
}
// Roda os casos cujo nome casa com o argumento da linha de comando e informa todas as falhas.
export async function runCases(cases, title) {
  const only = new RegExp(process.argv[2] || '.'),
    failures = [];
  try {
    for (const [name, run] of Object.entries(cases)) {
      if (!only.test(name)) continue;
      const started = performance.now();
      try {
        await run();
        console.log('PASS', name, Math.round(performance.now() - started) + ' ms');
      } catch (error) {
        failures.push(name);
        console.log(
          'FAIL',
          name,
          '\n  ',
          String(error?.message || error)
            .split('\n')
            .slice(0, 6)
            .join('\n   '),
        );
      } finally {
        for (const app of running.splice(0)) await dispose(app);
      }
    }
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 500 }).catch(() => {});
  }
  if (failures.length) {
    console.log('\nFALHAS: ' + failures.length + '\n- ' + failures.join('\n- '));
    process.exit(1);
  }
  console.log('PASS ' + title);
}
