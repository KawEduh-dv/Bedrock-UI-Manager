import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAnimations } from '../src/animations.js';
import { Registry } from '../src/model.js';

const data = {
  namespace: 'test',
  out: { anim_type: 'alpha', from: 1, to: 0, duration: 1, play_event: 'evento.x' },
  out_chain: { anim_type: 'alpha', from: 0.8, to: 0.4, duration: 1, play_event: 'evento.x', next: '@test.out_tail' },
  out_tail: { anim_type: 'alpha', from: 0.4, to: 0, duration: 1 },
  enter: { anim_type: 'alpha', from: 0, to: 1, duration: 1, play_event: 'screen.enter' },
  free: { anim_type: 'alpha', from: 0, to: 0.5, duration: 1 },
};
const registry = new Registry();
registry.set([data]);
const design = ref => applyAnimations({ alpha: ref }, data, {}, registry, { enabled: false }, new Set()).alpha;

test('ANIM-13: em Design, animação que espera play_event mostra o from, como o In Game antes do evento', () => {
  assert.equal(design('@test.out'), 1);
  assert.equal(design('@test.out_chain'), 0.8);
});

test('ANIM-13: sem play_event ou com screen.enter, Design continua mostrando o estado final', () => {
  assert.equal(design('@test.enter'), 1);
  assert.equal(design('@test.free'), 0.5);
});
