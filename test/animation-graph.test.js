import assert from 'node:assert/strict';
import test from 'node:test';
import { segmentGraph } from '../src/animation-graph.js';
import { timelineSampler } from '../src/timeline.js';

test('velocity is signed, uses seconds and follows the curve used by the editor', () => {
  const fade = timelineSampler('alpha', [
    { time: 0, value: 1, easing: 'linear' },
    { time: 0.5, value: 0, easing: 'in_quad' },
  ]);
  const { values, velocity } = segmentGraph(fade, 0, 0.5);
  assert.equal(values[0], 1);
  assert.equal(values[60], 0.75);
  assert.equal(values.at(-1), 0);
  assert.ok(Math.abs(velocity[60] - -2) < 1e-9);
  assert.ok(Math.abs(velocity[0]) < 0.02);
  assert.ok(velocity.at(-1) < -3.9);
});

test('dimension tracks keep their component units and reject incompatible samples', () => {
  const graph = segmentGraph(time => [time * 10, `${25 + 50 * time}%`], 0, 1, 1, 5);
  assert.deepEqual(graph, { values: [25, 37.5, 50, 62.5, 75], velocity: [50, 50, 50, 50, 50], unit: '%' });
  assert.equal(segmentGraph(time => (time === 1 ? '50%' : 10), 0, 1), undefined);
  assert.equal(segmentGraph(() => 'default', 0, 1), undefined);
  assert.equal(segmentGraph(() => 2, 1, 1), undefined);
});
