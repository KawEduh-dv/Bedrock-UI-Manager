import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { Document } from '../src/model.js';
import { controlKinds } from '../src/ui-constants.js';
import { wikiCatalog } from '../src/wiki-ui-catalog.js';
import { supplementalProperties } from '../src/supplemental-ui-catalog.js';
import { sampleOnlyControlKinds } from '../src/samples-ui-vocabulary.js';
import { propertyHelp, propertyEnums, propertyMetadata } from '../src/ui-schema.js';
import { referenceCatalog } from '../src/reference-book-model.js';
import { skipUnlessVanillaBase, vanillaBase } from './environment.js';

const literal = value => typeof value === 'string' && !/^[$#(@]/.test(value);

// Types, control keys and some enum values written in the official UI files.
async function samplesVocabulary(root) {
  const types = new Set(),
    keys = new Set(),
    values = { font_size: new Set(), input_mode_condition: new Set(), renderer: new Set() };
  const control = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.anim_type) return;
    if (literal(value.type)) types.add(value.type);
    for (const key of Object.keys(value)) if (!/^[$#]/.test(key)) keys.add(key);
    for (const child of Array.isArray(value.controls) ? value.controls : [])
      if (child && typeof child === 'object') Object.values(child).forEach(control);
    for (const branch of Array.isArray(value.variables) ? value.variables : [])
      if (branch && typeof branch === 'object') {
        if ('requires' in branch) keys.add('requires');
        for (const [key, inner] of Object.entries(branch)) if (key !== 'requires') control(inner);
      }
  };
  const walk = value => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== 'object') return;
    for (const [key, inner] of Object.entries(value)) {
      if (values[key] && literal(inner)) values[key].add(inner);
      walk(inner);
    }
  };
  for (const file of await readdir(root, { recursive: true })) {
    if (!String(file).endsWith('.json')) continue;
    const data = new Document({ text: await readFile(path.join(root, file), 'utf8') }).data;
    if (!data) continue;
    walk(data);
    for (const [name, value] of Object.entries(data)) if (!['namespace', 'ui_defs'].includes(name)) control(value);
  }
  return { types, keys, values };
}

test('BIB-07: every type, control key and value of the samples has an entry', async t => {
  const missing = await skipUnlessVanillaBase();
  if (missing) return t.skip(missing);
  const { types, keys, values } = await samplesVocabulary(path.join(await vanillaBase(), 'ui'));
  assert.ok(types.size > 20 && keys.size > 150);
  for (const type of types) assert.ok(controlKinds.includes(type) || Object.hasOwn(sampleOnlyControlKinds, type), type);
  const known = key =>
    Object.hasOwn(wikiCatalog.properties, key) ||
    Object.hasOwn(supplementalProperties, key) ||
    Object.hasOwn(propertyHelp, key);
  for (const key of keys) assert.ok(known(key), key);
  for (const [property, used] of Object.entries(values))
    for (const value of used) assert.ok(propertyEnums[property].includes(value), property + ' = ' + value);
});

test('BIB-07: a name found only in the samples is marked as not confirmed', () => {
  for (const name of ['requires', 'control_name', 'property_bag_for_children', 'factory_variables']) {
    const metadata = propertyMetadata(name);
    assert.ok(metadata, name);
    assert.equal(metadata.uncertain, true, name);
    assert.match(metadata.evidence, /\.json$/, name);
  }
  assert.ok(propertyEnums.font_size.includes('medium'));
  assert.ok(propertyEnums.input_mode_condition.includes('gamepad'));
  assert.ok(propertyEnums.renderer.includes('qr_code_renderer'));
  const rows = referenceCatalog();
  for (const type of ['scroll_track', 'tooltip_trigger', 'image_cycler', 'label_cycler', 'grid_page_indicator']) {
    const row = rows.find(entry => entry.id === 'control:' + type);
    assert.ok(row, type);
    assert.equal(row.uncertain, true, type);
  }
  assert.ok(rows.find(entry => entry.id === 'control:carousel_label'));
  assert.match(rows.find(entry => entry.id === 'control:scrollbar_track').description, /scroll_track/);
});
