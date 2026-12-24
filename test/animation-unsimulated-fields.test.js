import assert from 'node:assert/strict';
import test from 'node:test';
import { unsimulatedAnimationFields } from '../src/animation-diagnostics.js';

test('ANIM-28: campos que a prévia não simula são listados para o aviso', () => {
  assert.deepEqual(
    unsimulatedAnimationFields([
      { destroy_at_end: 'item' },
      undefined,
      { activated: '#active', start_event: 'x' },
      { scale_from_starting_alpha: true },
    ]),
    ['start_event', 'activated', 'destroy_at_end', 'scale_from_starting_alpha'],
  );
  assert.deepEqual(unsimulatedAnimationFields([{ anim_type: 'alpha', play_event: 'e' }]), []);
});
