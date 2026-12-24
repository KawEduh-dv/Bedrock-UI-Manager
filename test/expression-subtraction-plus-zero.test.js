import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/expression.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-18: a wiki (dynamic-content-generation) escreve (#count - 'Count:' + 0)
// e diz que a subtração "gets the int value" e que o + 0 dá 0 com texto vazio.
// A página type-conversion manda texto + número concatenar ('Result: ' + #num).

test('texto numérico que sai de uma subtração de textos soma como número', () => {
  assert.equal(evaluate("(#count - 'Count:' + 0)", { '#count': 'Count:3' }), 3);
  assert.equal(evaluate("((#count - 'Count:') + 0)", { '#count': 'Count:15' }), 15);
  assert.equal(evaluate("(#count - 'Count:' + 2)", { '#count': 'Count:3' }), 5);
  // "+ 0 sets a default value of 0 if the string is empty."
  assert.equal(evaluate("(#count - 'Count:' + 0)", { '#count': 'Count:' }), 0);
});

test('fora da subtração, texto + número continua concatenando', () => {
  assert.equal(evaluate("('75' + 0)"), '750');
  assert.equal(evaluate("('Result: ' + #num)", { '#num': 10 }), 'Result: 10');
  // Sobra que não é número continua texto.
  assert.equal(evaluate("(#count - 'Count:' + 0)", { '#count': 'Count:abc' }), 'abc0');
  // A subtração sozinha continua devolvendo texto (o label mostra 05, não 5).
  assert.equal(evaluate("(#t - 'Time: ')", { '#t': 'Time: 05' }), '05');
  assert.equal(evaluate("((#t - 'Time: ') + '%')", { '#t': 'Time: 05' }), '05%');
});

test('exemplo control_name da wiki gera 3 filhos para Count:3', () => {
  const data = {
    namespace: 'hud',
    hud_apple: { type: 'image', texture: 'textures/items/apple', size: [32, 32] },
    apple_factory: {
      type: 'stack_panel',
      size: ['100%cm', '100%c'],
      factory: { name: 'hud_apple_factory', control_name: 'hud.hud_apple' },
      bindings: [
        { binding_name: '#hud_title_text_string', binding_name_override: '#count' },
        {
          binding_type: 'view',
          source_property_name: "(#count - 'Count:' + 0)",
          target_property_name: '#collection_length',
        },
      ],
    },
  };
  const scene = layout(data, 'apple_factory', new Registry([data]), 400, 300, {}, {
    overrides: { '#hud_title_text_string': 'Count:3' },
  });
  const owner = scene.items.find((n) => n.runtimeName === 'apple_factory');
  assert.equal(owner.kids.length, 3);
});
