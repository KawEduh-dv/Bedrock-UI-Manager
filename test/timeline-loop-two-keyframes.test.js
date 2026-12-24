import test from 'node:test';
import assert from 'node:assert/strict';
import { playbackPoints } from '../src/timeline-modes.js';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';
import { Registry } from '../src/model.js';

// ANIM-05: com 2 keyframes, igualar os extremos apagava o movimento.
const slide = [
  { id: 'a', time: 0, value: [80, 40], easing: 'linear' },
  { id: 'b', time: 1, value: [120, 40], easing: 'out_quad' },
];

test('Loop com 2 keyframes mantém os valores e acrescenta a volta na mesma duração', () => {
  for (const editedId of [undefined, 'a', 'b']) {
    const points = playbackPoints(slide, 'loop', { editedId });
    assert.deepEqual(
      points.map(p => [p.time, p.value]),
      [
        [0, [80, 40]],
        [0.5, [120, 40]],
        [1, [80, 40]],
      ],
      'editado: ' + editedId,
    );
    assert.equal(points[2].easing, 'in_quad');
    assert.equal(new Set(points.map(p => p.id)).size, 3);
    // Já sincronizado: aplicar de novo não muda nada.
    assert.deepEqual(playbackPoints(points, 'loop', { editedId }), points);
  }
});

test('Loop com 2 keyframes exporta next válido e reabre como loop', () => {
  const result = compileTimeline({
    namespace: 'n',
    name: 'slide',
    type: 'offset',
    points: slide,
    playback_mode: 'loop',
  });
  const definitions = Object.values(result.definitions);
  assert.equal(definitions.length, 2);
  assert.notDeepEqual(definitions[0].from, definitions[0].to);
  assert.equal(definitions[1].next, '@n.slide');
  const data = { namespace: 'n', ...result.definitions },
    model = timelineFromReference('@n.slide', new Registry([data]), data);
  assert.equal(model.playback_mode, 'loop');
  assert.deepEqual(
    model.points.map(p => p.value),
    [
      [80, 40],
      [120, 40],
      [80, 40],
    ],
  );
});
