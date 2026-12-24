import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-13: grid sem grid_dimensions mede uma célula, como a célula gerada;
// grid_fill_direction "vertical" preenche coluna por coluna.
const cell = { type: 'image', texture: 'textures/ui/slot', size: [32, 32] };

test('grid sem grid_dimensions mede a altura de uma célula', () => {
  const data = {
    namespace: 'fid13',
    cell,
    main: { type: 'panel', size: [200, 200], controls: [{ grid_none: { type: 'grid', size: [64, 'default'], grid_item_template: 'fid13.cell' } }] },
  };
  const scene = layout(data, 'main', new Registry([data]), 200, 200);
  const grid = scene.items.find((n) => n.runtimeName === 'grid_none');
  assert.equal(grid.kids.length, 1);
  assert.equal(grid.h, 32);
});

test('grid_fill_direction vertical numera e posiciona coluna por coluna', () => {
  const make = (direction) => ({
    namespace: 'fid13',
    cell,
    main: {
      type: 'grid',
      size: [64, 96],
      anchor_from: 'top_left',
      anchor_to: 'top_left',
      grid_dimensions: [2, 3],
      grid_item_template: 'fid13.cell',
      ...(direction ? { grid_fill_direction: direction } : {}),
    },
  });
  const cells = (direction) => {
    const data = make(direction),
      scene = layout(data, 'main', new Registry([data]), 64, 96);
    return scene.items[0].kids.map((k) => [k.value.collection_index, k.x - scene.items[0].x, k.y - scene.items[0].y]);
  };
  assert.deepEqual(cells('vertical').slice(0, 4), [
    [0, 0, 0],
    [1, 0, 32],
    [2, 0, 64],
    [3, 32, 0],
  ]);
  assert.deepEqual(cells().slice(0, 3), [
    [0, 0, 0],
    [1, 32, 0],
    [2, 0, 32],
  ]);
});

test('filho declarado com grid_position recebe o índice da direção vertical', () => {
  const data = {
    namespace: 'fid13',
    main: {
      type: 'grid',
      size: [64, 96],
      grid_dimensions: [2, 3],
      grid_fill_direction: 'vertical',
      controls: [{ a: { type: 'label', text: '#collection_index', grid_position: [1, 0], size: [32, 32] } }],
    },
  };
  const scene = layout(data, 'main', new Registry([data]), 64, 96);
  assert.equal(scene.items.find((n) => n.runtimeName === 'a').vars['#collection_index'], 3);
});
