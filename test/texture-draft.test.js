import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelDocument } from '../src/pixel-document.js';
import { appliedTextureProperties, draftAction } from '../src/texture-draft.js';

test('rascunho limpo segue o arquivo, sujo vira conflito', () => {
  assert.equal(draftAction({ baseline: 'a', disk: 'a' }), 'same');
  assert.equal(draftAction({ baseline: 'a', disk: 'b' }), 'reload');
  assert.equal(draftAction({ baseline: 'a', disk: 'b', dirty: true }), 'conflict');
  assert.equal(draftAction({ baseline: 'a', disk: 'a', dirty: true }), 'same');
});

test('gravar o mesmo conteúdo de novo não incomoda ninguém', () => {
  assert.equal(draftAction({ baseline: 'hash', disk: 'hash', dirty: true }), 'same');
});

test('arquivo apagado mantém o rascunho, mesmo limpo', () => {
  assert.equal(draftAction({ baseline: 'a', disk: null }), 'missing');
  assert.equal(draftAction({ baseline: 'a', disk: null, dirty: true }), 'missing');
});

test('traço em andamento adia a decisão', () => {
  assert.equal(draftAction({ baseline: 'a', disk: 'b', painting: true }), 'later');
  assert.equal(draftAction({ baseline: 'a', disk: 'b', dirty: true, painting: true }), 'later');
  assert.equal(draftAction({ baseline: 'a', disk: 'a', painting: true }), 'same');
});

test('sidecar novo recarrega o rascunho limpo e não vira conflito no sujo', () => {
  assert.equal(draftAction({ baseline: 'a', disk: 'a', stale: true }), 'reload');
  assert.equal(draftAction({ baseline: 'a', disk: 'a', stale: true, dirty: true }), 'same');
});

test('aplicar uma cópia sem mexer no nine-slice escreve só a textura', () => {
  assert.deepEqual(
    appliedTextureProperties({ texture: 't', nineChanged: false, metadata: { base_size: [8, 8] } }),
    {
      texture: 't',
    },
  );
});

test('aplicar uma cópia com nine-slice novo leva os dois valores', () => {
  assert.deepEqual(
    appliedTextureProperties({
      texture: 't',
      nineChanged: true,
      metadata: { nineslice_size: [1, 2, 3, 4], base_size: [8, 8] },
    }),
    { texture: 't', nineslice_size: [1, 2, 3, 4], base_size: [8, 8] },
  );
});

test('nine-slice removido no rascunho vira zero, sem inventar base_size', () => {
  assert.deepEqual(appliedTextureProperties({ texture: 't', nineChanged: true, metadata: {} }), {
    texture: 't',
    nineslice_size: 0,
  });
});

test('o documento de pixels sabe se o nine-slice mudou', () => {
  const plain = new PixelDocument(8, 8);
  assert.equal(plain.nineChanged, false);
  plain.setNine([1, 1, 1, 1]);
  assert.equal(plain.nineChanged, true);

  const sliced = new PixelDocument(8, 8, { metadata: { nineslice_size: 2 } });
  assert.equal(sliced.nineChanged, false);
  sliced.setNine([3, 2, 2, 2]);
  assert.equal(sliced.nineChanged, true);
  sliced.setNine(null);
  assert.equal(sliced.nineChanged, true);

  const scaled = new PixelDocument(16, 16, { metadata: { nineslice_size: 1, base_size: [8, 8] } });
  assert.equal(scaled.nineChanged, false, 'a mesma borda em outra escala não é mudança');
});
