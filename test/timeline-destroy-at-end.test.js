import assert from 'node:assert/strict';
import test from 'node:test';
import { Registry } from '../src/model.js';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';
import { playbackPoints } from '../src/timeline-modes.js';

const data = {
  namespace: 't',
  dest: { anim_type: 'alpha', from: 1, to: 0, duration: 1, destroy_at_end: 'caixa', end_event: 'fim' },
};
const registry = new Registry();
registry.set([data]);

test('ANIM-16: trocar o comportamento preserva destroy_at_end no fim da animação', () => {
  for (const mode of ['hold', 'mirror', 'loop']) {
    const model = timelineFromReference('@t.dest', registry, data),
      points = playbackPoints(model.points, mode, { entering: mode === 'mirror' }),
      compiled = compileTimeline({ ...model, namespace: 't', name: 'dest', points, playback_mode: mode }),
      segments = compiled.names.map(name => compiled.definitions[name]);
    assert.equal(segments.at(-1).destroy_at_end, 'caixa', mode);
    assert.equal(segments.at(-1).end_event, 'fim', mode);
    // Só o último segmento destrói: no meio, cortaria a animação.
    assert.deepEqual(
      segments.slice(0, -1).filter(segment => 'destroy_at_end' in segment),
      [],
      mode,
    );
  }
});
