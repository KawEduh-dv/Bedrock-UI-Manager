import test from 'node:test';
import assert from 'node:assert/strict';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';
import { sampleAnimation } from '../src/animations.js';
import { spriteFrames } from '../src/sprite-resource.js';
import { Registry } from '../src/model.js';

// Definições copiadas dos samples oficiais (resource_pack/ui), com os campos de animação como estão lá.
const official = {
  namespace: 'oficial',
  // smithing_table_2_screen.json: "frame_step": 0, // Unused
  smithing: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 4, frame_step: 0, fps: 1.0 },
  // confirm_delete_account_screen.json: sem frame_step
  sem_passo: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 2, fps: 1 },
  // start_screen.json: inbox_bell, frame_step 8 com quadros de 16 px (imagem de 448 px, 28 quadros)
  bell: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 28, frame_step: 8, fps: 10, looping: false },
  // csb_sections/csb_banner.json: tira vertical
  banner: {
    anim_type: 'flip_book',
    initial_uv: [0, 0],
    frame_count: 30,
    frame_step: 1,
    fps: 10,
    orientation: 'vertical',
  },
  // auto_save_info_screen.json
  auto_save: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 9, frame_step: 18, fps: 10 },
};

test('ida e volta de flip_book oficial não muda frame_step nem acrescenta campos (ANIM-09, BIB-06)', () => {
  const registry = new Registry([official]);
  for (const name of ['smithing', 'sem_passo', 'bell', 'banner', 'auto_save']) {
    const model = timelineFromReference('@oficial.' + name, registry, official);
    const result = compileTimeline({ namespace: 'oficial', name, ...model });
    assert.deepEqual(result.definitions[name], official[name], name);
  }
});

test('flip_book novo ou de vetor antigo sai com frame_step numérico e reabre igual (ANIM-09, BIB-06)', () => {
  const horizontal = compileTimeline({
    namespace: 'n',
    name: 'tira',
    type: 'flip_book',
    flipbook: { initial_uv: [0, 0], frame_count: 4, fps: 8, frame_step: [16, 0] },
  }).definitions.tira;
  assert.equal(horizontal.frame_step, 16);
  assert.equal(horizontal.orientation, undefined);
  const vertical = compileTimeline({
    namespace: 'n',
    name: 'coluna',
    type: 'flip_book',
    flipbook: { initial_uv: [0, 0], frame_count: 4, fps: 8, frame_step: [0, 12] },
  }).definitions.coluna;
  assert.equal(vertical.frame_step, 12);
  assert.equal(vertical.orientation, 'vertical');
  const data = { namespace: 'n', tira: horizontal },
    reopened = timelineFromReference('@n.tira', new Registry([data]), data);
  assert.deepEqual(compileTimeline({ namespace: 'n', name: 'tira', ...reopened }).definitions.tira, horizontal);
});

test('prévia de flip_book avança pelo uv_size no eixo de orientation e respeita looping (ANIM-10)', () => {
  const registry = new Registry([official]),
    sample = (name, time, uvSize) =>
      sampleAnimation('@oficial.' + name, time, registry, official, {}, new Set(), { uvSize });
  // O sino anda um quadro inteiro de 16 px, e não os 8 de frame_step.
  assert.deepEqual(sample('bell', 0.15, [16, 16]).value, [16, 0]);
  // frame_step 0 e ausente trocam de quadro.
  assert.deepEqual(sample('smithing', 1.5, [16, 16]).value, [16, 0]);
  assert.deepEqual(sample('sem_passo', 1.5, [20, 10]).value, [20, 0]);
  // Vertical avança no eixo Y.
  assert.deepEqual(sample('banner', 0.25, [396, 32]).value, [0, 64]);
  // looping:false para no último quadro, inativo.
  const end = sample('bell', 10, [16, 16]);
  assert.deepEqual(end.value, [27 * 16, 0]);
  assert.equal(end.active, false);
  // Inspector usa a mesma regra e aceita flip_book sem frame_step.
  const frames = spriteFrames({ width: 448, height: 16, uvSize: [16, 16], definition: official.bell }).frames;
  assert.equal(frames.length, 28);
  assert.equal(frames[1].x, 16);
  assert.equal(
    spriteFrames({ width: 40, height: 10, uvSize: [20, 10], definition: official.sem_passo }).frames[1].x,
    20,
  );
});

test('flip_book que repete continua ativo depois do primeiro ciclo (ANIM-11)', () => {
  const registry = new Registry([official]);
  const values = [0.5, 1.45, 2.85].map(time =>
    sampleAnimation('@oficial.auto_save', time, registry, official, {}, new Set(), { uvSize: [18, 30] }),
  );
  for (const value of values) assert.equal(value.active, true);
  assert.deepEqual(
    values.map(value => value.value[0]),
    [5 * 18, 5 * 18, 1 * 18],
  );
});
