import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { referenceExample } from '../src/reference-book-model.js';

// BIB-27: enabled e localize também precisam mudar o desenho da demonstração. O exemplo fica ao
// lado de uma cópia sem a propriedade (reference).
function scene(data, translate) {
  const registry = new Registry();
  registry.set([data]);
  return layout(data, 'main', registry, 320, 180, {}, translate ? { translate } : {});
}

test('BIB-27: enabled false deixa o label filho com locked_color, e a cópia sem enabled não', () => {
  const data = referenceExample({ category: 'property', name: 'enabled' }),
    items = scene(data).items,
    locked = node => node.value.type === 'label' && node.parent?.value?.enabled === false && Array.isArray(node.value.locked_color);
  const example = items.find(node => node.runtimeName === 'example'),
    reference = items.find(node => node.runtimeName === 'reference');
  assert.ok(example && reference, 'a demonstração precisa do exemplo e da cópia');
  assert.equal(example.value.enabled, false);
  const labels = items.filter(node => node.value.type === 'label');
  assert.equal(labels.filter(locked).length, 1, 'só o label do exemplo fica travado');
  assert.ok(labels.some(node => !locked(node)), 'a cópia sem enabled mostra o label normal');
});

test('BIB-27: localize false mostra a chave, e a cópia sem localize mostra o texto do idioma', () => {
  const data = referenceExample({ category: 'property', name: 'localize' }),
    items = scene(data, key => ({ 'gui.done': 'Done' })[key] ?? key).items;
  const text = name => items.find(node => node.runtimeName === name)?.value.text;
  assert.equal(text('example'), 'gui.done');
  assert.equal(text('reference'), 'Done');
});
