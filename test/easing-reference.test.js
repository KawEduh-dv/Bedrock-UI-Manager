import assert from 'node:assert/strict';
import test from 'node:test';
import { ease } from '../src/animation-interpolation.js';
import { easingNames } from '../src/ui-constants.js';

// Funções de https://easings.net/, a referência citada no topo de animation-interpolation.js.
const c1 = 1.70158,
  c2 = c1 * 1.525,
  c3 = c1 + 1,
  c4 = (2 * Math.PI) / 3,
  c5 = (2 * Math.PI) / 4.5;
const outBounce = x => {
  const n1 = 7.5625,
    d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
};
const reference = {
  linear: x => x,
  in_quad: x => x * x,
  out_quad: x => 1 - (1 - x) * (1 - x),
  in_out_quad: x => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2),
  in_cubic: x => x ** 3,
  out_cubic: x => 1 - (1 - x) ** 3,
  in_out_cubic: x => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  in_quart: x => x ** 4,
  out_quart: x => 1 - (1 - x) ** 4,
  in_out_quart: x => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2),
  in_quint: x => x ** 5,
  out_quint: x => 1 - (1 - x) ** 5,
  in_out_quint: x => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  in_sine: x => 1 - Math.cos((x * Math.PI) / 2),
  out_sine: x => Math.sin((x * Math.PI) / 2),
  in_out_sine: x => -(Math.cos(Math.PI * x) - 1) / 2,
  in_expo: x => (x === 0 ? 0 : 2 ** (10 * x - 10)),
  out_expo: x => (x === 1 ? 1 : 1 - 2 ** (-10 * x)),
  in_out_expo: x =>
    x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2,
  in_circ: x => 1 - Math.sqrt(1 - x * x),
  out_circ: x => Math.sqrt(1 - (x - 1) ** 2),
  in_out_circ: x =>
    x < 0.5 ? (1 - Math.sqrt(1 - (2 * x) ** 2)) / 2 : (Math.sqrt(1 - (-2 * x + 2) ** 2) + 1) / 2,
  in_back: x => c3 * x ** 3 - c1 * x * x,
  out_back: x => 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2,
  in_out_back: x =>
    x < 0.5
      ? ((2 * x) ** 2 * ((c2 + 1) * 2 * x - c2)) / 2
      : ((2 * x - 2) ** 2 * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2,
  in_elastic: x => (x === 0 ? 0 : x === 1 ? 1 : -(2 ** (10 * x - 10)) * Math.sin((x * 10 - 10.75) * c4)),
  out_elastic: x => (x === 0 ? 0 : x === 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1),
  in_out_elastic: x =>
    x === 0
      ? 0
      : x === 1
        ? 1
        : x < 0.5
          ? -(2 ** (20 * x - 10) * Math.sin((20 * x - 11.125) * c5)) / 2
          : (2 ** (-20 * x + 10) * Math.sin((20 * x - 11.125) * c5)) / 2 + 1,
  in_bounce: x => 1 - outBounce(1 - x),
  out_bounce: outBounce,
  in_out_bounce: x => (x < 0.5 ? (1 - outBounce(1 - 2 * x)) / 2 : (1 + outBounce(2 * x - 1)) / 2),
};

test('ANIM-14: as 31 curvas com referência seguem as funções de easings.net', () => {
  const names = easingNames.filter(name => name !== 'spring');
  assert.equal(names.length, 31);
  for (const name of names) {
    assert.ok(reference[name], name);
    for (let i = 0; i <= 200; i++) {
      const t = i / 200,
        diff = Math.abs(ease(name, t) - reference[name](t));
      assert.ok(diff < 1e-9, `${name} em t=${t}: diferença ${diff}`);
    }
  }
});
