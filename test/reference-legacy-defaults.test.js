import test from 'node:test';
import assert from 'node:assert/strict';
import { propertyMetadata } from '../src/ui-schema.js';
import { wikiCatalog } from '../src/wiki-ui-catalog.js';
import { referenceCatalog, referenceSearch } from '../src/reference-book-model.js';

const rows = referenceCatalog(),
  byId = id => rows.find(row => row.id === id);

test('BIB-11: properties the wiki lists as legacy carry the legacy mark', () => {
  const legacy = Object.keys(wikiCatalog.properties).filter(name =>
    wikiCatalog.properties[name].every(row => row.legacy),
  );
  assert.ok(legacy.length >= 10);
  for (const name of legacy) assert.equal(propertyMetadata(name)?.legacy, true, name);
  for (const name of ['size', 'alpha', 'text', 'color']) assert.equal(propertyMetadata(name).legacy, undefined, name);
  assert.equal(byId('property:wrap').metadata.legacy, true);
});

test('BIB-11: every default in the wiki catalog shows up as the documented default', () => {
  for (const [name, list] of Object.entries(wikiCatalog.properties)) {
    const row = list.find(item => !item.legacy) || list[0];
    if (!('default' in row) || !propertyMetadata(name)) continue;
    assert.deepEqual(propertyMetadata(name).documentedDefault, row.default, name);
  }
  assert.equal(propertyMetadata('keep_ratio').documentedDefault, true);
  assert.deepEqual(propertyMetadata('color').documentedDefault, [1, 1, 1]);
});

test('BIB-11: composite types are explained in words and color lists the names used in the samples', () => {
  assert.equal(propertyMetadata('color').kindLabel, 'lista [r, g, b]');
  assert.notEqual(propertyMetadata('nineslice_size').kindLabel, 'json');
  for (const name of Object.keys(wikiCatalog.properties))
    if (propertyMetadata(name)) assert.notEqual(propertyMetadata(name).kindLabel, 'json', name);
  assert.deepEqual(propertyMetadata('color').namedValues, ['black', 'white']);
  // color continua com o editor de cor, sem virar lista fechada.
  assert.equal(propertyMetadata('color').choices, undefined);
});

test('BIB-11: each easing curve has its own description', () => {
  const curves = rows.filter(row => row.category === 'easing');
  assert.equal(curves.length, 32);
  assert.equal(new Set(curves.map(row => row.description)).size, 32);
  assert.ok(curves.every(row => !/^Curva de interpolação \/ interpolation curve$/.test(row.description)));
  assert.match(byId('easing:spring').description, /linear/);
});
