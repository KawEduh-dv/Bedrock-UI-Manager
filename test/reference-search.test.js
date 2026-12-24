import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceCatalog, referenceSearch, referenceSection } from '../src/reference-book-model.js';

const rows = referenceCatalog(),
  first = query => referenceSearch(rows, query)[0];

test('BIB-10: a whole word or alias ranks above a word that only contains the term', () => {
  assert.equal(first('cor').name, 'color');
  assert.equal(first('opacidade').name, 'alpha');
  assert.equal(first('tamanho').name, 'size');
});

test('BIB-10: the lesson term, the Portuguese spelling and the name without underscore find the entry', () => {
  assert.equal(first('flipbook').name, 'flip_book');
  assert.equal(first('alfa').name, 'alpha');
  assert.equal(first('clipratio').name, 'clip_ratio');
});

test('BIB-10: names known to the game from the wiki lists are searchable', () => {
  const hit = first('button.menu_exit');
  assert.equal(hit.name, 'button.menu_exit');
  assert.equal(referenceSection(hit), 'symbol');
  assert.ok(referenceSearch(rows, 'menu_exit').some(entry => entry.name === 'button.menu_exit'));
  // A # name already described as a property is not listed twice.
  const names = rows.filter(entry => entry.name === '#visible').map(entry => entry.id);
  assert.ok(names.length <= 1, names.join(', '));
});
