// DADOS-15: arquivo somente leitura, .bak somente leitura e .bak impossível de atualizar, pelo Ctrl+S real.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-backup-ui-'))),
  file = path.join(temp, 'somente_leitura.json'),
  initial = JSON.stringify({ namespace: 't', main: { type: 'label', text: 'Inicial', size: [100, 20] } });
await fs.writeFile(file, initial);
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const writable = target =>
  fs.access(target, constants.W_OK).then(
    () => true,
    () => false,
  );
const toast = () => p.locator('#toast').textContent();
const dirty = () => p.evaluate(() => window.studioTest.getDocument().dirty);
const edit = value =>
  p.evaluate(value => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], value);
    t.render();
  }, value);
const pressSave = async () => {
  await p.evaluate(() => {
    document.getElementById('toast').textContent = '';
  });
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
  await p.waitForFunction(() => document.getElementById('toast').textContent, null, {
    timeout: 15000,
    polling: 100,
  });
};
const onDisk = async () => JSON.parse(await fs.readFile(file, 'utf8')).main.text;
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, file);
  await p.locator('#open').click();
  await p.waitForFunction(
    () =>
      window.studioTest.getDocument()?.name === 'somente_leitura.json' &&
      !document.querySelector('dialog.operation-preview[open]'),
    null,
    { timeout: 60000 },
  );

  await fs.chmod(file, 0o444);
  await edit('Primeira');
  await pressSave();
  assert.match(await toast(), /somente leitura/);
  assert.match(await toast(), /Exportar cópia/);
  assert.doesNotMatch(await toast(), /EPERM|\.tmp/);
  assert.equal(await onDisk(), 'Inicial');
  assert.equal(await dirty(), true);
  await assert.rejects(fs.stat(file + '.bak'), { code: 'ENOENT' });

  await fs.chmod(file, 0o666);
  await pressSave();
  assert.match(await toast(), /Salvo em/);
  assert.equal(await onDisk(), 'Primeira');
  assert.equal(await dirty(), false);
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), initial);
  assert.equal(await writable(file + '.bak'), true);

  // Pack que já tem o .bak somente leitura deixado pela versão anterior.
  await fs.chmod(file + '.bak', 0o444);
  await edit('Segunda');
  await pressSave();
  assert.match(await toast(), /Salvo em/);
  assert.equal(await onDisk(), 'Segunda');
  assert.equal(JSON.parse(await fs.readFile(file + '.bak', 'utf8')).main.text, 'Primeira');
  assert.equal(await writable(file + '.bak'), true);

  await fs.rm(file + '.bak');
  await fs.mkdir(file + '.bak');
  await edit('Terceira');
  await pressSave();
  assert.match(await toast(), /^Salvo, mas a cópia de segurança .bak não foi atualizada/);
  assert.equal(await onDisk(), 'Terceira');
  assert.equal(await dirty(), false);
  assert.deepEqual((await fs.readdir(temp)).filter(name => name.endsWith('.tmp')), []);
  console.log('PASS salvamento volta depois de liberar o arquivo; .bak não herda somente leitura nem bloqueia.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.chmod(file, 0o666).catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
