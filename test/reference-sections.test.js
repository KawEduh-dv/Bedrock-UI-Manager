import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceCatalog, referenceSection, referenceSubsection } from '../src/reference-book-model.js';

const rows = referenceCatalog(),
  row = name => rows.find(entry => entry.id === 'property:' + name);

test('BIB-09: animation properties of the wiki are listed under Animações', () => {
  for (const name of ['anim_type', 'from', 'to', 'duration', 'easing', 'next', 'play_event', 'looping']) {
    assert.equal(referenceSection(row(name)), 'animation', name);
    assert.equal(referenceSubsection(row(name)), 'Propriedades de animação', name);
  }
});

test('BIB-09: keys of a binding entry are listed under Bindings', () => {
  for (const name of ['binding_type', 'binding_name', 'source_property_name', 'binding_condition']) {
    assert.equal(referenceSection(row(name)), 'binding', name);
    assert.equal(referenceSubsection(row(name)), 'Propriedades de binding', name);
  }
  // The control property that holds the list stays with the other properties.
  assert.equal(referenceSection(row('bindings')), 'property');
  assert.equal(referenceSection(row('size')), 'property');
});
