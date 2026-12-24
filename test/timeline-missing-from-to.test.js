import assert from 'node:assert/strict';
import test from 'node:test';
import { Registry } from '../src/model.js';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';

// ANIM-40: o significado nativo de from ou to ausente não foi verificado no jogo. Recompilar uma
// definição que não os tinha não pode inventar um valor; só o keyframe editado grava o novo valor.
const data = {
  namespace: 'm',
  sem_from: { anim_type: 'alpha', duration: 1, to: 1 },
  sem_to: { anim_type: 'alpha', duration: 1, from: 0.4 },
  tamanho_sem_from: { anim_type: 'size', duration: 0.5, to: [40, 20] },
};
const registry = new Registry();
registry.set([data]);
const compile = (model, name) =>
  compileTimeline({ ...model, namespace: 'm', name }, new Set(), model.chain.map(d => d.name.split('.').pop()))
    .definitions[name];

test('ANIM-40: recompilar sem mexer mantém from e to ausentes', () => {
  for (const [name, missing] of [
    ['sem_from', 'from'],
    ['sem_to', 'to'],
    ['tamanho_sem_from', 'from'],
  ]) {
    const model = timelineFromReference('@m.' + name, registry, data),
      written = compile(model, name);
    assert.equal(Object.hasOwn(written, missing), false, `${name}: gravou ${missing}=${JSON.stringify(written[missing])}`);
    for (const key of Object.keys(data[name])) assert.deepEqual(written[key], data[name][key], `${name}.${key}`);
  }
});

test('ANIM-40: só o keyframe editado grava o valor novo', () => {
  const model = timelineFromReference('@m.sem_from', registry, data);
  model.points[1].value = 0.8;
  const written = compile(model, 'sem_from');
  assert.equal(Object.hasOwn(written, 'from'), false);
  assert.equal(written.to, 0.8);
  model.points[0].value = 0.25;
  assert.equal(compile(model, 'sem_from').from, 0.25);
});

test('ANIM-40: keyframe de size sem from abre com dois componentes, e não com 0', () => {
  const model = timelineFromReference('@m.tamanho_sem_from', registry, data);
  assert.equal(Array.isArray(model.points[0].value), true);
  assert.equal(model.points[0].value.length, 2);
});
