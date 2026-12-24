import test from 'node:test';
import assert from 'node:assert/strict';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';
import { chainSegmentNames, definitionKey, unreferencedDefinitions } from '../src/animation-chain.js';
import { animationRemoval } from '../src/animation-removal.js';
import { Registry, Document } from '../src/model.js';

// ANIM-07: gravar cadeia ou definição herdada não duplica nem abandona chaves.
const chainData = () => ({
  namespace: 'm',
  main: { type: 'panel', controls: [{ box: { type: 'image', size: [10, 10], offset: '@m.seg_a' } }] },
  seg_a: { anim_type: 'offset', duration: 1, from: [0, 0], to: [10, 0], next: '@m.seg_b' },
  seg_b: { anim_type: 'offset', duration: 1, from: [10, 0], to: [10, 10], next: '@m.seg_c' },
  seg_c: { anim_type: 'offset', duration: 1, from: [10, 10], to: [0, 0] },
});

function compileTrack(data, head) {
  const registry = new Registry([data]),
    model = timelineFromReference('@m.' + head, registry, data),
    track = { name: head, model };
  return { track, model, segments: chainSegmentNames(track, data) };
}

test('cadeia editada grava nas chaves que já existiam', () => {
  const data = chainData(),
    { model, segments } = compileTrack(data, 'seg_a');
  model.points[2].value = [20, 20];
  const result = compileTimeline({ namespace: 'm', name: 'seg_a', ...model }, new Set(), segments);
  assert.deepEqual(Object.keys(result.definitions), ['seg_a', 'seg_b', 'seg_c']);
  assert.equal(result.definitions.seg_a.next, '@m.seg_b');
  assert.equal(result.definitions.seg_b.next, '@m.seg_c');
  assert.deepEqual(result.definitions.seg_b.to, [20, 20]);
});

test('keyframe inserido e apagado volta ao conjunto inicial de chaves', () => {
  const data = chainData(),
    { model, segments } = compileTrack(data, 'seg_a');
  const extra = compileTimeline(
    {
      namespace: 'm',
      name: 'seg_a',
      ...model,
      points: [...model.points, { time: 4, value: [5, 5], easing: 'linear' }],
    },
    new Set(),
    segments,
  );
  assert.deepEqual(Object.keys(extra.definitions), ['seg_a', 'seg_b', 'seg_c', 'seg_a_segment_4']);
  const fewer = compileTimeline(
    { namespace: 'm', name: 'seg_a', ...model, points: model.points.slice(0, 3) },
    new Set(),
    extra.names,
  );
  assert.deepEqual(fewer.names, ['seg_a', 'seg_b']);
  // seg_c deixou de ser usado: só ele sai, porque o seg_b novo não aponta mais para ele.
  const replaced = Object.fromEntries(Object.entries(fewer.definitions)),
    gone = unreferencedDefinitions({
      data: { ...data, seg_a_segment_4: extra.definitions.seg_a_segment_4 },
      candidates: extra.names.filter(name => !fewer.names.includes(name)),
      replaced,
    });
  assert.deepEqual(gone.sort(), ['seg_a_segment_4', 'seg_c']);
  // Segmento ainda usado por outro controle fica.
  const shared = chainData();
  shared.main.controls.push({ other: { type: 'image', size: [5, 5], offset: '@m.seg_c' } });
  assert.deepEqual(unreferencedDefinitions({ data: shared, candidates: ['seg_c'], replaced }), []);
});

test('definição herdada grava na chave nome@base, sem chave nova ao lado', () => {
  const data = {
    namespace: 'm',
    base_anim: { anim_type: 'alpha', duration: 1, from: 0, to: 1 },
    'child@m.base_anim': { duration: 2 },
  };
  const { model, segments } = compileTrack(data, 'child');
  const result = compileTimeline({ namespace: 'm', name: 'child', ...model }, new Set(), segments);
  assert.deepEqual(Object.keys(result.definitions), ['child']);
  assert.equal(definitionKey(data, 'child'), 'child@m.base_anim');
  assert.equal(definitionKey(data, 'base_anim'), 'base_anim');
});

test('faixa renomeada não reaproveita os segmentos da definição antiga', () => {
  const data = chainData(),
    registry = new Registry([data]),
    model = timelineFromReference('@m.seg_a', registry, data);
  assert.deepEqual(chainSegmentNames({ name: 'novo', model }, data), []);
});

test('excluir a cabeça da cadeia também apaga os segmentos sem outro uso', () => {
  const document = new Document({ text: JSON.stringify(chainData()) }),
    registry = new Registry();
  registry.set([document.data]);
  const plan = animationRemoval(document, '@m.seg_a', registry);
  document.editMany(plan.patches);
  assert.deepEqual(Object.keys(document.data).sort(), ['main', 'namespace']);
  // Segmento usado em outro lugar continua.
  const data = chainData();
  data.main.controls.push({ other: { type: 'image', size: [5, 5], offset: '@m.seg_c' } });
  const kept = new Document({ text: JSON.stringify(data) }),
    other = new Registry();
  other.set([kept.data]);
  kept.editMany(animationRemoval(kept, '@m.seg_a', other).patches);
  assert.deepEqual(Object.keys(kept.data).sort(), ['main', 'namespace', 'seg_c']);
});

// REV3: gravar outra faixa troca owner.data (o texto é relido) e a faixa herdada fica com a cadeia do
// objeto antigo. Sem reler a cadeia, `child@m.base_anim` ganhava uma chave `child` ao lado.
test('cadeia de um objeto antigo do mesmo arquivo é relida antes de escolher as chaves', () => {
  const make = () => ({
      namespace: 'm',
      main: { type: 'panel', controls: [{ kid: { type: 'image', size: [10, 10], anims: ['@m.child'] } }] },
      base_anim: { anim_type: 'alpha', duration: 1, from: 0, to: 1 },
      'child@m.base_anim': { duration: 2 },
    }),
    old = make(),
    current = make(),
    track = { name: 'child', reference: '@m.child', model: timelineFromReference('@m.child', new Registry([old]), old) };
  assert.deepEqual(chainSegmentNames(track, current), [], 'sem reler, a cadeia antiga não vale');
  const reread = () => timelineFromReference('@m.child', new Registry([current]), current).chain;
  assert.deepEqual(chainSegmentNames(track, current, reread), ['child']);
  assert.equal(definitionKey(current, 'child'), 'child@m.base_anim');
  // Definição que mora em outro arquivo continua fora, mesmo relida.
  const other = make(),
    here = { namespace: 'm', main: { type: 'panel', controls: [{ kid: { type: 'image', anims: ['@m.child'] } }] } },
    registry = new Registry([other, here]),
    external = { name: 'child', reference: '@m.child', model: timelineFromReference('@m.child', registry, make()) };
  assert.deepEqual(
    chainSegmentNames(external, here, () => timelineFromReference('@m.child', registry, here).chain),
    [],
  );
});
