import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoSave } from '../src/autosave.js';
import { LangDocument } from '../src/localization-model.js';
import { LocalizationStudio } from '../src/localization-studio.js';
import { SaveGuard } from '../src/save-guard.js';

const deferred = () => {
  const row = {};
  row.promise = new Promise((resolve, reject) => Object.assign(row, { resolve, reject }));
  return row;
};

test('o mesmo pedido em andamento não grava de novo e devolve o mesmo resultado', async () => {
  const guard = new SaveGuard(),
    target = {},
    write = deferred();
  let writes = 0;
  const request = { text: 'a', copy: false, original: false },
    work = () => (writes++, write.promise),
    first = guard.run(target, request, work),
    second = guard.run(target, { ...request }, work);
  assert.equal(writes, 1);
  assert.equal(guard.saving(target), true);
  write.resolve(true);
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(guard.saving(target), false);
  await guard.run(target, request, async () => writes++);
  assert.equal(writes, 2);
});

test('texto novo, cópia, salvar no original e autosave são pedidos diferentes, um de cada vez', async () => {
  const guard = new SaveGuard(),
    target = {},
    writes = ['a', 'b', 'cópia', 'original', 'automático'].map(name => ({ name, ...deferred() })),
    seen = [];
  const work = index => () => (seen.push(writes[index].name), writes[index].promise),
    rows = [
      guard.run(target, { text: 'a', copy: false, original: false }, work(0)),
      guard.run(target, { text: 'b', copy: false, original: false }, work(1)),
      guard.run(target, { text: 'b', copy: true, original: false }, work(2)),
      guard.run(target, { text: 'b', copy: false, original: true }, work(3)),
      guard.run(target, { text: 'b', copy: false, original: true, mode: 'automatic' }, work(4)),
    ];
  for (const [index, write] of writes.entries()) {
    assert.deepEqual(
      seen,
      writes.slice(0, index + 1).map(row => row.name),
    );
    assert.equal(guard.saving(target), true);
    write.resolve(true);
    await rows[index];
    await new Promise(resolve => setTimeout(resolve));
  }
  assert.equal(guard.saving(target), false);
});

test('falha de um salvamento não impede o seguinte', async () => {
  const guard = new SaveGuard(),
    target = {},
    first = guard.run(target, { text: 'a' }, async () => {
      throw Error('disco cheio');
    }),
    second = guard.run(target, { text: 'b' }, async () => 'gravou');
  await assert.rejects(first, /disco cheio/);
  assert.equal(await second, 'gravou');
  assert.equal(guard.saving(target), false);
});

test('documentos diferentes não se esperam e a falha libera o documento', async () => {
  const guard = new SaveGuard(),
    target = {},
    other = {},
    write = deferred(),
    request = { text: 'a', copy: false, original: false },
    running = guard.run(target, request, () => write.promise);
  assert.equal(guard.saving(other), false);
  assert.equal(await guard.run(other, request, async () => 'outro'), 'outro');
  write.reject(Error('disco cheio'));
  await assert.rejects(running, /disco cheio/);
  assert.equal(guard.saving(target), false);
});

test('o documento só deixa de estar salvando quando o último pedido termina', async () => {
  const guard = new SaveGuard(),
    target = {},
    first = deferred(),
    second = deferred(),
    rows = [
      guard.run(target, { text: 'a', copy: false, original: false }, () => first.promise),
      guard.run(target, { text: 'b', copy: false, original: false }, () => second.promise),
    ];
  first.resolve();
  await rows[0];
  assert.equal(guard.saving(target), true);
  second.resolve();
  await rows[1];
  assert.equal(guard.saving(target), false);
});

test('autosave espera o salvamento manual responder antes de usar o que o documento sabe', async () => {
  const document = { path: 'ui.json', text: 'novo', saved: 'antigo', valid: true, dirty: true },
    writes = [];
  let saving = true;
  const autoSave = new AutoSave({
    documents: () => [document],
    saving: () => saving,
    write: async (target, text, expected) => {
      writes.push({ text, expected });
      return { path: target.path };
    },
  });
  autoSave.configure({ autoSave: true, autoSaveFiles: true, autoSaveInterval: 300 });
  try {
    assert.deepEqual(await autoSave.flush(), []);
    assert.deepEqual(writes, []);
    saving = false;
    assert.equal((await autoSave.flush()).length, 1);
    assert.deepEqual(writes, [{ text: 'novo', expected: 'antigo' }]);
  } finally {
    autoSave.dispose();
  }
});

test('edição feita enquanto a Localização grava continua como não salva', async t => {
  const doc = new LangDocument({ path: 'texts/pt_BR.lang', text: 'a=1\n' }),
    studio = Object.create(LocalizationStudio.prototype),
    text = doc.text;
  Object.assign(studio, {
    current: doc,
    host: { assets: { sources: new Map() } },
    refreshDocument() {},
  });
  globalThis.window = {
    studio: {
      save: async request => {
        doc.setText('a=2\n');
        return { path: doc.path, name: doc.name, text: request.text };
      },
    },
  };
  t.after(() => delete globalThis.window);
  assert.equal(await studio.save(), true);
  assert.equal(doc.saved, text);
  assert.equal(doc.dirty, true);
});
