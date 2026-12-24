// INS-024: "Anexar a um grid / stack irmão" escolhe o destino entre os irmãos e anexa sem pedir ponto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { reattachTargets, reattachToContainerPatch } from '../src/flow-edit.js';

function fixture(gridDimensions = [2, 1]) {
  const doc = new Document({
    text: JSON.stringify({
      namespace: 'anexar',
      root: {
        type: 'panel',
        size: [300, 200],
        controls: [
          {
            pilha: {
              type: 'stack_panel',
              size: [60, 120],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              orientation: 'vertical',
              controls: [{ a: { type: 'panel', size: [60, 20] } }, { b: { type: 'panel', size: [60, 20] } }],
            },
          },
          {
            grade: {
              type: 'grid',
              size: [80, 40],
              offset: [100, 0],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              grid_dimensions: gridDimensions,
              controls: [{ g: { type: 'panel', size: [40, 40], grid_position: [0, 0] } }],
            },
          },
          { solto: { type: 'panel', size: [60, 20], offset: [0, 15], anchor_from: 'top_left', anchor_to: 'top_left' } },
          { lista: { type: 'stack_panel', size: [10, 10], offset: [200, 0], collection_name: 'itens' } },
        ],
      },
    }),
  });
  const registry = new Registry();
  const scene = () => {
    registry.set([doc.data]);
    return layout(doc.data, 'root', registry, 300, 200);
  };
  return { doc, scene };
}

test('os destinos são os stacks e grids irmãos, sem coleção, e nada para quem já está num layout', () => {
  const f = fixture(),
    scene = f.scene(),
    solto = scene.items.find(n => n.runtimeName === 'solto'),
    a = scene.items.find(n => n.runtimeName === 'a');
  assert.deepEqual(
    reattachTargets(solto).map(n => n.runtimeName),
    ['pilha', 'grade'],
  );
  assert.deepEqual(reattachTargets(a), []);
});

test('anexar ao stack entra na ordem pela posição atual', () => {
  const f = fixture(),
    scene = f.scene(),
    solto = scene.items.find(n => n.runtimeName === 'solto'),
    pilha = scene.items.find(n => n.runtimeName === 'pilha');
  f.doc.editMany(reattachToContainerPatch(f.doc, solto, pilha));
  const root = f.doc.data.root.controls.map(e => Object.keys(e)[0]),
    kids = f.doc.data.root.controls[0].pilha.controls.map(e => Object.keys(e)[0]);
  assert.deepEqual(root, ['pilha', 'grade', 'lista']);
  assert.deepEqual(kids, ['a', 'solto', 'b']);
  f.doc.undo();
  assert.deepEqual(
    f.doc.data.root.controls.map(e => Object.keys(e)[0]),
    ['pilha', 'grade', 'solto', 'lista'],
  );
});

test('anexar ao grid usa a primeira célula livre quando a do centro está ocupada', () => {
  const f = fixture(),
    scene = f.scene(),
    solto = scene.items.find(n => n.runtimeName === 'solto'),
    grade = scene.items.find(n => n.runtimeName === 'grade');
  f.doc.editMany(reattachToContainerPatch(f.doc, solto, grade));
  const entry = f.doc.data.root.controls[1].grade.controls.find(e => e.solto);
  assert.deepEqual(entry.solto.grid_position, [1, 0]);
});

test('grid cheio recusa com explicação, sem gravar', () => {
  const f = fixture([1, 1]),
    scene = f.scene(),
    before = f.doc.text,
    solto = scene.items.find(n => n.runtimeName === 'solto'),
    grade = scene.items.find(n => n.runtimeName === 'grade');
  assert.throws(() => reattachToContainerPatch(f.doc, solto, grade), /não tem célula livre/);
  assert.equal(f.doc.text, before);
});
