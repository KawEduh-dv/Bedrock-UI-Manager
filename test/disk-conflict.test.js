import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { AutoSave } from '../src/autosave.js';
import {
  clearDiskChange,
  diskChanged,
  diskConflictText,
  keepDiskChange,
  noteDiskChange,
  resolveDiskConflict,
  warnsAboutDisk,
} from '../src/disk-conflict.js';
import { SaveGuard } from '../src/save-guard.js';

const { atomicSave, diskState, saveRoute } = createRequire(import.meta.url)('../io.cjs');
const start = async (t, text = 'base') => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-conflito-ação-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5 }));
  const file = path.join(dir, 'tela.json');
  await fs.writeFile(file, text);
  return { dir, file };
};
const conflictOf = promise =>
  promise.then(
    () => assert.fail('devia acusar alteração fora do editor'),
    error => {
      assert.equal(error.code, 'EXTERNAL_CHANGE');
      return error;
    },
  );

test('disco diferente da base do documento recusa, mostra o disco e não encosta em nada', async t => {
  const { dir, file } = await start(t);
  await fs.writeFile(file, 'de fora');
  const error = await conflictOf(atomicSave(file, 'meu', 'base'));
  assert.match(error.message, /alterado fora do editor/);
  assert.deepEqual(error.disk, { text: 'de fora', lossless: true, missing: false });
  assert.equal(await fs.readFile(file, 'utf8'), 'de fora');
  assert.deepEqual(await fs.readdir(dir), ['tela.json']);
});

test('a base é a do documento: quem leu o arquivo no meio do caminho não muda nada', async t => {
  const { file } = await start(t);
  await fs.writeFile(file, 'de fora');
  // Reabrir o arquivo lê o disco. Quem salva continua dizendo o que sabe.
  assert.equal((await diskState(file)).text, 'de fora');
  await conflictOf(atomicSave(file, 'meu', 'base'));
  assert.equal(await fs.readFile(file, 'utf8'), 'de fora');
});

test('dois documentos do mesmo caminho respondem cada um pela própria base', async t => {
  const { file } = await start(t);
  const first = { saved: 'base' },
    second = { saved: 'base' };
  await atomicSave(file, 'primeiro', first.saved);
  first.saved = 'primeiro';
  await conflictOf(atomicSave(file, 'segundo', second.saved));
  assert.equal(await fs.readFile(file, 'utf8'), 'primeiro');
  await atomicSave(file, 'primeiro de novo', first.saved);
  assert.equal(await fs.readFile(file, 'utf8'), 'primeiro de novo');
});

test('disco que já tem o texto a gravar não é conflito e não grava de novo', async t => {
  const { dir, file } = await start(t);
  await fs.writeFile(file, 'igual');
  assert.deepEqual(await atomicSave(file, 'igual', 'base'), { written: false });
  assert.deepEqual(await fs.readdir(dir), ['tela.json']);
});

test('arquivo apagado é conflito, e null diz que o arquivo não deve existir', async t => {
  const { file } = await start(t);
  await fs.rm(file);
  const error = await conflictOf(atomicSave(file, 'meu', 'base'));
  assert.deepEqual(error.disk, { text: null, lossless: true, missing: true });
  assert.deepEqual(await diskState(file), { text: null, lossless: true, missing: true });
  assert.equal((await atomicSave(file, 'de volta', null)).written, true);
  assert.equal(await fs.readFile(file, 'utf8'), 'de volta');
  await conflictOf(atomicSave(file, 'outro', null));
  assert.equal(await fs.readFile(file, 'utf8'), 'de volta');
});

test('gravar sem dizer o que o documento sabe é recusado antes de tocar no disco', () => {
  const isProtected = () => false;
  assert.throws(() => saveRoute({ file: 'tela.json' }, isProtected), /versão de referência/);
  assert.equal(saveRoute({ file: 'tela.json', expected: 'base' }, isProtected), 'in place');
  assert.equal(saveRoute({ file: 'tela.json', expected: null }, isProtected), 'in place');
  assert.equal(saveRoute({ file: 'tela.json', copy: true }, isProtected), 'choose');
});

test('só o que o disco tem de diferente das duas versões é alteração de fora', () => {
  const document = { saved: 'base', text: 'editado' };
  assert.equal(diskChanged(document, { text: 'base', missing: false }), false);
  assert.equal(diskChanged(document, { text: 'editado', missing: false }), false);
  assert.equal(diskChanged(document, { text: 'de fora', missing: false }), true);
  assert.equal(diskChanged(document, { text: null, missing: true }), true);
});

test('a primeira alteração é novidade, a mesma de novo não, e uma nova volta a ser', () => {
  const document = { dirty: true };
  assert.equal(noteDiskChange(document, { text: 'de fora' }), true);
  assert.equal(noteDiskChange(document, { text: 'de fora' }), false);
  assert.equal(noteDiskChange(document, { text: 'de fora 2' }), true);
  assert.equal(noteDiskChange({ dirty: true }, { text: null, missing: true }), true);
});

test('o aviso acompanha a aba suja e fica quieto depois de Manter, até o disco mudar de novo', () => {
  const document = { dirty: true };
  assert.equal(warnsAboutDisk(document), false);
  noteDiskChange(document, { text: 'de fora' });
  assert.equal(warnsAboutDisk(document), true);
  document.dirty = false;
  assert.equal(warnsAboutDisk(document), false, 'aba limpa não tem o que perder');
  document.dirty = true;
  keepDiskChange(document);
  assert.equal(warnsAboutDisk(document), false);
  assert.equal(document.externalConflict, true, 'Manter esconde o aviso, não o conflito');
  noteDiskChange(document, { text: 'de fora' });
  assert.equal(warnsAboutDisk(document), false);
  noteDiskChange(document, { text: 'de fora 2' });
  assert.equal(warnsAboutDisk(document), true);
  noteDiskChange(document, { text: null, missing: true });
  keepDiskChange(document);
  assert.equal(warnsAboutDisk(document), false, 'arquivo apagado também pode ser mantido');
  clearDiskChange(document);
  assert.equal(document.externalConflict, false);
  noteDiskChange(document, { text: null, missing: true });
  assert.equal(warnsAboutDisk(document), true, 'resolver esquece o que foi mantido');
});

test('todo texto do conflito existe no dicionário em inglês', async t => {
  const en = JSON.parse(await fs.readFile(new URL('../src/i18n/app.en.json', import.meta.url), 'utf8'));
  for (const text of Object.values(diskConflictText)) assert.ok(en[text], text);
  assert.ok(en['Salvar como…']);
  const { file } = await start(t);
  const refusal = await atomicSave(file, 'meu', 'outra base').catch(error => error);
  assert.ok(en[refusal.message], refusal.message);
});

const host = (answers, extra = {}) => {
  const calls = [];
  return {
    calls,
    ask: async state => (calls.push(['ask', state.text]), answers.shift()),
    read: async () => ({ text: 'disco agora', lossless: true, missing: false }),
    reload: disk => calls.push(['reload', disk.text]),
    exportCopy: async () => (calls.push(['export']), true),
    overwrite: async expected => (calls.push(['overwrite', expected]), { path: 'tela.json', text: 'meu' }),
    ...extra,
  };
};
const conflict = { conflict: true, text: 'de fora', lossless: true, missing: false };

test('Cancelar não grava nem recarrega', async () => {
  const row = host(['cancel']);
  assert.equal(await resolveDiskConflict(row, conflict), null);
  assert.deepEqual(row.calls, [['ask', 'de fora']]);
});

test('Recarregar usa o que o disco tem agora, não o que tinha quando a pergunta abriu', async () => {
  const row = host(['reload']);
  assert.equal(await resolveDiskConflict(row, conflict), null);
  assert.deepEqual(row.calls, [
    ['ask', 'de fora'],
    ['reload', 'disco agora'],
  ]);
});

test('Recarregar com o arquivo já apagado ou ilegível pergunta de novo em vez de perder a aba', async () => {
  for (const disk of [
    { text: null, lossless: true, missing: true },
    { text: 'ilegível', lossless: false, missing: false },
  ]) {
    const row = host(['reload', 'cancel'], { read: async () => disk });
    assert.equal(await resolveDiskConflict(row, conflict), null);
    assert.deepEqual(row.calls, [
      ['ask', 'de fora'],
      ['ask', disk.text],
    ]);
  }
});

test('Sobrescrever manda o texto visto na pergunta como base, e devolve o salvamento', async () => {
  const row = host(['overwrite']);
  assert.deepEqual(await resolveDiskConflict(row, conflict), { path: 'tela.json', text: 'meu' });
  assert.deepEqual(row.calls, [
    ['ask', 'de fora'],
    ['overwrite', 'de fora'],
  ]);
});

test('Sobrescrever arquivo apagado diz que ele não deve existir', async () => {
  const row = host(['overwrite']);
  await resolveDiskConflict(row, { conflict: true, text: null, lossless: true, missing: true });
  assert.deepEqual(row.calls.at(-1), ['overwrite', null]);
});

test('terceira alteração com a pergunta aberta pergunta de novo, com o texto novo', async () => {
  const replies = [{ ...conflict, text: 'de fora 2' }, { path: 'tela.json', text: 'meu' }],
    row = host(['overwrite', 'overwrite'], {
      overwrite: async expected => (row.calls.push(['overwrite', expected]), replies.shift()),
    });
  assert.deepEqual(await resolveDiskConflict(row, conflict), { path: 'tela.json', text: 'meu' });
  assert.deepEqual(row.calls, [
    ['ask', 'de fora'],
    ['overwrite', 'de fora'],
    ['ask', 'de fora 2'],
    ['overwrite', 'de fora 2'],
  ]);
});

test('Exportar cópia não conta como salvo, e cancelar a cópia volta para a pergunta', async () => {
  const done = host(['export']);
  assert.equal(await resolveDiskConflict(done, conflict), null);
  assert.deepEqual(done.calls.at(-1), ['export']);
  const results = [false, true],
    row = host(['export', 'export'], { exportCopy: async () => results.shift() });
  assert.equal(await resolveDiskConflict(row, conflict), null);
  assert.equal(row.calls.filter(call => call[0] === 'ask').length, 2);
});

test('a escolha vinda da faixa não pergunta de novo', async () => {
  const row = host([]);
  assert.equal(await resolveDiskConflict(row, conflict, { choice: 'reload' }), null);
  assert.deepEqual(row.calls, [['reload', 'disco agora']]);
});

test('salvamentos do mesmo documento esperam a vez: o seguinte já encontra a base nova', async t => {
  const { file } = await start(t),
    document = { saved: 'base' },
    guard = new SaveGuard();
  const save = text =>
    guard.run(document, { text }, async () => {
      const outcome = await atomicSave(file, text, document.saved);
      document.saved = text;
      return outcome;
    });
  let text = 'base';
  for (let round = 0; round < 25; round++) {
    const first = text + ' a',
      second = text + ' b',
      rows = await Promise.allSettled([save(first), save(second)]);
    assert.deepEqual(
      rows.map(row => row.status + (row.reason ? ': ' + row.reason.message : '')),
      ['fulfilled', 'fulfilled'],
    );
    assert.equal(await fs.readFile(file, 'utf8'), second);
    assert.equal(await fs.readFile(file + '.bak', 'utf8'), first);
    assert.equal(document.saved, second);
    text = second;
  }
});

test('salvamento manual durante um autosave espera a base que o autosave deixou', async t => {
  const { file } = await start(t),
    document = { path: file, text: 'automático', saved: 'base', valid: true, dirty: true },
    guard = new SaveGuard(),
    autoSave = new AutoSave({
      documents: () => [document],
      saving: target => guard.saving(target),
      turn: (target, text, work) => guard.run(target, { text, mode: 'automatic' }, work),
      write: (target, text, expected) => atomicSave(target.path, text, expected),
    });
  t.after(() => autoSave.dispose());
  autoSave.configure({ autoSave: true, autoSaveFiles: true, autoSaveInterval: 300 });
  const flush = autoSave.flush();
  document.text = 'manual';
  const manual = guard.run(document, { text: 'manual' }, async () => {
    const outcome = await atomicSave(file, document.text, document.saved);
    document.saved = 'manual';
    return outcome;
  });
  assert.equal((await flush).length, 1);
  await manual;
  assert.equal(await fs.readFile(file, 'utf8'), 'manual');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'automático');
  assert.equal(document.saved, 'manual');
});

test('autosave não insiste em documento que já sabe que está em conflito', async () => {
  const document = {
      path: 'tela.json',
      text: 'novo',
      saved: 'base',
      valid: true,
      dirty: true,
      externalConflict: true,
    },
    autoSave = new AutoSave({
      documents: () => [document],
      write: async () => assert.fail('não devia gravar'),
    });
  autoSave.configure({ autoSave: true, autoSaveFiles: true, autoSaveInterval: 300 });
  try {
    assert.deepEqual(await autoSave.flush(), []);
  } finally {
    autoSave.dispose();
  }
});
