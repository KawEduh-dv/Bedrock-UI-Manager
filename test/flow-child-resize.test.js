import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { dragRect } from '../src/drag.js';
import { constrainGesture, gestureLocks, gestureProperties } from '../src/gesture-edit.js';

const scene = parent => {
  const data = {
      namespace: 'f',
      main: {
        type: 'panel',
        size: [300, 200],
        controls: [
          {
            box: {
              size: [200, 100],
              ...parent,
              controls: ['s1', 's2', 's3'].map(name => ({ [name]: { type: 'panel', size: [40, 20] } })),
            },
          },
        ],
      },
    },
    registry = new Registry();
  registry.set([data]);
  return layout(data, 'main', registry, 300, 200).items;
};
// Mesmo caminho do canvas: dragRect, depois a restrição do gesto, depois as propriedades gravadas.
const resize = (node, handle, dx, dy) => {
  const limited = constrainGesture(node, dragRect(node, dx, dy, handle, false, false), gestureLocks(node));
  return { rect: limited.rect, properties: gestureProperties(node, limited.rect, handle) };
};
const child = (items, name = 's2') => items.find(n => n.runtimeName === name || n.name === name);

test('filho de stack redimensionado não ganha offset: a posição é do fluxo (INS-005)', () => {
  for (const orientation of ['horizontal', 'vertical']) {
    const items = scene({ type: 'stack_panel', orientation }),
      s2 = child(items);
    for (const [handle, dx, dy] of [
      ['e', 20, 0],
      ['s', 0, 10],
      ['w', -20, 0],
      ['n', 0, -10],
    ]) {
      const { rect, properties } = resize(s2, handle, dx, dy);
      assert.equal(properties.offset, undefined, orientation + ' ' + handle + ' ' + JSON.stringify(properties));
      assert.deepEqual([rect.x, rect.y], [s2.x, s2.y], orientation + ' ' + handle + ': a prévia saiu do lugar');
      assert.ok(properties.size, orientation + ' ' + handle);
    }
  }
});

test('filho de grid redimensionado não ganha offset (INS-005)', () => {
  const s2 = child(scene({ type: 'grid', grid_dimensions: [3, 1] }));
  for (const [handle, dx, dy] of [
    ['e', 20, 0],
    ['s', 0, 10],
    ['w', -20, 0],
  ]) {
    const { properties } = resize(s2, handle, dx, dy);
    assert.equal(properties.offset, undefined, handle + ' ' + JSON.stringify(properties));
  }
});

test('fora do fluxo, e no eixo cruzado com use_child_anchors, a compensação por anchor_to continua', () => {
  const free = child(scene({ type: 'panel' }));
  assert.deepEqual(resize(free, 'e', 20, 0).properties.offset, [10, 0]);
  const anchored = child(scene({ type: 'stack_panel', orientation: 'horizontal', use_child_anchors: true }));
  assert.deepEqual(resize(anchored, 's', 0, 10).properties.offset, [0, 5]);
  assert.equal(resize(anchored, 'e', 20, 0).properties.offset, undefined);
});
