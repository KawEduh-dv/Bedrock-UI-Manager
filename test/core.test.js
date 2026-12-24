import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Document, Registry, parseUI, walk, demo, get } from '../src/model.js';
import { layout, dimension } from '../src/layout.js';
import { validate } from '../src/validation.js';
import { vanillaBase } from './environment.js';
const require = createRequire(import.meta.url);
const { atomicSave, scan, within } = require('../io.cjs');
const vanilla = await vanillaBase(), sampleRoot = vanilla && path.join(vanilla, 'ui');
test('JSONC, comments, unknown fields, surgical editing, undo and redo', () => {
  const text = '{\n// keep me\n"namespace":"t", "main":{"type":"panel", "future":{"a":42}, "size":[20,30],},}';
  const d = new Document({ text });
  assert.equal(d.valid, true); d.edit(['main', 'size'], [50, 70]);
  assert.match(d.text, /keep me/); assert.deepEqual(d.data.main.future, { a: 42 });
  d.undo(); assert.equal(d.text, text); d.redo(); assert.deepEqual(d.data.main.size, [50, 70]);
  d.rename(['main'], 'root'); assert.deepEqual(d.data.root.future, { a: 42 }); assert.equal(d.data.main, undefined);
});
test('Invalid typed source stays intact, preview retains last valid data, visual mutations blocked', () => {
  const d = new Document({ text: JSON.stringify(demo) }); const valid = d.data;
  d.setText('{ "namespace": '); assert.equal(d.valid, false); assert.equal(d.text, '{ "namespace": '); assert.equal(d.data, valid);
  assert.throws(() => d.edit(['main', 'size'], [1, 1])); d.undo(); assert.equal(d.valid, true);
});
test('hierarchy traverses actual identifiers and nested controls', () => {
  const nodes = walk(demo); assert.equal(nodes.length, 5); assert.equal(nodes.at(-1).name, 'action@common_buttons.light_text_button');
  assert.equal(get(demo, nodes.at(-1).path).$button_text, 'Criar algo novo');
});
test('layout anchors, offsets, percent arithmetic, variables and inherited controls', () => {
  assert.equal(dimension('100%-21px', 100), 79); assert.equal(dimension('50%+2px', 100), 52);
  const reg = new Registry(); reg.set([{ namespace: 'common', base: { type: 'panel', size: [100, 50] } }]);
  const data = { namespace: 't', main: { type: 'panel', size: [200, 100], controls: [{ 'child@common.base': { offset: [10, 5] } }] } };
  const { items } = layout(data, 'main', reg, 480, 270);
  assert.equal(items[0].x, 140); assert.equal(items[0].y, 85);
  assert.equal(items[1].x, 200); assert.equal(items[1].y, 115); assert.equal(items[1].value.type, 'panel');
  assert.equal(items[1].editable, true);
});
test('cycles are reported and invisible controls are excluded', () => {
  const data = { namespace: 't', 'a@t.b': {}, 'b@t.a': {}, hidden: { type: 'panel', visible: false } };
  const reg = new Registry(); reg.set([data]); assert.match(reg.resolve('a@t.b', {}, data).warnings[0], /circular/);
  assert.equal(layout(data, 'hidden', reg, 100, 100).items.length, 0);
});
test('stack and explicit grid positions', () => {
  const reg = new Registry();
  const data = { namespace: 't', stack: { type: 'stack_panel', size: [100, 100], controls: [{ a: { type: 'panel', size: [20, 10] } }, { b: { type: 'panel', size: [20, 15] } }] }, grid: { type: 'grid', grid_dimensions: [2, 2], size: [100, 100], controls: [{ cell: { type: 'image', grid_position: [1, 1], size: [10, 10] } }] } };
  assert.equal(layout(data, 'stack', reg, 100, 100).items[2].y, 10);
  const grid = layout(data, 'grid', reg, 100, 100).items[1]; assert.equal(grid.x, 50); assert.equal(grid.y, 50);
});
test('validation flags unresolved references, malformed vectors, duplicates and missing textures without rejecting future properties', () => {
  const d = new Document({ text: JSON.stringify({ namespace: 't', 'root@absent.control': { future_property: 1, type: 'panel', size: [3], controls: [{ a: { type: 'image', texture: 'textures/x' } }, { a: { type: 'label' } }] } }) });
  const issues = validate(d, new Registry(), new Map());
  assert(issues.some(i => i.message.includes('Referência'))); assert(issues.some(i => i.message.includes('dois valores')));
  assert(issues.some(i => i.message.includes('duplicado'))); assert(issues.some(i => i.message.includes('Textura')));
  assert(!issues.some(i => i.message.includes('future_property')));
});
test('atomic save, conflict prevention, backup, resource scanning and path boundary', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bedrock-studio-test-'));
  try {
    const file = path.join(dir, 'ui.json'); await atomicSave(file, 'first');
    await atomicSave(file, 'second', 'first'); assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'first');
    await assert.rejects(atomicSave(file, 'third', 'first'), /alterado/); assert.equal(await fs.readFile(file, 'utf8'), 'second');
    assert.equal((await scan(dir)).length, 1); assert.equal(within(dir, path.join(dir, 'ui.json')), true); assert.equal(within(dir, dir + '-other/a'), false);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
test('all real Bedrock samples: lossless open/export and unknown property preservation', async t => {
  let list;
  try { list = await scan(sampleRoot); } catch { t.skip('Base vanilla não encontrada. Defina STUDIO_SAMPLES com a pasta bedrock-samples.'); return; }
  let count = 0, invalid = [];
  for (const file of list.filter(f => !f.image)) {
    const text = await fs.readFile(file.path, 'utf8'); const d = new Document({ text });
    assert.equal(d.text, text);
    if (!d.valid) { invalid.push(file.relative); continue; }
    const before = structuredClone(d.data); d.edit(['$studio_test_unknown'], { future: ['preserved', 12] });
    d.edit(['$studio_test_unknown'], undefined); assert.deepEqual(d.data, before, file.relative);
    d.undo(); d.undo(); assert.equal(d.text, text); count++;
  }
  console.log(`Real samples: ${count} parsed and round-tripped; ${invalid.length} syntax exceptions: ${invalid.join(', ')}`);
  assert(count > 100);
});
