import test from 'node:test';
import assert from 'node:assert/strict';
import { propertyHelp, controlProperties, propertyMetadata, propertyAllowedForType } from '../src/ui-schema.js';
import { wikiCatalog } from '../src/wiki-ui-catalog.js';
import { supplementalProperties } from '../src/supplemental-ui-catalog.js';
import { documentationURL } from '../documentation.mjs';
import { referenceCatalog, referenceExample } from '../src/reference-book-model.js';
import { practicalRecipes } from '../src/reference-recipes.js';
import { formattedTextLines, useTextContext } from '../src/text.js';
import { Document } from '../src/model.js';

// Keys outside the wiki property tables, each confirmed in the official samples.
const confirmedElsewhere = {
  type: 'wiki, seção UI Elements; todos os arquivos dos samples',
  namespace: '204 arquivos dos samples',
  factory: '50 arquivos dos samples',
  control_ids: '39 arquivos dos samples',
  ui_defs: 'ui/_ui_defs.json dos samples',
};

test('BIB-04: every offered key comes from the wiki, the samples or a documented exception', () => {
  const known = key =>
    Object.hasOwn(wikiCatalog.properties, key) ||
    Object.hasOwn(supplementalProperties, key) ||
    Object.hasOwn(confirmedElsewhere, key);
  for (const key of [...Object.keys(propertyHelp), ...Object.keys(controlProperties)]) assert.ok(known(key), key);
});

test('BIB-04: text_wrapping is not offered, documented nor used by the examples', () => {
  assert.equal(propertyHelp.text_wrapping, undefined);
  assert.equal(controlProperties.text_wrapping, undefined);
  assert.equal(propertyMetadata('text_wrapping'), null);
  assert.doesNotMatch(documentationURL('text_wrapping'), /#text$/);
  const catalog = referenceCatalog();
  assert.ok(!catalog.some(entry => entry.name === 'text_wrapping'));
  assert.doesNotMatch(JSON.stringify(catalog.map(entry => referenceExample(entry))), /text_wrapping/);
  const used = JSON.stringify(practicalRecipes.map(recipe => recipe.make()));
  assert.doesNotMatch(used, /text_wrapping/);
});

test('BIB-04: a text_wrapping already in the file stays there and does not change the preview', () => {
  const text = '{"namespace":"demo","a":{"type":"label","text":"one two three","text_wrapping":false}}';
  const document = new Document({ text });
  assert.equal(document.data.a.text_wrapping, false);
  assert.equal(propertyAllowedForType('text_wrapping', 'label'), true);
  useTextContext({ font: '', measureText: value => ({ width: value.length }) });
  try {
    const lines = value => formattedTextLines(value, 8).map(line => line.map(run => run.text).join(''));
    assert.deepEqual(lines(document.data.a), lines({ text: 'one two three' }));
    assert.deepEqual(lines(document.data.a), ['one two', 'three']);
  } finally {
    useTextContext(undefined);
  }
});
