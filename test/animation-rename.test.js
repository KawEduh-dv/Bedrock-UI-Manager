import assert from 'node:assert/strict';
import test from 'node:test';
import { parseUI } from '../src/model.js';
import { renameDefinitionText } from '../src/animation-rename.js';

const text = `{
  "namespace": "m",
  // comentário preservado
  "fade": { "anim_type": "alpha", "from": 0, "to": 1, "duration": 1, "next": "@m.fade" },
  "fade_filho@m.fade": { "duration": 2 },
  "b": { "type": "image", "alpha": "@m.fade", "anims": ["@fade", "@m.outro"] },
  "texto": { "type": "label", "text": "m.fade" }
}`;
const data = parseUI(text).data;

test('ANIM-24: renomear troca a chave e as referências do arquivo, sem deixar a antiga', () => {
  const result = renameDefinitionText(text, data, 'fade', 'surgir');
  const out = parseUI(result.text).data;
  assert.equal(result.preserved, false);
  assert.ok(!('fade' in out));
  assert.equal(out.surgir.next, '@m.surgir');
  assert.deepEqual(out['fade_filho@m.surgir'], { duration: 2 });
  assert.equal(out.b.alpha, '@m.surgir');
  assert.deepEqual(out.b.anims, ['@surgir', '@m.outro']);
  assert.equal(out.texto.text, 'm.fade');
  assert.match(result.text, /comentário preservado/);
  assert.equal(result.references, 4);
});

test('ANIM-24: com uso em outro arquivo, a antiga fica e a nova entra como cópia', () => {
  const other = { namespace: 'n', x: { type: 'panel', anims: ['@m.fade'] } };
  const result = renameDefinitionText(text, data, 'fade', 'surgir', { documents: [data, other] });
  const out = parseUI(result.text).data;
  assert.equal(result.preserved, true);
  assert.deepEqual(out.fade, data.fade);
  assert.equal(out.surgir.next, '@m.surgir');
  assert.equal(out.b.alpha, '@m.surgir');
});

test('ANIM-24: nome inválido ou repetido é recusado', () => {
  assert.throws(() => renameDefinitionText(text, data, 'fade', '1x'), /letras/);
  assert.throws(() => renameDefinitionText(text, data, 'fade', 'b'), /Já existe/);
});
