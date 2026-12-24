import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-19: grid_position ['a', 2] deixava x = NaN. Posição que não tem os dois eixos
// numéricos fica com a célula automática, como se o campo não existisse.

const scene = controls => {
  const data = {
    namespace: 'g',
    cell: { type: 'image', texture: 'textures/ui/white', size: [10, 10] },
    main: { type: 'grid', size: [40, 40], grid_dimensions: [4, 4], $p: [1, 0], controls },
  };
  return layout(data, 'main', new Registry([data]), 100, 100);
};
const at = (s, name) => {
  const n = s.items.find(item => item.runtimeName === name);
  return [n.x, n.y];
};

test('grid_position não numérico usa a célula automática, sem NaN', () => {
  const s = scene([
    { 'a@g.cell': { grid_position: ['a', 2] } },
    { 'b@g.cell': { grid_position: [null, 1] } },
    { 'c@g.cell': { grid_position: ['', ''] } },
  ]);
  // Grid em (30, 30) com células de 10 px: índices 0, 1 e 2 na primeira linha.
  assert.deepEqual(at(s, 'a'), [30, 30]);
  assert.deepEqual(at(s, 'b'), [40, 30]);
  assert.deepEqual(at(s, 'c'), [50, 30]);
  for (const item of s.items) assert.ok(Number.isFinite(item.x) && Number.isFinite(item.y), item.runtimeName);
});

test('grid_position numérico, por variável ou em texto numérico continua valendo', () => {
  const s = scene([
    { 'a@g.cell': { grid_position: [3, 3] } },
    { 'b@g.cell': { grid_position: '$p' } },
    { 'c@g.cell': { grid_position: ['2', '1'] } },
  ]);
  assert.deepEqual(at(s, 'a'), [60, 60]);
  assert.deepEqual(at(s, 'b'), [40, 30]);
  assert.deepEqual(at(s, 'c'), [50, 40]);
});
