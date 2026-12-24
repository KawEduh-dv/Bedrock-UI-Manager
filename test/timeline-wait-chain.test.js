import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { Registry, parseUI } from '../src/model.js';
import { compileTimeline, timelineFromReference, sampleTimeline, timelineSampler } from '../src/timeline.js';
import { leadingDelay, setLeadingDelay, toggleWait } from '../src/animation-delay.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();
const samplesRoot = vanillaRoot ? path.join(vanillaRoot, 'ui') : '';
const skip = fs.existsSync(path.join(samplesRoot, 'play_screen.json'))
  ? false
  : 'bloqueado pelo ambiente: defina STUDIO_SAMPLES com a pasta bedrock-samples';

const data = {
  namespace: 'm',
  atraso: { anim_type: 'wait', duration: 0.5, play_event: 'abrir', next: '@m.surge' },
  surge: { anim_type: 'alpha', easing: 'out_quad', from: 0, to: 1, duration: 1, next: '@m.pausa' },
  pausa: { anim_type: 'wait', duration: 2, next: '@m.some' },
  some: { anim_type: 'alpha', easing: 'linear', from: 1, to: 0, duration: 0.5 },
  so_espera: { anim_type: 'wait', duration: 5, destroy_at_end: 'x' },
};
const registry = new Registry();
registry.set([data]);
const names = model => model.chain.map(d => d.name.split('@')[0]);
const compile = (model, name) =>
  compileTimeline({ ...model, namespace: 'm', name }, new Set(), names(model)).definitions;

test('ANIM-27: cadeia com wait no início e no meio abre como uma faixa de alpha', () => {
  const model = timelineFromReference('@m.atraso', registry, data);
  assert.equal(model.type, 'alpha');
  assert.deepEqual(
    model.points.map(p => [p.time, p.value, !!p.wait]),
    [
      [0, 0, false],
      [0.5, 0, true],
      [1.5, 1, false],
      [3.5, 1, true],
      [4, 0, false],
    ],
  );
  assert.equal(model.play_event, 'abrir');
  // Durante o atraso inicial a propriedade fica com o valor do controle; durante a espera do meio, parada.
  assert.equal(timelineSampler('alpha', model.points)(0.25), null);
  assert.equal(sampleTimeline('alpha', model.points, 0.25), 0);
  assert.equal(sampleTimeline('alpha', model.points, 2.5), 1);
  assert.ok(Math.abs(sampleTimeline('alpha', model.points, 3.75) - 0.5) < 1e-9);
});

test('ANIM-27: gravar a cadeia sem mudança devolve as mesmas definições', () => {
  const model = timelineFromReference('@m.atraso', registry, data);
  const out = compile(model, 'atraso');
  for (const key of ['atraso', 'surge', 'pausa', 'some']) assert.deepEqual(out[key], data[key], key);
});

test('ANIM-27: editar o alpha mantém os waits da cadeia', () => {
  const model = timelineFromReference('@m.atraso', registry, data);
  model.points[2].value = 0.8;
  model.points[3].value = 0.8;
  const out = compile(model, 'atraso');
  assert.deepEqual(out.atraso, data.atraso);
  assert.deepEqual(out.pausa, data.pausa);
  assert.equal(out.surge.to, 0.8);
  assert.equal(out.some.from, 0.8);
});

test('ANIM-27: wait sozinho continua faixa de espera', () => {
  const model = timelineFromReference('@m.so_espera', registry, data);
  assert.equal(model.type, 'wait');
  assert.deepEqual(compile(model, 'so_espera').so_espera, data.so_espera);
});

test('ANIM-27: atraso inicial é criado, alterado e removido sem mexer no resto', () => {
  const points = [
    { id: 'a', time: 0, value: 0, easing: 'linear' },
    { id: 'b', time: 1, value: 1, easing: 'out_quad' },
  ];
  assert.equal(leadingDelay(points), 0);
  const delayed = setLeadingDelay(points, 0.5);
  assert.equal(leadingDelay(delayed), 0.5);
  assert.deepEqual(
    delayed.map(p => [p.time, p.value, !!p.wait]),
    [
      [0, 0, false],
      [0.5, 0, true],
      [1.5, 1, false],
    ],
  );
  const defs = compileTimeline({ type: 'alpha', points: delayed, namespace: 'm', name: 'fade', play_event: 'e' })
    .definitions;
  assert.deepEqual(defs.fade, { anim_type: 'wait', duration: 0.5, play_event: 'e', next: '@m.fade_segment_2' });
  assert.deepEqual(defs.fade_segment_2, { anim_type: 'alpha', duration: 1, from: 0, to: 1, easing: 'out_quad' });
  const longer = setLeadingDelay(delayed, 2);
  assert.deepEqual(
    longer.map(p => p.time),
    [0, 2, 3],
  );
  assert.deepEqual(
    setLeadingDelay(longer, 0).map(p => [p.time, p.value, !!p.wait]),
    [
      [0, 0, false],
      [1, 1, false],
    ],
  );
  assert.throws(() => setLeadingDelay(points, -1), /atraso/i);
});

test('ANIM-27: transformar um trecho em espera e voltar', () => {
  const points = [
    { id: 'a', time: 0, value: 0 },
    { id: 'b', time: 1, value: 1 },
    { id: 'c', time: 2, value: 1 },
  ];
  const waited = toggleWait(points, 'c');
  assert.equal(waited.find(p => p.id === 'c').wait, true);
  assert.equal(compileTimeline({ type: 'alpha', points: waited, namespace: 'm', name: 'f' }).definitions.f_segment_2.anim_type, 'wait');
  assert.equal(toggleWait(waited, 'c').find(p => p.id === 'c').wait, undefined);
  assert.throws(() => toggleWait(points, 'a'), /primeiro/i);
});

test('ANIM-27: cadeia oficial do play_screen com wait abre e grava sem mudar', { skip }, () => {
  const official = parseUI(fs.readFileSync(path.join(samplesRoot, 'play_screen.json'), 'utf8')).data,
    reg = new Registry();
  reg.set([official]);
  const model = timelineFromReference('@play.anim_icon_A_bounce_in', reg, official);
  assert.equal(model.type, 'offset');
  assert.ok(model.points.some(p => p.wait), 'a cadeia tem trechos de espera');
  const out = compileTimeline(
    { ...model, namespace: 'play', name: 'anim_icon_A_bounce_in' },
    new Set(),
    names(model),
  ).definitions;
  for (const name of names(model)) assert.deepEqual(out[name], official[name], name);
});
