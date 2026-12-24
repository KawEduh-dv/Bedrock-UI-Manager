import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { referenceExample } from '../src/reference-book-model.js';

// BIB-14: a Biblioteca demonstra factory e coleção. Cada demonstração repete o mesmo template
// três vezes, lado a lado, como a prévia do editor desenharia.
const copies = data => {
  const registry = new Registry();
  registry.set([data]);
  return layout(data, 'main', registry, 320, 180, {}, {}).items.filter(
    item => item.value.texture && item.runtimeName !== 'example',
  );
};

for (const name of ['factory', 'collection_panel'])
  test('demonstração de ' + name + ' repete o template três vezes', () => {
    const data = referenceExample({ category: 'control', name });
    assert.ok(data, 'sem demonstração');
    const items = copies(data);
    assert.equal(items.length, 3);
    assert.equal(new Set(items.map(item => Math.round(item.x))).size, 3, 'cópias sobrepostas');
  });
