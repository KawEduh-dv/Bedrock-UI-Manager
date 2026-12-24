// DADOS-21, BLD-10: a segunda execução no mesmo perfil foca a janela aberta, abre os arquivos
// pedidos e sai. Perfis diferentes continuam independentes.
//
//   node test/single-instance-ui.js [regex do nome do caso]
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const electronPath = createRequire(import.meta.url)('electron');
const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-instancia-ui-')));
const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const body = text =>
  JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2) + '\n';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function launch(profile, extra = []) {
  const app = await _electron.launch({ args: ['.', '--user-data-dir=' + profile, ...extra], env, timeout: 120000 });
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  // A janela de teste fica oculta e a pessoa está usando a máquina: o foco é anotado, não executado.
  await app.evaluate(({ BrowserWindow }) => {
    globalThis.focusCalls = [];
    const win = BrowserWindow.getAllWindows()[0];
    for (const method of ['show', 'focus', 'restore'])
      win[method] = () => globalThis.focusCalls.push(method);
  });
  return { app, p };
}
const close = async app => {
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
};
// A segunda execução é um processo de verdade, como um duplo clique: sem Playwright por cima.
function secondRun(profile, files = [], options = {}) {
  const child = spawn(electronPath, ['.', '--user-data-dir=' + profile, ...files], {
    env,
    stdio: 'ignore',
    ...options,
  });
  const exited = new Promise(resolve => child.once('exit', code => resolve({ code })));
  return { child, exited };
}
async function finishes(run, ms = 20000) {
  const outcome = await Promise.race([run.exited, sleep(ms).then(() => 'continua aberta')]);
  if (outcome === 'continua aberta') run.child.kill();
  assert.deepEqual(outcome, { code: 0 }, 'a segunda execução deveria sair sozinha');
}
const tabs = p =>
  p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent.trim()));
const windows = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
// O rascunho guardado em userData/recovery, que é o que precisa ficar no perfil da janela que continua.
const draftHolds = async (profile, text) => {
  const folder = path.join(profile, 'recovery'),
    names = await fs.readdir(folder).catch(() => []);
  for (const name of names)
    if (name.endsWith('.json') && (await fs.readFile(path.join(folder, name), 'utf8')).includes(text)) return true;
  return false;
};
const waitDraft = async (profile, text) => {
  for (const limit = Date.now() + 10000; Date.now() < limit; await sleep(100))
    if (await draftHolds(profile, text)) return;
  throw Error('O rascunho não chegou ao disco: ' + text);
};
const waitTab = (p, name) =>
  p.waitForFunction(
    name => [...document.querySelectorAll('#tabs .tab')].some(tab => tab.textContent.includes(name)),
    name,
    { timeout: 20000 },
  );

const cases = {
  async 'segunda execução foca a janela aberta, abre o arquivo pedido e sai'() {
    const profile = path.join(temp, 'p-abre'),
      file = path.join(temp, 'ação segunda 日本語.json');
    await fs.writeFile(file, body('segunda'));
    const { app, p } = await launch(profile);
    try {
      await finishes(secondRun(profile, [file]));
      await waitTab(p, 'ação segunda 日本語.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      assert.equal(await windows(app), 1, 'abriu outra janela');
      const state = await p.evaluate(() => {
        const d = window.studioTest.getDocument();
        return { path: d.path, dirty: d.dirty, text: d.text };
      });
      assert.equal(state.path, file);
      assert.equal(state.dirty, false);
      assert.match(state.text, /segunda/);
      assert.deepEqual(await app.evaluate(() => globalThis.focusCalls), ['show', 'focus']);
    } finally {
      await close(app);
    }
  },
  async 'sem arquivo a segunda execução só traz a janela, que volta se estava minimizada'() {
    const profile = path.join(temp, 'p-foco');
    const { app, p } = await launch(profile);
    try {
      await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0].isMinimized = () => true;
      });
      const before = await tabs(p);
      await finishes(secondRun(profile));
      await p.waitForTimeout(400);
      assert.deepEqual(await app.evaluate(() => globalThis.focusCalls), ['restore', 'show', 'focus']);
      assert.deepEqual(await tabs(p), before);
      assert.equal(await windows(app), 1);
    } finally {
      await close(app);
    }
  },
  async 'vários arquivos abrem em ordem e caminho relativo vale da pasta de quem pediu'() {
    const profile = path.join(temp, 'p-varios'),
      dir = path.join(temp, 'varios');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'um.json'), body('um'));
    await fs.writeFile(path.join(dir, 'dois.json'), body('dois'));
    await fs.writeFile(path.join(dir, 'textos.lang'), 'chave=valor\n');
    const { app, p } = await launch(profile);
    try {
      const appFolder = process.cwd();
      await finishes(
        secondRun(profile, [path.relative(appFolder, path.join(dir, 'um.json')), path.join(dir, 'dois.json')]),
      );
      await waitTab(p, 'dois.json');
      assert.deepEqual((await tabs(p)).slice(-2), ['um.json', 'dois.json']);
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().name), 'dois.json');
    } finally {
      await close(app);
    }
  },
  async 'arquivo que já está aberto só volta para a aba dele, sem perder a edição'() {
    const profile = path.join(temp, 'p-aberto'),
      file = path.join(temp, 'aberto.json'),
      other = path.join(temp, 'outro.json');
    await fs.writeFile(file, body('orig'));
    await fs.writeFile(other, body('outro'));
    const { app, p } = await launch(profile);
    try {
      await finishes(secondRun(profile, [file]));
      await waitTab(p, 'aberto.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      await p.evaluate(() => {
        const t = window.studioTest;
        t.getDocument().edit(['main', 'text'], 'editado');
        t.render();
      });
      await finishes(secondRun(profile, [other]));
      await waitTab(p, 'outro.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      await finishes(secondRun(profile, [file]));
      await p.waitForFunction(() => window.studioTest.getDocument().name === 'aberto.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      const state = await p.evaluate(() => ({
        dirty: window.studioTest.getDocument().dirty,
        text: window.studioTest.getDocument().text,
      }));
      assert.equal(state.dirty, true);
      assert.match(state.text, /editado/);
      assert.equal((await tabs(p)).filter(tab => tab.includes('aberto.json')).length, 1);
    } finally {
      await close(app);
    }
  },
  async 'arquivo que não dá para abrir explica sem atrapalhar os outros do mesmo pedido'() {
    const profile = path.join(temp, 'p-recusa'),
      good = path.join(temp, 'bom.json'),
      zip = path.join(temp, 'pacote.mcpack');
    await fs.writeFile(good, body('bom'));
    await fs.writeFile(zip, 'nao abre por aqui');
    const { app, p } = await launch(profile);
    try {
      await finishes(secondRun(profile, [path.join(temp, 'nao-existe.json'), zip, good]));
      await waitTab(p, 'bom.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      await p.waitForFunction(() => document.getElementById('toast').classList.contains('lasting'));
      const shown = await p.locator('#toast').textContent();
      assert.match(shown, /^Não foi possível abrir: /);
      assert.match(shown, /pacote\.mcpack/);
      assert.doesNotMatch(shown, /ENOENT|realpath/);
      await p.evaluate(() => document.querySelector('#toast .toast-actions button:last-child').click());
      await p.waitForFunction(() => /nao-existe\.json/.test(document.getElementById('toast').textContent));
      assert.doesNotMatch(await p.locator('#toast').textContent(), /ENOENT|realpath/);
    } finally {
      await close(app);
    }
  },
  async 'arquivo pedido na primeira execução abre sozinho quando o editor fica pronto'() {
    const file = path.join(temp, 'primeira.json');
    await fs.writeFile(file, body('primeira'));
    const { app, p } = await launch(path.join(temp, 'p-primeira'), [file]);
    try {
      await waitTab(p, 'primeira.json');
      assert.equal(await windows(app), 1);
    } finally {
      await close(app);
    }
  },
  async 'rascunho aberto pela segunda execução fica no perfil da janela que continua'() {
    const profile = path.join(temp, 'p-rascunho'),
      file = path.join(temp, 'rascunho.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(profile);
    try {
      await finishes(secondRun(profile, [file]));
      await waitTab(p, 'rascunho.json');
      await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
      await p.evaluate(() => {
        const t = window.studioTest;
        t.writeNodeProperties(t.getScene().items.find(node => node.value.type === 'label'), {
          text: 'rascunho-da-segunda',
        });
      });
      await waitDraft(profile, 'rascunho-da-segunda');
      // Armazenamento único: histórico e recuperação abrem normalmente nesta janela.
      assert.equal(
        await p.evaluate(
          () =>
            new Promise(resolve => {
              const request = indexedDB.open('instancia-unica', 1);
              request.onupgradeneeded = () => request.result.createObjectStore('s');
              request.onsuccess = () => {
                request.result.close();
                resolve('ok');
              };
              request.onerror = () => resolve(request.error?.message);
            }),
        ),
        'ok',
      );
    } finally {
      await close(app);
    }
    const again = await launch(profile);
    try {
      await again.p
        .locator('dialog.recovery-dialog')
        .getByRole('button', { name: 'Restaurar todos', exact: true })
        .click();
      await waitTab(again.p, 'rascunho.json · recuperado');
      assert.match(
        await again.p.evaluate(() => window.studioTest.getDocument().text),
        /rascunho-da-segunda/,
      );
    } finally {
      await close(again.app);
    }
  },
  async 'perfis diferentes continuam independentes, cada um com a sua janela'() {
    const first = await launch(path.join(temp, 'p-um'));
    let second;
    try {
      second = await launch(path.join(temp, 'p-dois'));
      await second.p.evaluate(() => localStorage.setItem('quem', 'dois'));
      assert.equal(await first.p.evaluate(() => localStorage.getItem('quem')), null);
      assert.equal(await windows(first.app), 1);
      assert.equal(await windows(second.app), 1);
      assert.deepEqual(await first.app.evaluate(() => globalThis.focusCalls), []);
    } finally {
      if (second) await close(second.app);
      await close(first.app);
    }
  },
  async 'depois de fechar, o mesmo perfil abre de novo normalmente'() {
    const profile = path.join(temp, 'p-reabre');
    const first = await launch(profile);
    await close(first.app);
    const again = await launch(profile);
    try {
      assert.equal(await windows(again.app), 1);
    } finally {
      await close(again.app);
    }
  },
};

let failed = 0;
try {
  for (const [name, run] of Object.entries(cases)) {
    if (!only.test(name)) continue;
    try {
      await run();
      console.log('PASS', name);
    } catch (error) {
      failed++;
      console.log('FAIL', name, '\n  ', String(error?.stack || error).slice(0, 700));
    }
  }
} finally {
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
if (failed) process.exit(1);
