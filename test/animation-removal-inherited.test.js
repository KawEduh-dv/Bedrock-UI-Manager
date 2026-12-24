import test from 'node:test';
import assert from 'node:assert/strict';
import { animationRemoval } from '../src/animation-removal.js';

// ANIM-45: a definição que outra herda (`filho@ns.nome`) continua em uso. Excluir a animação não pode
// apagá-la e deixar o filho sem base.
const removed = plan => plan.patches.filter(patch => patch.value === undefined).map(patch => patch.path.join('.'));

test('ANIM-45: definição herdada no mesmo arquivo bloqueia a exclusão', () => {
  for (const key of ['child@m.head', 'child@head']) {
    const data = {
      namespace: 'm',
      head: { anim_type: 'alpha', from: 0, to: 1, duration: 1 },
      [key]: { duration: 2 },
      panel: { type: 'panel', alpha: '@m.head' },
    };
    const plan = animationRemoval({ data, path: 'a.json' }, '@m.head', { documents: [data] });
    assert.equal(plan.canDelete, false, `${key}: canDelete continuou true`);
    assert.deepEqual(plan.inheritors, [key]);
  }
});

test('ANIM-45: herança em outro arquivo conta como uso externo', () => {
  const data = {
      namespace: 'm',
      head: { anim_type: 'alpha', from: 0, to: 1, duration: 1 },
      panel: { type: 'panel', alpha: '@m.head' },
    },
    other = { namespace: 'o', 'z@m.head': { duration: 3 } };
  const plan = animationRemoval({ data, path: 'a.json' }, '@m.head', { documents: [data, other] });
  assert.equal(plan.canDelete, false);
  assert.equal(plan.external.length, 1);
  assert.deepEqual(plan.external[0].inheritors, ['z@m.head']);
});

test('ANIM-45: segmento da própria cadeia que herda a cabeça sai junto e não bloqueia', () => {
  const data = {
    namespace: 'm',
    head: { anim_type: 'alpha', from: 0, to: 1, duration: 1, next: '@m.seg' },
    'seg@m.head': { from: 1, to: 0 },
    panel: { type: 'panel', alpha: '@m.head' },
  };
  const plan = animationRemoval({ data, path: 'a.json' }, '@m.head', { documents: [data] });
  assert.equal(plan.canDelete, true);
  assert.deepEqual(plan.inheritors, []);
  assert.deepEqual(removed(plan).sort(), ['head', 'panel.alpha', 'seg@m.head']);
});

test('ANIM-45: outra animação com o mesmo nome curto em outro namespace não bloqueia', () => {
  const data = {
      namespace: 'm',
      head: { anim_type: 'alpha', from: 0, to: 1, duration: 1 },
      panel: { type: 'panel', alpha: '@m.head' },
    },
    other = { namespace: 'o', head: { anim_type: 'alpha', from: 0, to: 1, duration: 1 }, 'z@head': {} };
  const plan = animationRemoval({ data, path: 'a.json' }, '@m.head', { documents: [data, other] });
  assert.equal(plan.canDelete, true);
});
