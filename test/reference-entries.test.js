import test from 'node:test';
import assert from 'node:assert/strict';
import { wikiCatalog } from '../src/wiki-ui-catalog.js';
import { referenceCatalog, referenceSearch } from '../src/reference-book-model.js';

const rows = referenceCatalog(),
  byId = id => rows.find(row => row.id === id);

test('BIB-14: game names and renderers are in the Library', () => {
  assert.equal(referenceSearch(rows, 'button.menu_exit')[0].id, 'symbol:button.menu_exit');
  assert.equal(referenceSearch(rows, 'inventory_item_renderer')[0].id, 'renderer:inventory_item_renderer');
  for (const name of wikiCatalog.renderers) assert.ok(rows.some(row => row.name === name), name);
  assert.equal(byId('renderer:qr_code_renderer').uncertain, true);
});

test('BIB-14: main entries have related entries that exist', () => {
  const ids = new Set(rows.map(row => row.id));
  for (const id of [
    'property:size',
    'property:anchor_from',
    'property:texture',
    'control:panel',
    'control:label',
    'animation:alpha',
    'easing:linear',
    'symbol:button.menu_exit',
    'renderer:inventory_item_renderer',
  ]) {
    const related = byId(id)?.related;
    assert.ok(related?.length, id);
    assert.ok(
      related.every(item => ids.has(item) && item !== id),
      id,
    );
  }
  assert.ok(byId('property:anchor_from').related.includes('property:anchor_to'));
});

test('BIB-14: guides for common problems and preview versus game, and the wiki retrieval date', () => {
  assert.equal(referenceSearch(rows, 'problemas comuns')[0].id, 'guide:common-problems');
  assert.equal(referenceSearch(rows, 'prévia jogo')[0].id, 'guide:preview-vs-game');
  assert.ok(byId('guide:common-problems').steps.length >= 4);
  assert.equal(byId('property:size').retrievedOn, wikiCatalog.retrievedOn);
});
