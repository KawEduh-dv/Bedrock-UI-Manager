import assert from 'node:assert/strict';
import test from 'node:test';
import { Registry } from '../src/model.js';
import { animationDefinitionEntries } from '../src/animation-definitions.js';

test('ANIM-23: definição que herda anim_type aparece na lista de animações', () => {
  const data = {
    namespace: 'm',
    reuse: { anim_type: 'offset', from: [0, 0], to: [20, 0], duration: 1 },
    'child@m.reuse': { duration: 2 },
    'painel@m.base': { size: [1, 1] },
    base: { type: 'panel' },
    'quebrada@m.nao_existe': { duration: 1 },
  };
  const registry = new Registry();
  registry.set([data]);
  assert.deepEqual(
    animationDefinitionEntries(registry).map(([ref]) => ref),
    ['m.reuse', 'm.child'],
  );
});
