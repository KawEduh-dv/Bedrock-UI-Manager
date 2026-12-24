// Apoio dos testes de exportação pela interface. Só os diálogos nativos do sistema são substituídos:
// botões, menus, atalhos e o diálogo de compatibilidade são os reais.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { launchTestApp } from './launch-test-app.js';

export const manifestText = JSON.stringify(
  {
    format_version: 2,
    header: {
      name: 'Pack de teste',
      description: 'Temporário',
      uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce',
      version: [1, 0, 0],
      min_engine_version: [1, 21, 0],
    },
    modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
  },
  null,
  2,
);
// CRLF, comentário, número 1.50 e propriedade desconhecida: tudo que uma ida e volta pode perder.
export const screenText =
  '{\r\n  // comentario da tela\r\n  "namespace": "tela",\r\n  "main": { "type": "image", "texture": "textures/ui/foo", "size": [10, 10], "offset": [1.50, 2], "prop_desconhecida": { "a": [1, "b", null] } }\r\n}\r\n';
export const catalogText = '{\n  // lista do pack\n  "ui_defs": [\n    "ui/tela.json"\n  ]\n}\n';
export const pngBytes = await fs.readFile('public/branding/icon-64.png');

export async function writePack(root, { manifest = true } = {}) {
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(root, 'textures', 'ui'), { recursive: true });
  if (manifest) await fs.writeFile(path.join(root, 'manifest.json'), manifestText);
  await fs.writeFile(path.join(root, 'ui', '_ui_defs.json'), catalogText);
  await fs.writeFile(path.join(root, 'ui', 'tela.json'), screenText);
  await fs.writeFile(path.join(root, 'ui', 'outra.json'), '{"namespace":"outra","x":{"type":"panel"}}');
  await fs.writeFile(path.join(root, 'textures', 'ui', 'foo.png'), pngBytes);
}

// Abre o app com perfil próprio. O cenário recebe as ações de alto nível e, no fim, tudo é apagado.
// `prepare` monta o perfil antes do app abrir, para testar o que acontece ao iniciar.
// A base vanilla é só a que o cenário pedir, por `samples` ou pela biblioteca que `prepare` instalar: o
// resultado não depende dos samples da máquina, e o cenário sem base continua sem base.
export async function withApp(prefix, scenario, prepare, { samples = '' } = {}) {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix))),
    documents = path.join(temp, 'documentos'),
    home = path.join(temp, 'casa');
  await fs.mkdir(documents);
  await fs.mkdir(home);
  const env = {
    ...process.env,
    STUDIO_TEST: '1',
    STUDIO_TEST_DOCUMENTS: documents,
    STUDIO_SAMPLES: samples,
    USERPROFILE: home,
    HOME: home,
  };
  for (const name of ['ELECTRON_RUN_AS_NODE', 'OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'])
    delete env[name];
  await prepare?.(path.join(temp, 'profile'));
  const session = await launchTestApp({
    temp: path.join(temp, 'profile'),
    env,
    entry: 'test/redirected-documents-main.cjs',
  });
  try {
    const p = await session.firstWindow();
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
    // O aviso de base ausente é fixo e cobre o canto do Explorador. Ele tem teste próprio.
    await p.evaluate(() =>
      [...document.querySelectorAll('#vanilla-base-notice button')]
        .find(button => button.textContent === 'Agora não')
        ?.click(),
    );
    await session.show();
    await p.evaluate(() => {
      const t = window.studioTest;
      t.settings.set('preload', false);
      t.settings.set('autoSave', false);
    });
    await scenario(actions(session.app, p, temp));
    assert.deepEqual(errors, []);
  } finally {
    await session.close();
    assert.equal(path.dirname(temp), await fs.realpath(os.tmpdir()));
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
  }
}

function actions(app, p, temp) {
  const stubOpen = file =>
    app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, file);
  // Guarda o que o app pediu ao diálogo de salvar, para conferir pasta sugerida e quantidade.
  const stubSave = file =>
    app.evaluate(({ dialog }, file) => {
      globalThis.__saveDialogs = [];
      dialog.showSaveDialog = async (...args) => {
        const options = args.at(-1) || {};
        globalThis.__saveDialogs.push(options.defaultPath);
        const target = file === 'sugerido' ? options.defaultPath : file;
        return target ? { canceled: false, filePath: target } : { canceled: true };
      };
    }, file);
  const saveDialogs = () => app.evaluate(() => globalThis.__saveDialogs);
  // Responde às caixas nativas com o botão indicado e guarda o que elas perguntaram.
  const stubBox = response =>
    app.evaluate(({ dialog }, response) => {
      globalThis.__boxes = [];
      dialog.showMessageBox = async (...args) => {
        globalThis.__boxes.push(args.at(-1));
        return { response };
      };
    }, response);
  const boxes = () => app.evaluate(() => globalThis.__boxes);
  const menu = async command => {
    await p.locator('#studio-menu-file>summary').click();
    await p.locator(`[data-command-for="${command}"]`).click();
  };
  const toast = () => p.locator('#toast').textContent();
  const summary = () => p.getByRole('dialog', { name: 'Compatibilidade da exportação', exact: true });
  const openFolder = async dir => {
    await stubOpen(dir);
    await p.evaluate(async () => {
      const t = window.studioTest;
      await t.openFolder(await window.studio.folder());
    });
  };
  const openFile = async relative => {
    await p.locator(`button.addon-file-row[aria-label="${relative}"]`).click();
    await p.waitForFunction(
      name => window.studioTest.getDocument()?.name === name,
      relative.split('/').at(-1),
      { timeout: 60000 },
    );
  };
  const importArchive = async file => {
    await stubOpen(file);
    const before = await p.evaluate(() => window.studioTest.assets.project);
    await menu('archive');
    await p.waitForFunction(old => window.studioTest.assets.project !== old, before, { timeout: 120000 });
    await p.waitForFunction(() => !document.getElementById('archive').disabled);
    return p.evaluate(() => {
      const t = window.studioTest,
        source = t.assets.sources.get(t.assets.project);
      return { root: source.root, role: source.role, label: source.label };
    });
  };
  // Importação que pode reabrir o mesmo pack: o fim é o aviso, e não a troca de projeto.
  const importAgain = async file => {
    await stubOpen(file);
    await clearToast();
    await menu('archive');
    await p.waitForFunction(
      () => document.getElementById('toast').textContent && !document.getElementById('archive').disabled,
      null,
      { timeout: 120000 },
    );
    return toast();
  };
  // Digita de verdade no editor de código, depois do texto indicado.
  const typeAfter = async (needle, text) => {
    await p.locator('#code').click();
    await p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 60000 });
    await p.evaluate(needle => {
      const editor = window.studioTest.editor.workspace.editor,
        model = editor.getModel(),
        offset = model.getValue().indexOf(needle);
      if (offset < 0) throw Error('Trecho não encontrado: ' + needle);
      editor.setPosition(model.getPositionAt(offset + needle.length));
      editor.focus();
    }, needle);
    await p.keyboard.insertText(text);
    await p.waitForFunction(text => window.studioTest.getDocument().text.includes(text), text, {
      timeout: 30000,
    });
  };
  const ctrlS = async () => {
    await p.keyboard.press('Control+s');
  };
  const waitSaved = name =>
    p.waitForFunction(
      name => {
        const d = window.studioTest.getDocument();
        return d.name === name && !d.dirty;
      },
      name,
      { timeout: 30000 },
    );
  // Devolve o texto do diálogo de compatibilidade e o fecha sem exportar quando ele bloqueia.
  const confirmSummary = async () => {
    const dialog = summary();
    await dialog.waitFor({ state: 'visible', timeout: 60000 });
    const text = await dialog.innerText(),
      proceed = dialog.getByRole('button', { name: 'Continuar exportação', exact: true });
    if (await proceed.isVisible()) {
      await proceed.click();
      return { text, blocked: false };
    }
    await dialog.getByRole('button', { name: 'Voltar', exact: true }).click();
    return { text, blocked: true };
  };
  const clearToast = () =>
    p.evaluate(() => {
      document.getElementById('toast').textContent = '';
    });
  const exportZip = async file => {
    await stubSave(file);
    await clearToast();
    await p.locator('#resources').evaluate(button => button.click());
    await p.locator('#export-zip').click();
    const review = await confirmSummary();
    if (!review.blocked) await p.waitForFunction(() => document.getElementById('toast').textContent, null);
    await p.evaluate(() => document.getElementById('resource-dialog')?.close());
    return { ...review, toast: await toast() };
  };
  const exportFolder = async parent => {
    await fs.mkdir(parent, { recursive: true });
    await stubOpen(parent);
    await clearToast();
    await menu('export-folder');
    const review = await confirmSummary();
    if (!review.blocked) await p.waitForFunction(() => document.getElementById('toast').textContent, null);
    const folders = await fs.readdir(parent);
    return { ...review, toast: await toast(), folder: folders[0] && path.join(parent, folders[0]), folders };
  };
  const zipEntries = async file => unzipSync(new Uint8Array(await fs.readFile(file)));
  return {
    app,
    p,
    temp,
    stubOpen,
    stubSave,
    saveDialogs,
    stubBox,
    boxes,
    menu,
    toast,
    openFolder,
    openFile,
    importArchive,
    importAgain,
    typeAfter,
    ctrlS,
    waitSaved,
    exportZip,
    exportFolder,
    zipEntries,
  };
}
