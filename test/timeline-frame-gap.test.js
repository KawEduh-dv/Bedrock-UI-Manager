import test from 'node:test';
import assert from 'node:assert/strict';
import { moveKeyframes } from '../src/timeline-edit.js';

// ANIM-34: arrastar além do vizinho gravava 1,999999 s e um segmento de 0,000001 s.
const points = () => [
  { id: 'a', time: 0, value: 0, easing: 'linear' },
  { id: 'b', time: 1, value: 0.5, easing: 'linear' },
  { id: 'c', time: 2, value: 1, easing: 'linear' },
];

test('o keyframe para a 1 frame do vizinho seguinte e do anterior', () => {
  const after = moveKeyframes('alpha', points(), new Set(['b']), 5, { fps: 60, snap: false });
  assert.ok(Math.abs(after[1].time - (2 - 1 / 60)) < 1e-6, 'tempo ' + after[1].time);
  const before = moveKeyframes('alpha', points(), new Set(['b']), -5, { fps: 30, snap: false });
  assert.ok(Math.abs(before[1].time - 1 / 30) < 1e-6, 'tempo ' + before[1].time);
});

test('com snap, o limite cai num frame', () => {
  const after = moveKeyframes('alpha', points(), new Set(['b']), 5, { fps: 60 });
  assert.equal(Math.round(after[1].time * 60), 119);
});

test('keyframe já mais perto que 1 frame pode se afastar, mas não se aproximar', () => {
  const close = [
    { id: 'a', time: 0, value: 0 },
    { id: 'b', time: 0.005, value: 0.5 },
    { id: 'c', time: 2, value: 1 },
  ];
  assert.equal(moveKeyframes('alpha', close, new Set(['b']), -1, { fps: 60, snap: false })[1].time, 0.005);
  assert.equal(moveKeyframes('alpha', close, new Set(['b']), 0.5, { fps: 60, snap: false })[1].time, 0.505);
});
