import assert from 'node:assert/strict';
import test from 'node:test';
import { keyframeBase, validatePoints } from '../src/animation-data.js';

test('ANIM-19: size com default, fill ou %sm parte do tamanho medido nos componentes que não interpolam', () => {
  assert.deepEqual(keyframeBase('size', ['default', 10], [64, 10]), [64, 10]);
  assert.deepEqual(keyframeBase('size', ['fill', 12], [200, 12]), [200, 12]);
  assert.deepEqual(keyframeBase('size', ['50%sm', 12], [30, 12]), [30, 12]);
  assert.deepEqual(keyframeBase('size', ['50%', '100%c'], [80, 12]), ['50%', '100%c']);
  assert.deepEqual(keyframeBase('size', [40, 20], [40, 20]), [40, 20]);
  for (const value of [keyframeBase('size', ['default', 10], [64, 10]), keyframeBase('size', ['fill', 'fill'], [9, 9])])
    assert.doesNotThrow(() => validatePoints('size', [{ time: 0, value }, { time: 1, value }]));
});

test('ANIM-19: color com variável não resolvida cai nos valores padrão do tipo', () => {
  assert.equal(keyframeBase('color', '$cor'), undefined);
  assert.deepEqual(keyframeBase('color', [1, 0, 0]), [1, 0, 0]);
});
