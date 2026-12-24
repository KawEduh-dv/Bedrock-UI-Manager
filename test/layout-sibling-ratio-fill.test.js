import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'jsonc-parser';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { vanillaBase, skipUnlessVanillaBase } from './environment.js';

// FID-11: inherit_max_sibling_*, default_size_scales_to_ratio e max_size em filho fill.
const find = (scene, name) => scene.items.find((n) => n.runtimeName === name);
const run = (data, options = {}) => layout(data, 'main', new Registry([data]), 400, 300, {}, { retainStates: true, ...options });

test('inherit_max_sibling_height usa a maior altura entre os irmãos', () => {
  const data = {
    namespace: 'fid11a',
    main: {
      type: 'stack_panel',
      orientation: 'horizontal',
      size: ['100%c', '100%cm'],
      controls: [
        { tall: { type: 'panel', size: [20, 30] } },
        { heir: { type: 'panel', size: [14, 10], inherit_max_sibling_height: true } },
        { wide: { type: 'panel', size: [50, 4], inherit_max_sibling_width: true } },
        { narrow: { type: 'panel', size: [8, 4], inherit_max_sibling_width: true } },
      ],
    },
  };
  const scene = run(data);
  assert.equal(find(scene, 'heir').h, 30);
  assert.equal(find(scene, 'heir').w, 14);
  assert.equal(find(scene, 'narrow').w, 50);
  assert.equal(find(scene, 'tall').h, 30);
});

test('default_size_scales_to_ratio deriva o eixo default da proporção da textura', () => {
  const data = {
    namespace: 'fid11b',
    main: {
      type: 'panel',
      size: [200, 40],
      controls: [
        { ratio: { type: 'image', texture: 'textures/ui/wide', size: ['default', '100%'], default_size_scales_to_ratio: true } },
        { plain: { type: 'image', texture: 'textures/ui/wide', size: ['default', '100%'] } },
      ],
    },
  };
  const scene = run(data, { textureSize: () => [16, 8] });
  assert.equal(find(scene, 'ratio').h, 40);
  assert.equal(find(scene, 'ratio').w, 80);
  assert.equal(find(scene, 'plain').w, 16);
});

test('filho fill respeita max_size e o resto vai para os outros fill', () => {
  const data = {
    namespace: 'fid11c',
    main: {
      type: 'stack_panel',
      orientation: 'vertical',
      size: [100, 200],
      controls: [
        { fixed: { type: 'panel', size: ['100%', 20] } },
        { capped: { type: 'panel', size: ['100%', 'fill'], max_size: ['100%', 66] } },
        { rest: { type: 'panel', size: ['100%', 'fill'] } },
      ],
    },
  };
  const scene = run(data);
  assert.equal(find(scene, 'capped').h, 66);
  assert.equal(find(scene, 'rest').h, 114);
});

const noVanilla = await skipUnlessVanillaBase();
test('cartography_screen_pocket: map_centerer fica em 66 de altura', { skip: noVanilla }, async () => {
  const root = await vanillaBase();
  const read = async (name) => parse(await fs.readFile(path.join(root, 'ui', name), 'utf8'), [], { allowTrailingComma: true });
  const pocket = await read('cartography_screen_pocket.json'),
    registry = new Registry([pocket, await read('cartography_screen.json'), await read('ui_common.json')]);
  const scene = layout(pocket, 'cartography_content_stack_panel', registry, 300, 400, {}, { retainStates: true });
  assert.equal(find(scene, 'map_centerer').h, 66);
});
