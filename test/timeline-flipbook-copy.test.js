import test from 'node:test';
import assert from 'node:assert/strict';
import { timelineFromReference } from '../src/timeline.js';
import { Registry } from '../src/model.js';

// ANIM-37: a faixa de spritesheet edita uma cópia. Mudar o rascunho não pode mudar a definição do
// documento em memória, que só muda quando a configuração é gravada.
test('ANIM-37: flipbook da faixa é cópia da definição do documento', () => {
  const data = {
      namespace: 'm',
      anim: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 10, fps: 8, frame_step: 7 },
    },
    registry = new Registry();
  registry.set([data]);
  const model = timelineFromReference('@m.anim', registry, data);
  model.flipbook.frame_count = 11;
  model.flipbook.initial_uv[0] = 5;
  assert.equal(data.anim.frame_count, 10);
  assert.deepEqual(data.anim.initial_uv, [0, 0]);
});
