import assert from 'node:assert/strict';
import test from 'node:test';
import { copiedAnimation, pastedAnimationTrack } from '../src/animation-clipboard.js';

test('ANIM-17: copiar leva só os dados da animação, sem sampler, spriteView nem chain', () => {
  const data = { namespace: 'x' },
    track = {
      id: 'a|@x.fade',
      name: 'fade',
      sampler: t => t,
      spriteView: { canvas: { getContext() {} }, draw: () => {} },
      target: { key: 'a' },
      source: { data },
      generatedNames: new Set(['fade']),
      model: {
        type: 'alpha',
        points: [
          { id: 'p0', time: 0, value: 0, easing: 'linear' },
          { id: 'p1', time: 1, value: 1, easing: 'out_quad', native: { destroy_at_end: 'caixa' } },
        ],
        playback_mode: 'hold',
        play_event: 'evento.x',
        chain: [{ name: 'fade', data }],
      },
    };
  assert.throws(() => structuredClone({ ...track, target: undefined, source: undefined }));
  const copied = copiedAnimation(track);
  assert.deepEqual(Object.keys(copied).sort(), ['model', 'name']);
  assert.equal(copied.model.chain, undefined);
  assert.equal(copied.model.points[1].native.destroy_at_end, 'caixa');
  assert.doesNotThrow(() => structuredClone(copied));
  const first = pastedAnimationTrack(copied, { id: 'b|paste:fade_copy', name: 'fade_copy', target: { key: 'b' } }),
    second = pastedAnimationTrack(copied, { id: 'c|paste:fade_copy', name: 'fade_copy', target: { key: 'c' } });
  assert.equal(first.reference, null);
  assert.equal(first.model.play_event, 'evento.x');
  first.model.points[0].value = 0.5;
  assert.equal(second.model.points[0].value, 0);
  assert.equal(track.model.points[0].value, 0);
});
