import assert from 'node:assert/strict';
import test from 'node:test';
import { interpolate } from '../src/animation-interpolation.js';
import { evaluateDimension, parseDimension } from '../src/dimension.js';

// ANIM-39: a interpolação de medidas precisa manter a unidade inteira de cada termo.
const measure = (value, bases) => evaluateDimension(parseDimension(value), bases);
const bases = { parent: 200, c: 40, cm: 30, s: 90, sm: 60, x: 50, y: 20 };

test('interpolate mantém o m de %cm e %sm (ANIM-39)', () => {
  for (const unit of ['%sm', '%cm']) {
    const middle = interpolate(`50${unit}`, `100${unit}`, 0.5);
    assert.notEqual(parseDimension(middle), null, `${unit}: ${middle} não é uma medida válida`);
    assert.deepEqual(
      parseDimension(middle).terms.filter(part => part.value),
      [{ value: 75, unit }],
      `${unit}: ${middle}`,
    );
  }
});

test('interpolate de medidas com termos diferentes é a média dos tamanhos calculados', () => {
  const cases = [
    ['50%sm', '100%sm + 10px'],
    ['10px', '50%cm'],
    ['50%', '50%x'],
    ['100% - 4px', '50%c + 2px'],
    ['20', '100%s'],
  ];
  for (const [from, to] of cases) {
    for (const t of [0.25, 0.5]) {
      const value = interpolate(from, to, t),
        expected = measure(from, bases) + (measure(to, bases) - measure(from, bases)) * t;
      assert.ok(Math.abs(measure(value, bases) - expected) < 1e-9, `${from} → ${to} em ${t}: ${value}`);
    }
  }
});

test('interpolate continua devolvendo número entre pixels e mantém o resto sem interpolar', () => {
  assert.equal(interpolate(10, 20, 0.5), 15);
  assert.equal(interpolate('10px', '20px', 0.5), 15);
  assert.equal(interpolate('default', '50%', 0.5), 'default');
  assert.equal(interpolate('default', '50%', 1), '50%');
  assert.equal(interpolate('fill', '$tamanho', 0.4), 'fill');
});
