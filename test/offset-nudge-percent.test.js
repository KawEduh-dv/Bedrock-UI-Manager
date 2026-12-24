// INS-019 e D17: a seta soma 1 px em qualquer forma de offset e nunca mexe no percentual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeOffset, nudgeOffsetValue } from '../src/offset-nudge.js';

test('seta em offset percentual soma pixels e mantém o percentual', () => {
  assert.equal(nudgeOffsetValue('10%', 1), '10% + 1px');
  assert.equal(nudgeOffsetValue('50%-10px', 1), '50%-9px');
  assert.equal(nudgeOffsetValue('100% - 4px', -1), '100% - 5px');
  assert.equal(nudgeOffsetValue('10%x', -1), '10%x - 1px');
  assert.deepEqual(nudgeOffset([10, '20%'], 'ArrowDown'), [10, '20% + 1px']);
});

test('a forma com espaços é aceita, como no arraste e nos samples', () => {
  assert.equal(nudgeOffsetValue('10% + 5px', 1), '10% + 6px');
  assert.equal(nudgeOffsetValue('100%c + 2px', -2), '100%c');
});

test('dez toques somam dez pixels, sem depender do tamanho do pai', () => {
  let value = '10%';
  for (let i = 0; i < 10; i++) value = nudgeOffsetValue(value, 1);
  assert.equal(value, '10% + 10px');
  assert.throws(() => nudgeOffsetValue('$x', 1), /dinâmico/);
});
