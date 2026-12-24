import assert from 'node:assert/strict';
import test from 'node:test';
import { initialFrameSize, spriteDraft } from '../src/sprite-inspector.js';

// ANIM-36: sem uv_size nem metadados, uma tira de quadros quadrados começa com o quadro da própria tira.
const strip = { value: { type: 'image', texture: 'textures/test/strip' } };

test('ANIM-36: tira horizontal 70x7 começa com quadro 7x7 e 10 quadros', () => {
  const image = { naturalWidth: 70, naturalHeight: 7 };
  assert.deepEqual(initialFrameSize(strip, {}, image), [7, 7]);
  const draft = spriteDraft('flip_book', strip, {}, image);
  assert.deepEqual(draft.frameSize, [7, 7]);
  assert.equal(draft.flipbook.frame_count, 10);
  assert.equal(draft.flipbook.frame_step, 7);
  assert.equal(draft.flipbook.orientation, undefined);
});

test('ANIM-36: tira vertical 16x64 começa com quadro 16x16, 4 quadros e orientation vertical', () => {
  const draft = spriteDraft('flip_book', strip, {}, { naturalWidth: 16, naturalHeight: 64 });
  assert.deepEqual(draft.frameSize, [16, 16]);
  assert.equal(draft.flipbook.frame_count, 4);
  assert.equal(draft.flipbook.frame_step, 16);
  assert.equal(draft.flipbook.orientation, 'vertical');
});

test('ANIM-36: uv_size escrito e metadados continuam valendo antes da imagem', () => {
  const image = { naturalWidth: 70, naturalHeight: 7 };
  assert.deepEqual(initialFrameSize({ value: { uv_size: [5, 7] } }, {}, image), [5, 7]);
  assert.deepEqual(
    initialFrameSize(strip, { frames: [{ frame: { x: 0, y: 0, w: 10, h: 7 } }] }, image),
    [10, 7],
  );
});

test('ANIM-36: imagem que não é tira, ou ainda não carregada, mantém o quadro de 16x16', () => {
  for (const image of [undefined, { naturalWidth: 64, naturalHeight: 48 }, { naturalWidth: 32, naturalHeight: 32 }])
    assert.deepEqual(initialFrameSize(strip, {}, image), [16, 16], JSON.stringify(image));
  assert.equal(spriteDraft('flip_book', strip, {}).flipbook.frame_count, 4);
});
