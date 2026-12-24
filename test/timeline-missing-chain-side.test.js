import assert from 'node:assert/strict';
import test from 'node:test';
import { Registry } from '../src/model.js';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';

// Revisão do ANIM-40: numa cadeia, o lado ausente fica na junção com outro trecho. O keyframe mostra
// o valor do vizinho (continuidade), e não o padrão do tipo, que criava um salto falso e fechava a
// timeline. Antes do ANIM-40, `to` ausente com o from seguinte igual a 0 abria (gravando to: 0).
const data = {
  namespace: 'm',
  sem_to: { anim_type: 'alpha', duration: 1, from: 0.2, next: '@m.depois' },
  depois: { anim_type: 'alpha', duration: 1, from: 0, to: 1 },
  ida: { anim_type: 'alpha', duration: 1, from: 1, to: 0.4, next: '@m.sem_from' },
  sem_from: { anim_type: 'alpha', duration: 1, to: 1 },
  so_ida: { anim_type: 'size', duration: 1, from: [10, 10], next: '@m.so_volta' },
  so_volta: { anim_type: 'size', duration: 1, to: [30, 30] },
};
const registry = new Registry();
registry.set([data]);
const open = name => timelineFromReference('@m.' + name, registry, data),
  compile = (model, name) =>
    compileTimeline({ ...model, namespace: 'm', name }, new Set(), model.chain.map(d => d.name.split('.').pop()))
      .definitions;

test('to ausente no meio da cadeia mostra o from do trecho seguinte e continua ausente', () => {
  const model = open('sem_to');
  assert.deepEqual(
    model.points.map(p => p.value),
    [0.2, 0, 1],
  );
  const written = compile(model, 'sem_to');
  assert.deepEqual(written.sem_to, { ...data.sem_to, easing: 'linear' });
  assert.deepEqual(written.depois, { ...data.depois, easing: 'linear' });
});

test('from ausente no meio da cadeia mostra o to do trecho anterior e continua ausente', () => {
  const model = open('ida');
  assert.deepEqual(
    model.points.map(p => p.value),
    [1, 0.4, 1],
  );
  const written = compile(model, 'ida');
  assert.equal(Object.hasOwn(written.sem_from, 'from'), false);
  assert.equal(written.ida.to, 0.4);
});

test('os dois lados ausentes na junção ficam ausentes; editar o keyframe grava os dois', () => {
  const model = open('so_ida');
  assert.equal(model.points.length, 3);
  let written = compile(model, 'so_ida');
  assert.equal(Object.hasOwn(written.so_ida, 'to'), false);
  assert.equal(Object.hasOwn(written.so_volta, 'from'), false);
  model.points[1].value = [20, 20];
  written = compile(model, 'so_ida');
  assert.deepEqual(written.so_ida.to, [20, 20]);
  assert.deepEqual(written.so_volta.from, [20, 20]);
});
