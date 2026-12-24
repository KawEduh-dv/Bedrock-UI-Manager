// UX-05 e DADOS-19: Salvar no original fica indisponível em referência protegida e nada grava nela.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-referencia-ui-ação-'))),
  reference = path.join(temp, 'referência'),
  project = path.join(temp, 'projeto'),
  file = path.join(reference, 'ui', 'ref.json'),
  host = path.join(project, 'ui', 'host.json'),
  editable = path.join(project, 'ui', 'editavel.json'),
  copy = path.join(temp, 'cópia.json');
const control = text =>
  JSON.stringify({
    namespace: 'ref',
    base: { type: 'panel', size: [200, 120], controls: [{ caption: { type: 'label', text, size: [120, 24] } }] },
  });
await fs.mkdir(path.dirname(file), { recursive: true });
await fs.mkdir(path.dirname(host), { recursive: true });
await fs.writeFile(file, control('Referência'));
await fs.writeFile(host, JSON.stringify({ namespace: 'host', 'main@ref.base': {} }));
await fs.writeFile(editable, JSON.stringify({ namespace: 'e', main: { type: 'label', text: 'Livre', size: [100, 20] } }));
const digest = async target => createHash('sha256').update(await fs.readFile(target)).digest('hex'),
  original = await digest(file),
  untouched = async () => {
    assert.equal(await digest(file), original, 'a referência mudou no disco');
    assert.deepEqual((await fs.readdir(path.dirname(file))).sort(), ['ref.json'], 'nada novo na pasta protegida');
  };
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const stubOpen = target =>
  app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] });
  }, target);
const stubSave = target =>
  app.evaluate(({ dialog }, target) => {
    globalThis.saveDialogs = 0;
    dialog.showSaveDialog = async () => {
      globalThis.saveDialogs++;
      return target ? { canceled: false, filePath: target } : { canceled: true };
    };
  }, target);
const saveDialogs = () => app.evaluate(() => globalThis.saveDialogs);
const openFile = target =>
  p.evaluate(async target => {
    const t = window.studioTest;
    t.addDocument(await window.studio.read(target));
  }, target);
const current = () =>
  p.evaluate(() => {
    const d = window.studioTest.getDocument();
    return { name: d.name, path: d.path, dirty: d.dirty, readOnly: d.readOnly };
  });
const editReference = value =>
  p.evaluate(value => {
    const t = window.studioTest;
    t.getDocument().edit(['base', 'controls', 0, 'caption', 'text'], value);
    t.render();
  }, value);
const menuItem = async () => {
  await p.locator('#studio-menu-file>summary').click();
  // O menu copia o estado dos comandos no evento toggle, que chega depois do clique.
  await p.waitForTimeout(150);
  const item = p.locator('[data-command-for="save-original"]'),
    state = { disabled: await item.isDisabled(), title: await item.getAttribute('title') };
  await p.locator('#studio-menu-file>summary').click();
  return state;
};
const pressSave = async () => {
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
};
const waitToast = expected =>
  p.waitForFunction(
    source => new RegExp(source).test(document.getElementById('toast').textContent),
    expected.source,
    { timeout: 20000, polling: 50 },
  );
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  await stubOpen(project);
  await p.locator('#folder').click();
  await p.waitForFunction(() => window.studioTest.assets.documents.some(d => d.namespace === 'host'));
  await stubOpen(reference);
  await p.evaluate(async () => {
    const t = window.studioTest;
    await t.openFolder(await window.studio.addSource({ mount: '' }));
  });

  // Documento protegido: o item fica indisponível, com o motivo à vista.
  await openFile(file);
  assert.equal((await current()).readOnly, true);
  await editReference('Alterado');
  const blocked = await menuItem();
  assert.equal(blocked.disabled, true, 'Salvar no original precisa ficar indisponível');
  assert.match(blocked.title || '', /referência protegida/);
  assert.match(blocked.title, /cópia/);
  await p.evaluate(() => document.getElementById('save-original').click());
  await p.waitForTimeout(400);
  await untouched();

  // Nem pelo canal de salvamento nem pela função do aplicativo.
  const refusal = await p.evaluate(async file => {
    const d = window.studioTest.getDocument();
    return window.studio.save({ file, text: d.text, original: true, expected: d.saved }).then(
      () => '',
      error => error.message,
    );
  }, file);
  assert.match(refusal, /referência protegida/);
  await p.evaluate(() => {
    const t = window.studioTest;
    return t.save(false, t.getDocument(), true).catch(error => {
      document.getElementById('toast').textContent = error.message;
    });
  });
  await waitToast(/referência protegida/);
  await untouched();
  assert.equal((await current()).readOnly, true);
  assert.equal((await current()).dirty, true);
  assert.match(await p.locator('#tabs button.active').textContent(), /◇/);

  // Ctrl+S nunca grava na referência: cancelar mantém tudo, e a pasta protegida é recusada.
  await stubSave(null);
  await pressSave();
  await p.waitForTimeout(600);
  assert.equal(await saveDialogs(), 1, 'Ctrl+S em referência pergunta onde gravar');
  await untouched();
  assert.equal((await current()).readOnly, true);
  await stubSave(path.join(reference, 'ui', 'outro.json'));
  await pressSave();
  await waitToast(/somente leitura/);
  await untouched();
  assert.equal((await current()).path, file);
  assert.equal((await current()).readOnly, true);

  // O estado acompanha a aba ativa.
  await openFile(editable);
  assert.equal((await menuItem()).disabled, false, 'documento editável mantém o item disponível');
  await p.evaluate(() => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], 'Gravado no original');
    t.render();
  });
  await p.locator('#studio-menu-file>summary').click();
  await p.locator('[data-command-for="save-original"]').click();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.match(await fs.readFile(editable, 'utf8'), /Gravado no original/);
  await p.locator('#tabs button', { hasText: 'ref.json' }).click();
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'ref.json');
  assert.equal((await menuItem()).disabled, true);

  // Definição herdada de uma referência protegida também vale: o alvo é o arquivo da definição.
  await openFile(host);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectEditingDefinition(t.getScene().items.find(n => n.value.type === 'panel'));
  });
  await p.waitForFunction(() => window.studioTest.getEditDocument().name === 'ref.json');
  assert.equal((await menuItem()).disabled, true, 'definição protegida em edição mantém o item indisponível');

  // Salvar cria a cópia: a aba passa para ela, livre, e a referência continua igual.
  await p.locator('#tabs button', { hasText: 'ref.json' }).click();
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'ref.json');
  await stubSave(copy);
  await pressSave();
  await p.waitForFunction(name => window.studioTest.getDocument().name === name, path.basename(copy));
  assert.deepEqual(await current(), { name: path.basename(copy), path: copy, dirty: false, readOnly: false });
  assert.match(await fs.readFile(copy, 'utf8'), /Alterado/);
  await untouched();
  assert.equal((await menuItem()).disabled, false, 'a cópia é editável e o item volta');
  console.log('PASS Salvar no original indisponível em referência protegida; nada grava nela e a cópia libera a aba.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
