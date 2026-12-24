// INS-020: o arraste conta a distância total e usa a mesma tabela de modificadores da roda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modifierFactor, modifiedStep, scrubValue } from '../src/numeric-scrub.js';

test('a mesma distância dá o mesmo valor, devagar ou rápido', () => {
  const total = (moves, step = 1) => {
    let travel = 0;
    for (const dx of moves) travel += dx;
    return scrubValue({ start: 0, step, travel });
  };
  assert.equal(total([120]), 30);
  assert.equal(total(Array(40).fill(3)), 30);
  assert.equal(total([1.3, 2.9, 7.7, 108.1]), 30);
  assert.equal(total(Array(120).fill(1), 0.01), 0.3);
});

test('Shift é rápido e Alt é fino, no arraste e na roda', () => {
  assert.equal(modifierFactor({ shiftKey: true }), 10);
  assert.equal(modifierFactor({ altKey: true }), 0.1);
  assert.equal(modifierFactor({}), 1);
  assert.equal(modifiedStep(0.01, { shiftKey: true }), 0.1);
  assert.equal(modifiedStep(0.01, { altKey: true }), 0.001);
  // Arraste de 4 px: um passo; com Shift, dez; com Alt, um décimo.
  assert.equal(scrubValue({ start: 0.5, step: 0.01, travel: 4 }), 0.51);
  assert.equal(scrubValue({ start: 0.5, step: 0.01, travel: 4 * 10 }), 0.6);
  assert.equal(scrubValue({ start: 0.5, step: 0.01, travel: 4 * 0.1, fine: true }), 0.501);
});

test('campo de passo inteiro, como layer, nunca recebe fração', () => {
  assert.equal(modifiedStep(1, { altKey: true }, true), 1);
  assert.equal(scrubValue({ start: 3, step: 1, travel: 4 * 0.1, fine: true, integer: true }), 3);
  assert.equal(scrubValue({ start: 3, step: 1, travel: 40 * 0.1, fine: true, integer: true }), 4);
  assert.equal(scrubValue({ start: 0.9, step: 0.01, travel: 400, min: 0, max: 1 }), 1);
});
