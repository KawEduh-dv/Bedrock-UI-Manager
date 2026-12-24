import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-12: exemplos da wiki (dynamic content generation) com #collection_length
// sobrescrito por binding numa factory sem collection_name.
const hudApple = { type: 'image', texture: 'textures/items/apple', size: [32, 32] };
const hudLabel = { type: 'label', text: 'Apple!', shadow: true };
const factoryKids = (scene) => {
  const owner = scene.items.find((n) => n.runtimeName === 'apple_factory');
  return owner.kids;
};

test('control_name: #collection_length numérico repete o controle', () => {
  const data = {
    namespace: 'hud',
    hud_apple: hudApple,
    apple_factory: {
      type: 'stack_panel',
      size: ['100%cm', '100%c'],
      factory: { name: 'hud_apple_factory', control_name: 'hud.hud_apple' },
      bindings: [
        { binding_name: '#hud_title_text_string', binding_name_override: '#count' },
        // Conversão documentada em type-conversion (0 + texto numérico).
        {
          binding_type: 'view',
          source_property_name: "(0 + (#count - 'Count:'))",
          target_property_name: '#collection_length',
        },
      ],
    },
  };
  const scene = layout(data, 'apple_factory', new Registry([data]), 400, 300, {}, {
    overrides: { '#hud_title_text_string': 'Count:3' },
  });
  const kids = factoryKids(scene);
  assert.equal(kids.length, 3);
  assert.equal(scene.items.find((n) => n.runtimeName === 'apple_factory').h, 96);
  assert.ok(kids.every((k) => k.value.texture === 'textures/items/apple'));
});

test('control_ids: lista vinda do property_bag escolhe as chaves na ordem', () => {
  const data = {
    namespace: 'hud',
    hud_apple: hudApple,
    hud_label: hudLabel,
    apple_factory: {
      type: 'stack_panel',
      size: ['100%cm', '100%c'],
      factory: { name: 'hud_apple_factory', control_ids: { apple: 'hud.hud_apple', label: 'hud.hud_label' } },
      property_bag: { '#list1': ['apple', 'label'], '#list2': ['label', 'apple'] },
      bindings: [
        { binding_name: '#hud_title_text_string', binding_name_override: '#choice' },
        { binding_type: 'view', source_property_name: "('#list' + #choice)", target_property_name: '#collection_length' },
      ],
    },
  };
  const types = (choice) =>
    factoryKids(
      layout(data, 'apple_factory', new Registry([data]), 400, 300, {}, { overrides: { '#hud_title_text_string': choice } }),
    ).map((k) => k.value.type);
  assert.deepEqual(types('1'), ['image', 'label']);
  assert.deepEqual(types('2'), ['label', 'image']);
});

test('max_children_size limita a quantidade gerada', () => {
  const data = {
    namespace: 'hud',
    hud_apple: hudApple,
    apple_factory: {
      type: 'stack_panel',
      size: ['100%cm', '100%c'],
      factory: { name: 'hud_apple_factory', control_name: 'hud.hud_apple', max_children_size: 2 },
      bindings: [{ binding_type: 'view', source_property_name: '(5)', target_property_name: '#collection_length' }],
    },
  };
  assert.equal(factoryKids(layout(data, 'apple_factory', new Registry([data]), 400, 300)).length, 2);
});
