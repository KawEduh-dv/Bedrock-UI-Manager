import test from 'node:test';
import assert from 'node:assert/strict';
import { playbackPoints } from '../src/timeline-modes.js';
import { timelineSampler } from '../src/timeline.js';

// ANIM-43: na Reversa, a volta repete a ida de trás para a frente. Uma espera na ida tem de aparecer
// no trecho espelhado dela, não no trecho vizinho. wait:true no keyframe b marca o trecho que chega a b.
const forward = [
  { id: 'a', time: 0, value: 0 },
  { id: 'b', time: 0.4, value: 1, easing: 'linear' },
  { id: 'c', time: 0.7, value: 1, wait: true },
  { id: 'd', time: 1, value: 0.5, easing: 'linear' },
];

test('ANIM-43: a espera da ida fica no trecho espelhado da volta', () => {
  const points = playbackPoints(forward, 'mirror', { entering: true });
  assert.deepEqual(
    points.map(p => [p.time, p.value, !!p.wait]),
    [
      [0, 0, false],
      [0.2, 1, false],
      [0.35, 1, true],
      [0.5, 0.5, false],
      [0.65, 1, false],
      [0.8, 1, true],
      [1, 0, false],
    ],
  );
});

test('ANIM-43: a volta amostrada é a ida de trás para a frente', () => {
  const points = playbackPoints(forward, 'mirror', { entering: true }),
    sample = timelineSampler('alpha', points);
  for (const time of [0.1, 0.25, 0.3, 0.4, 0.45])
    assert.ok(
      Math.abs(sample(time) - sample(1 - time)) < 0.00001,
      `em ${time}s vale ${sample(time)}, mas em ${1 - time}s vale ${sample(1 - time)}`,
    );
});

test('ANIM-43: atraso inicial vira espera no fim da volta', () => {
  const points = playbackPoints(
    [
      { id: 'a', time: 0, value: 0 },
      { id: 'b', time: 0.5, value: 0, wait: true },
      { id: 'c', time: 1, value: 1, easing: 'linear' },
    ],
    'mirror',
    { entering: true },
  );
  assert.deepEqual(
    points.map(p => [p.time, !!p.wait]),
    [
      [0, false],
      [0.25, true],
      [0.5, false],
      [0.75, false],
      [1, true],
    ],
  );
});
