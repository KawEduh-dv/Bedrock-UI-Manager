// O histórico guarda só o que mudou, na memória e no armazenamento (DADOS-20).
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import { Document, historyLimitBytes } from '../src/model.js';
import { DocumentHistory, encodeHistory, restoreHistory } from '../src/document-history.js';

v8.setFlagsFromString('--expose-gc');
const collect = vm.runInNewContext('gc');
const path = 'C:/pack/ui/historico.json';
const doc = text => new Document({ path, text });
const memoryStore = () => {
  const rows = new Map(),
    log = [];
  return {
    rows,
    log,
    get: async key => structuredClone(rows.get(key)),
    put: async (key, value) => {
      log.push({ key, size: JSON.stringify(value).length });
      rows.set(key, structuredClone(value));
    },
    delete: async key => rows.delete(key),
  };
};
const bigText = size => {
  const rows = [];
  for (let i = 0; rows.join('').length < size; i++)
    rows.push(`  "c${i}": { "type": "label", "text": "linha ${i} ${'x'.repeat(4000)}" },\n`);
  return '{\n  "namespace": "t",\n' + rows.join('') + '  "fim": {}\n}\n';
};
const typeAt = (document, position, count) => {
  for (let i = 0; i < count; i++) {
    const at = position + i;
    document.setText(document.text.slice(0, at) + 'x' + document.text.slice(at));
  }
};

test('1000 teclas num texto de 400 KB não guardam 1000 cópias', () => {
  const d = doc(bigText(400000)),
    size = d.text.length;
  collect();
  const before = process.memoryUsage().heapUsed;
  typeAt(d, 30, 1000);
  collect();
  const grown = (process.memoryUsage().heapUsed - before) / 1048576;
  assert.equal(d.undoStack.length, 1000);
  // Cópia integral a cada tecla daria perto de 400 MB.
  assert(grown < 16, 'cresceu ' + grown.toFixed(1) + ' MB');
  assert(d.historyBytes < 256 * 1024, 'histórico estimado em ' + d.historyBytes);
  for (let i = 0; i < 1000; i++) d.undo();
  assert.equal(d.text.length, size);
  assert.equal(d.redoStack.length, 1000);
});

test('trecho grande não prende o texto inteiro antigo', () => {
  const d = doc(bigText(400000));
  collect();
  const before = process.memoryUsage().heapUsed;
  // Cada edição troca 20 caracteres, o bastante para o V8 preferir apontar para o texto antigo.
  for (let i = 0; i < 300; i++) {
    const at = 40 + (i % 50);
    d.setText(d.text.slice(0, at) + String(i).padEnd(20, '-') + d.text.slice(at + 20));
  }
  collect();
  const grown = (process.memoryUsage().heapUsed - before) / 1048576;
  assert(grown < 16, 'cresceu ' + grown.toFixed(1) + ' MB');
});

test('passar do teto solta os passos mais antigos e continua desfazendo o resto', () => {
  const piece = 'y'.repeat(1024 * 1024),
    d = doc('{}');
  let steps = 0;
  while (d.undoStack.length === steps) {
    d.setText(d.text + piece + steps);
    steps++;
  }
  assert(d.historyBytes <= historyLimitBytes);
  const remaining = d.undoStack.length;
  assert(remaining > 0 && remaining < steps);
  const expected = d.text;
  for (let i = 0; i < remaining; i++) d.undo();
  assert.equal(d.undoStack.length, 0);
  assert(d.text.startsWith('{}' + piece));
  for (let i = 0; i < remaining; i++) d.redo();
  assert.equal(d.text, expected);
});

test('um passo maior que o teto ainda pode ser desfeito', () => {
  const huge = 'z'.repeat(historyLimitBytes),
    d = doc('{}');
  d.setText(huge);
  assert.equal(d.undoStack.length, 1);
  d.undo();
  assert.equal(d.text, '{}');
  d.redo();
  assert.equal(d.text, huge);
});

test('editar depois de desfazer tira o refazer da conta', () => {
  const d = doc('{}');
  d.setText('{"a":1}');
  d.setText('{"a":2}');
  d.undo();
  const before = d.historyBytes;
  d.setText('{"b":1}');
  assert.equal(d.redoStack.length, 0);
  assert(d.historyBytes <= before + 200);
  assert.equal(
    d.historyBytes,
    d.undoStack.reduce((sum, p) => sum + 96 + 2 * (p.removed.length + p.inserted.length), 0),
  );
});

test('gravar depois de milhares de edições escreve só o que mudou', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc(bigText(100000));
  await history.flush(d);
  assert.equal(store.log.length, 0, 'documento sem edição não precisa gravar');
  typeAt(d, 30, 5000);
  await history.flush(d);
  const first = store.log.reduce((sum, row) => sum + row.size, 0);
  store.log.length = 0;
  typeAt(d, 40, 3);
  const started = performance.now();
  await history.flush(d);
  const elapsed = performance.now() - started,
    written = store.log.reduce((sum, row) => sum + row.size, 0);
  assert(first > 100000, 'a primeira gravação guarda o estado completo');
  assert(written < 40000, 'gravou ' + written + ' caracteres');
  assert(elapsed < 200, 'levou ' + elapsed + ' ms');
  store.log.length = 0;
  await history.flush(d);
  assert.equal(store.log.length, 0, 'nada mudou, nada a gravar');
  d.undo();
  await history.flush(d);
  assert.deepEqual(
    store.log.map(row => row.key),
    [path],
    'desfazer só muda o cabeçalho',
  );
});

test('histórico em linhas volta numa nova sessão, com desfazer e refazer', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}'),
    texts = [d.text];
  for (let i = 1; i <= 1300; i++) {
    d.setText('{"n":' + i + '}');
    texts.push(d.text);
    if (i % 97 === 0) await history.flush(d);
  }
  for (let i = 0; i < 5; i++) d.undo();
  await history.flush(d);
  const reopened = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  assert.equal(reopened.undoStack.length, 1295);
  assert.equal(reopened.redoStack.length, 5);
  assert.deepEqual(reopened.undoStack, d.undoStack);
  assert.deepEqual(reopened.redoStack, d.redoStack);
  for (let i = 0; i < 5; i++) reopened.redo();
  assert.equal(reopened.text, texts[1300]);
  for (let i = 1300; i > 0; i--) {
    assert.equal(reopened.text, texts[i]);
    reopened.undo();
  }
  assert.equal(reopened.text, texts[0]);
});

test('o disco num estado antigo da cadeia acha o lugar certo, longe da âncora', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}'),
    texts = [d.text];
  for (let i = 1; i <= 2600; i++) {
    d.setText('{"n":' + i + '}');
    texts.push(d.text);
  }
  await history.flush(d);
  const disk = doc(texts[120]);
  assert.equal(await new DocumentHistory(store).attach(disk), true);
  assert.equal(disk.undoStack.length, 120);
  disk.undo();
  assert.equal(disk.text, texts[119]);
  disk.redo();
  disk.redo();
  assert.equal(disk.text, texts[121]);
});

test('a âncora acompanha a edição e a reabertura não refaz a cadeia inteira', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  d.setText('{"n":1}');
  await history.flush(d);
  for (let i = 2; i <= 4500; i++) d.setText('{"n":' + i + '}');
  await history.flush(d);
  const head = store.rows.get(path);
  assert.equal(head.anchor.index, 4499 + 1 - 0);
  const anchors = [...store.rows.keys()].filter(key => key.includes('::anchor::'));
  assert.equal(anchors.length, 1, 'âncora velha sai do armazenamento');
  store.log.length = 0;
  const other = new DocumentHistory(store),
    reopened = doc(d.text);
  assert.equal(await other.attach(reopened), true);
  reopened.setText('{"n":"depois"}');
  await other.flush(reopened);
  const written = store.log.reduce((sum, row) => sum + row.size, 0);
  assert(written < 60000, 'gravou ' + written + ' caracteres');
  const third = doc(reopened.text);
  assert.equal(await new DocumentHistory(store).attach(third), true);
  assert.equal(third.undoStack.length, 4501);
  third.undo();
  assert.equal(third.text, '{"n":4500}');
});

test('editar depois de desfazer troca o futuro também no armazenamento', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  for (let i = 1; i <= 700; i++) d.setText('{"n":' + i + '}');
  await history.flush(d);
  for (let i = 0; i < 300; i++) d.undo();
  d.setText('{"outro":1}');
  await history.flush(d);
  const reopened = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  assert.equal(reopened.undoStack.length, 401);
  assert.equal(reopened.redoStack.length, 0);
  reopened.undo();
  assert.equal(reopened.text, '{"n":400}');
  const rows = [...store.rows.keys()].filter(key => key.includes('::row::')),
    used = store.rows.get(path).rows.map(row => path + '::row::' + row.id);
  assert.deepEqual(rows.sort(), used.sort(), 'sobrou linha que o cabeçalho não usa');
});

test('desfazer até antes da âncora e editar troca a âncora', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  for (let i = 1; i <= 10; i++) d.setText('{"n":' + i + '}');
  await history.flush(d);
  for (let i = 0; i < 8; i++) d.undo();
  d.setText('{"novo":1}');
  await history.flush(d);
  const reopened = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  reopened.undo();
  assert.equal(reopened.text, '{"n":2}');
});

test('cortar o começo do histórico regrava a cadeia, e ela continua valendo depois de reabrir', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{}'),
    texts = [d.text];
  for (let i = 0; i < 14; i++) {
    d.setText('{"n":"' + String.fromCharCode(97 + i).repeat(1024 * 1024) + '"}');
    texts.push(d.text);
    await history.flush(d);
  }
  assert(d.undoStack.length < 14, 'o teto não cortou nada');
  const kept = d.undoStack.length,
    reopened = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  assert.equal(reopened.undoStack.length, kept);
  for (let i = 0; i < kept; i++) reopened.undo();
  assert.equal(reopened.text, texts[14 - kept]);
  const used = new Set(store.rows.get(path).rows.map(row => path + '::row::' + row.id));
  assert(
    [...store.rows.keys()].filter(key => key.includes('::row::')).every(key => used.has(key)),
    'sobrou linha do começo cortado',
  );
  assert.equal([...store.rows.keys()].filter(key => key.includes('::anchor::')).length, 1);
});

test('fechar e reabrir na mesma sessão continua na memória, antes do armazenamento responder', async () => {
  let release;
  const store = {
      get: () => new Promise(() => {}),
      put: () => new Promise(resolve => (release = resolve)),
      delete: async () => {},
    },
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  history.journals.set(path, { chain: [], rows: [], next: 0, index: 0, anchor: null, leftovers: [] });
  d.setText('{"n":1}');
  const writing = history.flush(d);
  await new Promise(resolve => setTimeout(resolve));
  const reopened = doc(d.text);
  assert.equal(await history.attach(reopened), true);
  reopened.undo();
  assert.equal(reopened.text, '{"n":0}');
  const finish = setInterval(() => release?.(), 1);
  await writing;
  clearInterval(finish);
});

test('parar no meio da gravação deixa valer o histórico anterior', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  for (let i = 1; i <= 600; i++) d.setText('{"n":' + i + '}');
  await history.flush(d);
  const put = store.put;
  store.put = async (key, value) => {
    if (key === path) throw Error('queda antes do cabeçalho');
    return put(key, value);
  };
  const before = d.text;
  for (let i = 601; i <= 700; i++) d.setText('{"n":' + i + '}');
  let errors = 0;
  history.error = () => errors++;
  await history.flush(d);
  assert.equal(errors, 1);
  store.put = put;
  const reopened = doc(before);
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  assert.equal(reopened.undoStack.length, 600);
  // A sessão que falhou refaz tudo na próxima gravação, sem deixar linhas soltas.
  d.setText('{"n":"fim"}');
  await history.flush(d);
  const last = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(last), true);
  assert.equal(last.undoStack.length, 701);
  const used = new Set(store.rows.get(path).rows.map(row => path + '::row::' + row.id)),
    rows = [...store.rows.keys()].filter(key => key.includes('::row::'));
  assert(
    rows.every(key => used.has(key)),
    'sobrou linha solta',
  );
});

test('linha perdida no armazenamento não inventa histórico', async () => {
  const store = memoryStore(),
    history = new DocumentHistory(store),
    d = doc('{"n":0}');
  for (let i = 1; i <= 900; i++) d.setText('{"n":' + i + '}');
  await history.flush(d);
  store.rows.delete([...store.rows.keys()].find(key => key.includes('::row::')));
  const reopened = doc(d.text);
  assert.equal(await new DocumentHistory(store).attach(reopened), false);
  assert.equal(reopened.undoStack.length, 0);
  assert.equal(reopened.historyConflict, false);
});

test('cabeçalho danificado vira histórico vazio e a próxima gravação recomeça', async () => {
  const store = memoryStore(),
    d = doc('{"n":0}');
  d.setText('{"n":1}');
  await new DocumentHistory(store).flush(d);
  const head = store.rows.get(path);
  delete head.anchor;
  const errors = [],
    history = new DocumentHistory(store, { error: error => errors.push(error) }),
    reopened = doc(d.text);
  assert.equal(await history.attach(reopened), false);
  assert.deepEqual(errors, []);
  reopened.setText('{"n":2}');
  await history.flush(reopened);
  assert.deepEqual(errors, []);
  const last = doc(reopened.text);
  assert.equal(await new DocumentHistory(store).attach(last), true);
  last.undo();
  assert.equal(last.text, '{"n":1}');
});

test('registro da versão anterior continua valendo e passa para o formato novo', async () => {
  const legacy = {
      version: 1,
      path,
      changes: [
        [0, 0, '{"a":1}'],
        [5, 1, '2'],
        [5, 1, '3'],
      ],
      index: 1,
      updated: 10,
    },
    rows = new Map([[path, legacy]]),
    store = {
      get: async key => rows.get(key),
      put: async (key, value) => void rows.set(key, value),
      delete: async key => rows.delete(key),
    },
    history = new DocumentHistory(store),
    d = doc('{"a":2}');
  assert.equal(await history.attach(d), true);
  assert.equal(d.undoStack.length, 1);
  assert.equal(d.redoStack.length, 1);
  d.undo();
  assert.equal(d.text, '{"a":1}');
  d.redo();
  d.redo();
  assert.equal(d.text, '{"a":3}');
  await history.flush(d);
  assert.equal(rows.get(path).version, 2);
  const reopened = doc('{"a":3}');
  assert.equal(await new DocumentHistory(store).attach(reopened), true);
  reopened.undo();
  reopened.undo();
  assert.equal(reopened.text, '{"a":1}');
});

test('registro da versão anterior com troca impossível é recusado', () => {
  const d = doc('{}');
  assert.equal(
    restoreHistory(d, { version: 1, path, changes: [[3, 9, '']], index: 0, updated: 1 }),
    false,
  );
});

test('registro de outro caminho é recusado', () => {
  const source = doc('{}');
  source.setText('{"a":1}');
  const record = encodeHistory(source),
    other = new Document({ path: 'C:/pack/ui/outro.json', text: source.text });
  assert.equal(restoreHistory(other, record), false);
  assert.deepEqual(other.undoStack, []);
});

test('registro que não cabe no texto é recusado sem mexer no documento', () => {
  const source = doc('{}');
  source.setText('{"a":1}');
  source.setText('{"a":2}');
  const record = encodeHistory(source);
  record.changes[0][1] = 'outro texto';
  const d = doc('{}');
  assert.equal(restoreHistory(d, record), false);
  assert.deepEqual(d.undoStack, []);
});
