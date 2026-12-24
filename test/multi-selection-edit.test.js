// DES-09: excluir e duplicar vários controles num único editMany, com índices certos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document } from '../src/model.js';
import { removalPatches, duplicationPlan } from '../src/multi-selection-edit.js';

const source = () =>
  new Document({
    name: 'grupo.json',
    text: JSON.stringify(
      {
        namespace: 'grupo',
        main: {
          type: 'panel',
          controls: [
            { a: { type: 'label', text: 'a' } },
            { b: { type: 'label', text: 'b' } },
            { c: { type: 'panel', controls: [{ d: { type: 'image' } }, { e: { type: 'image' } }] } },
            { 'f@grupo.modelo': {} },
          ],
        },
        modelo: { type: 'panel' },
      },
      null,
      2,
    ),
  });
const names = list => list.map(entry => Object.keys(entry)[0]);

test('excluir vários na mesma lista e em listas diferentes é um passo só', () => {
  const doc = source(),
    undoBefore = doc.undoStack.length;
  doc.editMany(
    removalPatches(doc.data, [
      ['main', 'controls', 0, 'a'],
      ['main', 'controls', 2, 'c', 'controls', 1, 'e'],
      ['main', 'controls', 1, 'b'],
    ]),
  );
  assert.deepEqual(names(doc.data.main.controls), ['c', 'f@grupo.modelo']);
  assert.deepEqual(names(doc.data.main.controls[0].c.controls), ['d']);
  assert.equal(doc.undoStack.length, undoBefore + 1);
  doc.undo();
  assert.deepEqual(names(doc.data.main.controls), ['a', 'b', 'c', 'f@grupo.modelo']);
  assert.throws(() => removalPatches(doc.data, [['main', 'controls', 9, 'z']]), /não está neste arquivo/);
});

test('duplicar vários cria cópias logo depois de cada um e diz onde elas ficaram', () => {
  const doc = source(),
    paths = [
      ['main', 'controls', 0, 'a'],
      ['main', 'controls', 3, 'f@grupo.modelo'],
      ['main', 'controls', 2, 'c', 'controls', 0, 'd'],
    ],
    plan = duplicationPlan(doc.data, paths);
  doc.editMany(plan.patches);
  assert.deepEqual(names(doc.data.main.controls), ['a', 'a_copy', 'b', 'c', 'f@grupo.modelo', 'f_copy@grupo.modelo']);
  assert.deepEqual(names(doc.data.main.controls[3].c.controls), ['d', 'd_copy', 'e']);
  // O caminho final já conta as inserções anteriores na mesma lista e nos ancestrais.
  for (const copy of plan.copies) {
    const parent = copy.slice(0, -2).reduce((value, key) => value[key], doc.data);
    assert.ok(Object.hasOwn(parent[copy.at(-2)], copy.at(-1)), JSON.stringify(copy));
  }
  assert.deepEqual(plan.copies[0], ['main', 'controls', 1, 'a_copy']);
  assert.deepEqual(plan.copies[2], ['main', 'controls', 3, 'c', 'controls', 1, 'd_copy']);
  // Nome já usado ganha número.
  const again = duplicationPlan(doc.data, [['main', 'controls', 0, 'a']]);
  assert.equal(again.copies[0].at(-1), 'a_copy2');
});
