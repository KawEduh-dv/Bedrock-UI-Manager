import test from 'node:test';
import assert from 'node:assert/strict';
import { animationAttachmentProperties, competingAnimations } from '../src/animation-binding.js';
import { Registry } from '../src/model.js';

// ANIM-08: segunda animação na mesma propriedade não desliga a primeira.
const data = {
    namespace: 'test',
    appear: { anim_type: 'alpha', from: 0, to: 1, duration: 1 },
    vanish: { anim_type: 'alpha', from: 1, to: 0, duration: 1 },
    vanish_click: { anim_type: 'alpha', from: 1, to: 0, duration: 1, play_event: 'button.click' },
    move: { anim_type: 'offset', from: [0, 0], to: [5, 0], duration: 1 },
    flip_a: { anim_type: 'flip_book', frame_count: 2, fps: 2 },
  },
  registry = new Registry();
registry.set([data]);

test('Aparecer e Desaparecer coexistem em anims', () => {
  const target = { raw: { alpha: 0.5, anims: ['@test.appear'] }, context: data };
  assert.deepEqual(animationAttachmentProperties(target, '@test.vanish', 'alpha', { registry }), {
    anims: ['@test.appear', '@test.vanish'],
  });
  // Referência direta na propriedade continua onde está e a nova entra em anims (D18).
  const direct = { raw: { alpha: '@test.appear' }, context: data };
  assert.deepEqual(animationAttachmentProperties(direct, '@test.vanish', 'alpha', { registry }), {
    anims: ['@test.vanish'],
  });
});

test('aviso só quando disputam a mesma propriedade no mesmo evento', () => {
  const target = { raw: { alpha: 0.5, anims: ['@test.appear', '@test.move'] }, context: data };
  assert.deepEqual(competingAnimations(target, '@test.vanish', 'alpha', registry, ''), ['@test.appear']);
  assert.deepEqual(competingAnimations(target, '@test.vanish_click', 'alpha', registry, 'button.click'), []);
  // uv tem uma só posição: a referência que já estava é trocada, e isso é informado.
  const uv = { raw: { uv: '@test.flip_a' }, context: data };
  assert.deepEqual(competingAnimations(uv, '@test.flip_b', 'flip_book', registry, ''), ['@test.flip_a']);
});
