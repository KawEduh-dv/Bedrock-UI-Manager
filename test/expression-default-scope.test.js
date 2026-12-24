import test from 'node:test';
import assert from 'node:assert/strict';
import { scope } from '../src/expression.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// FID-03: settings_common declara $label_offset|default [0,0] no controle de fora
// e [34,3] num painel de dentro; o default mais próximo vale, valor explícito nunca perde.
test('default aninhado substitui default herdado', () => {
  const outer = scope({}, { '$x|default': 0 });
  const inner = scope(outer, { '$x|default': 34 });
  assert.equal(inner.$x, 34);
  assert.equal(outer.$x, 0);
});

test('default aninhado não substitui valor explícito do ancestral', () => {
  const outer = scope({}, { $x: 7, '$x|default': 0 });
  const inner = scope(outer, { '$x|default': 34 });
  assert.equal(inner.$x, 7);
  const instance = scope(scope({}, { '$x|default': 0 }), { $x: 5 });
  assert.equal(scope(instance, { '$x|default': 34 }).$x, 5);
});

test('valor explícito vence default declarado no mesmo nível ou acima', () => {
  const outer = scope({}, { '$x|default': 0 });
  const inner = scope(outer, { $x: 12, '$x|default': 34 });
  assert.equal(inner.$x, 12);
  assert.equal(scope(inner, { '$x|default': 99 }).$x, 12);
});

test('encaminhamento "$x": "$x" mantém a natureza de default do valor herdado', () => {
  const outer = scope({}, { '$x|default': 0 });
  const forwarded = scope(outer, { $x: '$x' });
  assert.equal(scope(forwarded, { '$x|default': 34 }).$x, 34);
});

test('layout: label dentro de painel com default próprio usa o offset do painel', () => {
  const data = {
    namespace: 'fid03',
    main: {
      type: 'panel',
      size: [200, 100],
      '$label_offset|default': [0, 0],
      controls: [
        {
          line: {
            type: 'panel',
            size: ['100%', '100%'],
            '$label_offset|default': [34, 3],
            controls: [
              {
                leaf: {
                  type: 'image',
                  size: [10, 10],
                  anchor_from: 'top_left',
                  anchor_to: 'top_left',
                  offset: '$label_offset',
                },
              },
            ],
          },
        },
      ],
    },
  };
  const scene = layout(data, 'main', new Registry([data]), 200, 100, {}, { retainStates: true });
  const leaf = scene.items.find((n) => n.runtimeName === 'leaf');
  assert.equal(leaf.x, 34);
  assert.equal(leaf.y, 3);
});
