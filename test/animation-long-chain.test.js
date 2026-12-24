import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleAnimation } from '../src/animations.js';
import { Registry } from '../src/model.js';
import { maxTimelineKeyframes } from '../src/animation-data.js';
import { definitionPatches } from '../src/definition-patches.js';

// ANIM-31: a timeline aceita 512 keyframes, mas a prévia parava a cadeia em 100 etapas.
const chain = (count, duration = 0.05) => {
  const data = { namespace: 'p' };
  for (let i = 0; i < count; i++)
    data['seg' + i] = {
      anim_type: 'offset',
      easing: 'linear',
      duration,
      from: [i, 0],
      to: [i + 1, 0],
      ...(i < count - 1 ? { next: '@p.seg' + (i + 1) } : {}),
    };
  return data;
};

test('cadeia de 150 segmentos chega ao segmento certo, sem aviso', () => {
  const data = chain(150),
    warnings = new Set(),
    sample = sampleAnimation('@p.seg0', 6.025, new Registry([data]), data, {}, warnings);
  assert.deepEqual([...warnings], []);
  assert.ok(Math.abs(sample.value[0] - 120.5) < 1e-6, 'valor ' + sample.value);
});

test('cadeia do tamanho máximo da timeline também chega ao fim', () => {
  const data = chain(maxTimelineKeyframes - 1),
    warnings = new Set(),
    sample = sampleAnimation('@p.seg0', 1000, new Registry([data]), data, {}, warnings);
  assert.deepEqual([...warnings], []);
  assert.deepEqual(sample.value, [maxTimelineKeyframes - 1, 0]);
});

test('ciclo sem duração continua parando com aviso', () => {
  const data = { namespace: 'c', a: { anim_type: 'alpha', from: 0, to: 1, duration: 0, next: '@c.a' } },
    warnings = new Set();
  sampleAnimation('@c.a', 1, new Registry([data]), data, {}, warnings);
  assert.match([...warnings].join(' '), /Cadeia de animações excede \d+ etapas/);
});

test('só os segmentos alterados geram patch', () => {
  const data = chain(300),
    replaced = structuredClone(data);
  delete replaced.namespace;
  replaced.seg9.to = [10, 1];
  replaced.seg10.from = [10, 1];
  // Ordem de chaves diferente não é mudança.
  replaced.seg20 = Object.fromEntries(Object.entries(replaced.seg20).reverse());
  assert.deepEqual(
    definitionPatches(data, replaced).map(p => p.path[0]),
    ['seg9', 'seg10'],
  );
  assert.deepEqual(definitionPatches(data, { nova: { anim_type: 'alpha' } }), [
    { path: ['nova'], value: { anim_type: 'alpha' } },
  ]);
});
