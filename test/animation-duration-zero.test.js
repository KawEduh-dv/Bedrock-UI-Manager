import test from 'node:test';
import assert from 'node:assert/strict';
import { timelineFromReference } from '../src/timeline.js';
import { sampleAnimation } from '../src/animations.js';
import { Registry } from '../src/model.js';

test('duration 0 aplica o to na hora e a cadeia não atrasa (ANIM-12)', () => {
  // hud_screen.json: anim_item_name_text_alpha_in e o segmento seguinte.
  const data = {
      namespace: 'hud',
      anim_item_name_text_alpha_in: {
        anim_type: 'alpha',
        duration: 0,
        from: 0.0,
        to: 1.0,
        next: '@hud.fade',
      },
      fade: { anim_type: 'alpha', duration: 1, from: 1, to: 0 },
    },
    registry = new Registry([data]);
  assert.equal(sampleAnimation('@hud.anim_item_name_text_alpha_in', 0.01, registry, data).value, 0.99);
  assert.equal(sampleAnimation('@hud.anim_item_name_text_alpha_in', 0.5, registry, data).value, 0.5);
  const alone = { namespace: 'z', zero: { anim_type: 'alpha', duration: 0, from: 0, to: 1 } };
  assert.equal(sampleAnimation('@z.zero', 0.01, new Registry([alone]), alone).value, 1);
  assert.throws(() => timelineFromReference('@z.zero', new Registry([alone]), alone), /duração 0/i);
});
