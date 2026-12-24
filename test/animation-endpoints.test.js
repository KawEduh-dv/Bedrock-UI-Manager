import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultEndpoints, formatEndpoint, parseEndpoint } from '../src/animation-endpoints.js';

test('ANIM-26: De e Para são lidos do texto digitado', () => {
  assert.equal(parseEndpoint('alpha', '0.25'), 0.25);
  assert.deepEqual(parseEndpoint('offset', '10, -5'), [10, -5]);
  assert.deepEqual(parseEndpoint('size', '50%; 20'), ['50%', 20]);
  assert.deepEqual(parseEndpoint('color', '1 0 0'), [1, 0, 0]);
  assert.throws(() => parseEndpoint('alpha', '2', 'Para'), /Para: alpha aceita valores entre 0 e 1/);
  assert.throws(() => parseEndpoint('offset', '10', 'De'), /De:/);
  assert.throws(() => parseEndpoint('alpha', '', 'De'), /De: informe um número/);
  assert.equal(formatEndpoint([10, '50%']), '10, 50%');
});

test('ANIM-26: opacidade sem preset começa em 0 e vai até o valor do controle', () => {
  assert.deepEqual(defaultEndpoints('alpha', 1), { from: 0, to: 1 });
  assert.deepEqual(defaultEndpoints('alpha', 0), { from: 0, to: 1 });
  assert.deepEqual(defaultEndpoints('offset', [10, 0], {}), { from: [10, 0], to: [10, 0] });
  assert.deepEqual(defaultEndpoints('clip', undefined, { from: 1, to: 0 }), { from: 1, to: 0 });
});

test('ANIM-19: size e offset com soma e espaços voltam do campo como estavam no controle', () => {
  // O diálogo preenche De e Para com formatEndpoint e lê de volta com parseEndpoint.
  for (const [type, value] of [
    ['size', ['100% - 10px', 12]],
    ['offset', ['10%', '5% + 2px']],
    ['size', ['100%c', '100% - 4px']],
  ])
    assert.deepEqual(parseEndpoint(type, formatEndpoint(value)), value);
  // Sem vírgula, o operador cercado de espaços continua dentro do mesmo componente.
  assert.deepEqual(parseEndpoint('size', '100% - 10px 12'), ['100% - 10px', 12]);
  assert.deepEqual(parseEndpoint('offset', '5% + 2px -3'), ['5% + 2px', -3]);
  // Número negativo separado por espaço segue sendo outro componente.
  assert.deepEqual(parseEndpoint('offset', '10 -5'), [10, -5]);
  assert.throws(() => parseEndpoint('size', '100% - , 12', 'De'), /De:/);
});
