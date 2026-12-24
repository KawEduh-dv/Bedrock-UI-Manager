// DADOS-23: Salvar como leva a aba para o novo arquivo. Exportar cópia continua sem mexer na aba.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-salvar-como-ui-ação-'))),
  dir = path.join(temp, 'arquivos'),
  other = path.join(temp, 'outra pasta');
await fs.mkdir(dir);
await fs.mkdir(other);
const body = text => JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2);
const create = async (name, text = 'Original') => {
  const file = path.join(dir, name);
  await fs.writeFile(file, body(text));
  return file;
};
const onDisk = async file => JSON.parse(await fs.readFile(file, 'utf8')).main.text;
const exists = file =>
  fs.stat(file).then(
    () => true,
    () => false,
  );
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const stubOpen = files =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
const stubSave = file =>
  app.evaluate(({ dialog }, file) => {
    globalThis.defaultPath = null;
    dialog.showSaveDialog = async (_window, options) => {
      globalThis.defaultPath = options.defaultPath;
      return file ? { canceled: false, filePath: file } : { canceled: true };
    };
  }, file);
const defaultPath = () => app.evaluate(() => globalThis.defaultPath);
const open = async file => {
  await stubOpen([file]);
  await p.locator('#open').click();
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument()?.name === name && !document.querySelector('dialog.operation-preview[open]'),
    path.basename(file),
    { timeout: 60000 },
  );
};
const edit = value =>
  p.evaluate(value => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], value);
    t.render();
  }, value);
const current = () =>
  p.evaluate(() => {
    const d = window.studioTest.getDocument();
    return { name: d.name, path: d.path, dirty: d.dirty };
  });
const menu = async id => {
  await p.locator('#studio-menu-file>summary').click();
  await p.locator(`[data-command-for="${id}"]`).click();
};
const pressSave = async (keys = 'Control+s') => {
  await p.locator('#status').click();
  await p.keyboard.press(keys);
};
const clearToast = () =>
  p.evaluate(() => {
    document.getElementById('toast').textContent = '';
  });
const waitToast = expected =>
  p.waitForFunction(
    source => new RegExp(source).test(document.getElementById('toast').textContent),
    expected.source,
    { timeout: 20000, polling: 50 },
  );
const conflict = p.getByRole('dialog', { name: 'Arquivo alterado fora do editor', exact: true });
const closeDocument = async () => {
  await p.evaluate(() => {
    window.confirm = () => true;
  });
  await p.locator('#tabs button.active .tab-close').click();
};
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));

  // Pelo menu: a aba passa para o novo arquivo, limpa, e a origem fica como estava.
  const origin = await create('origem.json'),
    target = path.join(other, 'nova_versão.json');
  await open(origin);
  await p.locator('#split').click();
  await edit('Editado');
  await stubSave(target);
  await clearToast();
  await menu('save-as');
  await waitToast(/^Salvo em /);
  assert.deepEqual(await current(), { name: 'nova_versão.json', path: target, dirty: false });
  assert.equal(await defaultPath(), origin, 'o diálogo abre ao lado do arquivo atual');
  assert.equal(await onDisk(target), 'Editado');
  assert.equal(await onDisk(origin), 'Original');
  assert.equal(await exists(origin + '.bak'), false);
  assert.match(await p.locator('#tabs button.active').textContent(), /^nova_versão\.json/);
  assert.match(await p.locator('#tabs button.active').getAttribute('title'), /outra pasta/);

  // O editor de código segue a aba, e o próximo Ctrl+S grava no arquivo novo.
  await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel()?.uri.path.includes('nova_vers'));
  await p.evaluate(() => {
    const { editor } = window.studioTest.editor.workspace;
    editor.focus();
    editor.setPosition({ lineNumber: 1, column: 1 });
    editor.trigger('teste', 'type', { text: ' ' });
  });
  await p.waitForFunction(() => window.studioTest.getDocument().dirty);
  await edit('Depois de salvar como');
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await onDisk(target), 'Depois de salvar como');
  assert.equal(await onDisk(origin), 'Original');
  assert.equal(await conflict.count(), 0);

  // Desfazer continua valendo depois da troca de arquivo.
  await p.evaluate(() => document.getElementById('undo').click());
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().dirty), true);
  await p.evaluate(() => document.getElementById('redo').click());
  await closeDocument();

  // Ctrl+Shift+S é Salvar como. Cancelar não muda nada.
  const keyboard = await create('atalho.json'),
    shortcut = path.join(dir, 'atalho_novo.json');
  await open(keyboard);
  await edit('Pelo atalho');
  await stubSave(null);
  await pressSave('Control+Shift+S');
  await p.waitForTimeout(400);
  assert.deepEqual(await current(), { name: 'atalho.json', path: keyboard, dirty: true });
  await stubSave(shortcut);
  await pressSave('Control+Shift+S');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.deepEqual(await current(), { name: 'atalho_novo.json', path: shortcut, dirty: false });
  assert.equal(await onDisk(shortcut), 'Pelo atalho');
  assert.equal(await onDisk(keyboard), 'Original');
  await closeDocument();

  // Arquivo aberto em outra aba não vira duas abas do mesmo arquivo.
  const busy = await create('ocupado.json', 'Da outra aba'),
    source = await create('quero_salvar.json');
  await open(busy);
  await open(source);
  await edit('Tentativa');
  await stubSave(busy);
  await clearToast();
  await menu('save-as');
  await waitToast(/aberto em outra aba/);
  assert.deepEqual(await current(), { name: 'quero_salvar.json', path: source, dirty: true });
  assert.equal(await onDisk(busy), 'Da outra aba');
  await closeDocument();
  await closeDocument();

  // O próprio arquivo escolhido de novo é salvamento normal: a alteração de fora ainda pergunta.
  const own = await create('proprio.json');
  await open(own);
  await edit('Minha');
  await stubSave(own);
  await menu('save-as');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await onDisk(own), 'Minha');
  await edit('Minha 2');
  await fs.writeFile(own, body('Externo'));
  await menu('save-as');
  await conflict.waitFor({ timeout: 20000 });
  assert.equal(await onDisk(own), 'Externo');
  await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await closeDocument();

  // Salvar como resolve o conflito: a aba sai do arquivo alterado e o disco dele fica intacto.
  const changed = await create('alterado.json'),
    away = path.join(dir, 'saida.json');
  await open(changed);
  await edit('Minha versão');
  await fs.writeFile(changed, body('Externo'));
  await stubSave(away);
  await menu('save-as');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await onDisk(away), 'Minha versão');
  assert.equal(await onDisk(changed), 'Externo');
  assert.equal(await p.evaluate(() => !!window.studioTest.getDocument().externalConflict), false);
  await closeDocument();

  // Arquivo em UTF-16: a cópia nova sai em UTF-8, como em Exportar cópia.
  const wide = path.join(dir, 'largo.json'),
    wideCopy = path.join(dir, 'largo_utf8.json');
  await fs.writeFile(wide, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(body('Largo'), 'utf16le')]));
  await open(wide);
  await edit('Largo editado');
  await stubSave(wideCopy);
  await menu('save-as');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal((await fs.readFile(wideCopy))[0], '{'.charCodeAt(0));
  assert.equal(await onDisk(wideCopy), 'Largo editado');
  await closeDocument();

  // Exportar cópia continua separado: a aba fica onde estava, suja.
  const exported = await create('exportado.json'),
    copy = path.join(dir, 'copia.json');
  await open(exported);
  await edit('Na cópia');
  await stubSave(copy);
  await menu('export');
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await waitToast(/^Salvo em .*copia\.json/);
  assert.deepEqual(await current(), { name: 'exportado.json', path: exported, dirty: true });
  assert.equal(await onDisk(copy), 'Na cópia');
  assert.equal(await onDisk(exported), 'Original');

  // Exportar por cima do próprio arquivo grava de verdade: nada de conflito falso depois.
  await stubSave(exported);
  await menu('export');
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await onDisk(exported), 'Na cópia');
  await edit('Depois');
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await conflict.count(), 0);
  assert.equal(await onDisk(exported), 'Depois');
  console.log('PASS Salvar como religa a aba, recusa arquivo de outra aba e fica separado de Exportar cópia.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
