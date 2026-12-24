// LAC-09: gravações em sequência pelo Ctrl+S real, com disco lento e arquivo preso, e pelo canal de salvamento.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { holdFile } from './hold-file.js';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-sequencia-ui-ação-'))),
  file = path.join(temp, 'sequência.json'),
  raw = path.join(temp, 'canal.json'),
  control = text => JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } });
await fs.writeFile(file, control('Inicial'));
await fs.writeFile(raw, control('Canal'));
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const toast = () => p.locator('#toast').textContent();
const status = () => p.locator('#status').textContent();
const dirty = () => p.evaluate(() => window.studioTest.getDocument().dirty);
const edit = value =>
  p.evaluate(value => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], value);
    t.render();
  }, value);
const onDisk = async () => JSON.parse(await fs.readFile(file, 'utf8')).main.text;
// Every message shown, not only the last one: a false conflict may be covered by the next toast.
const clearToast = () =>
  p.evaluate(() => {
    document.getElementById('toast').textContent = '';
    window.studioToasts = [];
  });
const toasts = () => p.evaluate(() => window.studioToasts);
const waitToast = () =>
  p.waitForFunction(() => document.getElementById('toast').textContent, null, {
    timeout: 20000,
    polling: 50,
  });
// A slow disk keeps a save on its way long enough for the next gesture to find it there.
const slowDisk = ms =>
  app.evaluate((_electron, ms) => {
    globalThis.studioDiskDelay = ms;
    globalThis.studioWrites = [];
  }, ms);
const writes = () => app.evaluate(() => globalThis.studioWrites);
const settled = () =>
  p.waitForFunction(() => !window.studioTest.getDocument().dirty, null, { timeout: 20000, polling: 50 });
const focusPage = () => p.locator('#status').click();
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => {
    const { settings } = window.studioTest;
    settings.set('preload', false);
    settings.set('autoSave', true);
    settings.set('autoSaveFiles', true);
    settings.set('autoSaveInterval', 300);
  });
  await app.evaluate(({ dialog }, files) => {
    const load = process.mainModule.require.bind(process.mainModule),
      disk = load('node:fs/promises'),
      rename = disk.rename;
    globalThis.studioDiskDelay = 0;
    globalThis.studioWrites = [];
    // Only what reached the disk counts: a refusal from Windows is tried again by io.cjs.
    disk.rename = async (from, to) => {
      await new Promise(resolve => setTimeout(resolve, globalThis.studioDiskDelay));
      await rename(from, to).catch(error => {
        if (files.includes(to)) globalThis.studioRefusals = (globalThis.studioRefusals || 0) + 1;
        throw error;
      });
      if (files.includes(to)) globalThis.studioWrites.push(to);
    };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, [raw, file]);
  await p.evaluate(() => {
    const node = document.getElementById('toast');
    new MutationObserver(() => {
      if (node.textContent) window.studioToasts?.push(node.textContent);
    }).observe(node, { childList: true, characterData: true, subtree: true });
  });
  await p.locator('#open').click();
  await p.waitForFunction(
    () =>
      window.studioTest.getDocument()?.name === 'sequência.json' &&
      !document.querySelector('dialog.operation-preview[open]'),
    null,
    { timeout: 60000 },
  );

  // Tecla segurada: um salvamento só, e o aviso de salvo não é trocado por outro.
  await edit('Segurada');
  await slowDisk(150);
  await clearToast();
  await focusPage();
  await p.keyboard.down('Control');
  for (let i = 0; i < 12; i++) {
    await p.keyboard.down('s');
    await p.waitForTimeout(30);
  }
  // A tecla continua segurada depois que o salvamento terminou: o aviso de salvo não pode sumir.
  await settled();
  for (let i = 0; i < 3; i++) {
    await p.keyboard.down('s');
    await p.waitForTimeout(30);
  }
  await p.keyboard.up('s');
  await p.keyboard.up('Control');
  await p.waitForTimeout(300);
  assert.equal((await writes()).length, 1, 'tecla segurada grava uma vez');
  assert.equal(await onDisk(), 'Segurada');
  assert.deepEqual(await toasts(), ['Salvo em ' + file]);

  // Três toques com o primeiro ainda gravando, sem edição entre eles.
  await edit('Toques');
  await slowDisk(600);
  await clearToast();
  await focusPage();
  for (let i = 0; i < 3; i++) await p.keyboard.press('Control+s');
  await settled();
  await p.waitForTimeout(100);
  assert.equal((await writes()).length, 1, 'toques repetidos com o mesmo texto gravam uma vez');
  assert.deepEqual(await toasts(), ['Salvo em ' + file]);

  // Edição entre dois Ctrl+S: as duas gravações passam, em ordem, sem conflito.
  await edit('Antes');
  await slowDisk(300);
  await clearToast();
  await focusPage();
  await p.keyboard.press('Control+s');
  await edit('Depois');
  await p.keyboard.press('Control+s');
  await settled();
  await p.waitForTimeout(100);
  assert.equal((await writes()).length, 2);
  assert.equal(await onDisk(), 'Depois');
  assert.equal(JSON.parse(await fs.readFile(file + '.bak', 'utf8')).main.text, 'Antes');
  assert.deepEqual(await toasts(), ['Salvo em ' + file, 'Salvo em ' + file]);

  // Autosave com o Ctrl+S ainda gravando: não grava em cima nem acusa conflito.
  await edit('Automático');
  await slowDisk(300);
  await clearToast();
  await focusPage();
  await p.keyboard.press('Control+s');
  const automatic = await p.evaluate(() => window.studioTest.autoSave.flush());
  await settled();
  await p.waitForTimeout(100);
  assert.deepEqual(automatic, []);
  assert.equal((await writes()).length, 1);
  assert.doesNotMatch(await status(), /alterado fora|mudou desde|Autosave/);
  assert.deepEqual(await toasts(), ['Salvo em ' + file]);
  assert.equal(await onDisk(), 'Automático');
  await slowDisk(0);

  if (process.platform === 'win32') {
    // Outro programa segura o arquivo por um instante: o Ctrl+S espera e grava.
    await edit('Preso por um instante');
    const held = await holdFile(file, 'Read');
    await clearToast();
    await focusPage();
    await p.keyboard.press('Control+s');
    await p.waitForTimeout(500);
    await held.release();
    await waitToast();
    assert.match(await toast(), /^Salvo em /);
    assert.equal(await onDisk(), 'Preso por um instante');
    assert.equal(await dirty(), false);

    // Não solta: mensagem clara, nada perdido, e o salvamento volta quando soltar.
    await edit('Preso de vez');
    const stuck = await holdFile(file, 'Read');
    try {
      await clearToast();
      await focusPage();
      await p.keyboard.press('Control+s');
      await waitToast();
      assert.match(await toast(), /^Não salvo: outro programa está usando o arquivo/);
      assert.match(await toast(), /Exportar cópia/);
      assert.doesNotMatch(await toast(), /EPERM|EBUSY|rename|\.tmp/);
      assert.equal(await dirty(), true);
    } finally {
      await stuck.release();
    }
    assert.equal(await onDisk(), 'Preso por um instante');
    await clearToast();
    await focusPage();
    await p.keyboard.press('Control+s');
    await waitToast();
    assert.match(await toast(), /^Salvo em /);
    assert.equal(await onDisk(), 'Preso de vez');
    assert.equal(await dirty(), false);
  }

  // Canal de salvamento: pares simultâneos, como Ctrl+S e autosave no mesmo instante.
  const pairs = await p.evaluate(async file => {
    const failures = [];
    let text = (await window.studio.inspectFile(file)).text,
      ok = 0;
    for (let i = 0; i < 40; i++) {
      const first = text + ' ',
        second = first + ' ';
      const rows = await Promise.allSettled([
        window.studio.save({ file, text: first, expected: text }),
        window.studio.save({ file, text: second, expected: first }),
      ]);
      for (const row of rows)
        if (row.status === 'fulfilled' && !row.value.conflict) ok++;
        else failures.push(row.reason?.message || 'conflito');
      text = second;
    }
    return { ok, failures, text };
  }, raw);
  assert.deepEqual(pairs.failures, []);
  assert.equal(pairs.ok, 80);
  assert.equal(await fs.readFile(raw, 'utf8'), pairs.text);

  const mixed = await p.evaluate(async file => {
    const failures = [];
    let text = (await window.studio.inspectFile(file)).text,
      ok = 0;
    for (let i = 0; i < 20; i++) {
      const first = text + ' ',
        second = first + ' ';
      const rows = await Promise.allSettled([
        window.studio.save({ file, text: first, expected: text, automatic: true }),
        window.studio.save({ file, text: second, expected: first }),
      ]);
      for (const row of rows)
        if (row.status === 'fulfilled' && !row.value.conflict) ok++;
        else failures.push(row.reason?.message || 'conflito');
      text = second;
    }
    return { ok, failures, text };
  }, raw);
  assert.deepEqual(mixed.failures, []);
  assert.equal(mixed.ok, 40);
  assert.equal(await fs.readFile(raw, 'utf8'), mixed.text);

  // Conflito de verdade continua aparecendo depois de tudo isso.
  await edit('Conflito');
  await fs.writeFile(file, control('De fora'));
  await clearToast();
  await focusPage();
  await p.keyboard.press('Control+s');
  const conflict = p.getByRole('dialog', { name: 'Arquivo alterado fora do editor', exact: true });
  await conflict.waitFor({ timeout: 20000 });
  assert.equal(await onDisk(), 'De fora');
  await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
  assert.equal(await onDisk(), 'De fora');
  assert.equal(await dirty(), true);
  assert.deepEqual((await fs.readdir(temp)).filter(name => name.endsWith('.tmp')), []);
  console.log('Recusas do Windows repetidas:', await app.evaluate(() => globalThis.studioRefusals || 0));
  console.log('PASS gravações em sequência sem conflito falso, sem erro cru e sem gravar duas vezes o mesmo texto.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
