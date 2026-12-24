import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceCatalog, referenceSearch } from '../src/reference-book-model.js';

const rows = referenceCatalog();

test('BIB-30: a query of only spaces keeps every entry in the book order', () => {
  const found = referenceSearch(rows, '   ');
  assert.equal(found.length, rows.length);
  assert.deepEqual(
    found.map(entry => entry.id),
    rows.map(entry => entry.id),
  );
});

test('BIB-30: a single common letter matches names, not every description', () => {
  for (const query of ['a', 'é', 'e']) {
    const found = referenceSearch(rows, query);
    assert.ok(found.length < rows.length / 2, `${query}: ${found.length} / ${rows.length}`);
    const letter = query.normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const entry of found.slice(0, 20))
      assert.ok(
        entry.name
          .toLowerCase()
          .split(/[\s_./-]+/)
          .some(word => word.startsWith(letter)) || entry.name.toLowerCase().replace(/^#/, '').startsWith(letter),
        `${query}: ${entry.id}`,
      );
  }
});

test('BIB-31: among equal matches the name closest to the query leads', () => {
  assert.equal(referenceSearch(rows, 'scroll')[0].id, 'control:scroll_view');
  assert.equal(referenceSearch(rows, 'rolagem')[0].id, 'control:scroll_view');
});
