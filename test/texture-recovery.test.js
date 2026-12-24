import assert from 'node:assert/strict';
import test from 'node:test';
import { PixelDocument, pixelDocumentChanges } from '../src/pixel-document.js';
import { RecoveryWriter, recoveryRows } from '../src/recovery.js';
import { unsavedWork } from '../src/unsaved-work.js';

function memoryStore() {
  return {
    rows: new Map(),
    log: [],
    async write({ drafts = [], remove = [] }) {
      for (const id of remove) {
        this.log.push('delete ' + id);
        this.rows.delete(id);
      }
      for (const draft of drafts) {
        this.log.push('put ' + draft.key);
        this.rows.set(draft.id, draft);
      }
    },
  };
}
function paintedDraft(key = 'new:a') {
  const model = new PixelDocument(4, 4, { name: 'Nova textura' });
  model.begin();
  model.paint(1, 1, 0xff0000ff);
  model.commit();
  return { key, reference: 'textures/ui/x', outputPath: 'textures/ui/y', model };
}
function writer(store, textures) {
  return new RecoveryWriter({ store, rows: () => recoveryRows(unsavedWork({ textures }), []) });
}

test('rascunho volta com pixels, nome e destino, e segue alterado depois de recuperado', async () => {
  const store = memoryStore(),
    draft = paintedDraft();
  await writer(store, [draft]).flush();
  const [row] = store.rows.values(),
    model = PixelDocument.fromProject(row.project);
  assert.equal(row.reference, 'textures/ui/x');
  assert.equal(row.outputPath, 'textures/ui/y');
  assert.equal(model.name, 'Nova textura');
  assert.deepEqual([...model.layer.pixels], [...draft.model.layer.pixels]);
});

test('só grava o que mudou e apaga o que deixou de ser rascunho', async () => {
  const store = memoryStore(),
    first = paintedDraft('new:a'),
    second = paintedDraft('new:b'),
    textures = [first, second],
    recovery = writer(store, textures);
  await recovery.flush();
  await recovery.flush();
  assert.deepEqual(store.log, ['put new:a', 'put new:b']);
  first.model.begin();
  first.model.paint(0, 0, 0xffffffff);
  first.model.commit();
  textures.pop();
  await recovery.flush();
  assert.deepEqual(store.log.slice(2), ['delete ' + second.recoveryId, 'put new:a']);
  assert.deepEqual([...store.rows.keys()], [first.recoveryId]);
});

test('projeto em bytes e em lista de números abrem igual', () => {
  const { model } = paintedDraft(),
    binary = PixelDocument.fromProject(model.project({ binary: true })),
    list = PixelDocument.fromProject(JSON.parse(JSON.stringify(model.project())));
  assert.deepEqual([...binary.layer.pixels], [...model.layer.pixels]);
  assert.deepEqual([...list.layer.pixels], [...model.layer.pixels]);
  assert(model.project({ binary: true }).layers[0].pixels instanceof Uint8Array);
  assert(Array.isArray(model.project().layers[0].pixels));
});

test('cada mudança do rascunho avisa na hora, inclusive desfazer e salvar', () => {
  const seen = [],
    listener = model => seen.push(model.dirty),
    model = new PixelDocument(2, 2, { name: 'x' });
  pixelDocumentChanges.add(listener);
  try {
    model.begin();
    model.paint(0, 0, 0xff0000ff);
    model.commit();
    assert.deepEqual(seen, [false, true]);
    model.undo();
    assert.equal(seen.at(-1), false);
    model.redo();
    assert.equal(seen.at(-1), true);
    model.markSaved();
    assert.equal(seen.at(-1), false);
    model.begin();
    model.cancel();
    assert.equal(seen.at(-1), false);
    assert.equal(seen.length, 7);
  } finally {
    pixelDocumentChanges.delete(listener);
  }
});
