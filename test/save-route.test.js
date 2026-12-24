import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { sameFile, saveRoute } = createRequire(import.meta.url)('../io.cjs');
const isProtected = file => file.startsWith('referencia/'),
  guarded = 'referencia/ui/ref.json',
  editable = 'pack/ui/tela.json';

test('arquivo editável grava no lugar e o resto pergunta onde gravar', () => {
  assert.equal(saveRoute({ file: editable, expected: 'base' }, isProtected), 'in place');
  assert.equal(saveRoute({ file: editable, original: true, expected: 'base' }, isProtected), 'in place');
  assert.equal(saveRoute({ file: editable, copy: true }, isProtected), 'choose');
  assert.equal(saveRoute({ file: null }, isProtected), 'choose');
});

test('referência protegida nunca grava no lugar', () => {
  assert.equal(saveRoute({ file: guarded }, isProtected), 'choose');
  assert.equal(saveRoute({ file: guarded, copy: true }, isProtected), 'choose');
  assert.throws(() => saveRoute({ file: guarded, original: true }, isProtected), /referência protegida/);
});

test('autosave só aceita arquivo editável já salvo', () => {
  assert.equal(saveRoute({ file: editable, automatic: true, expected: 'base' }, isProtected), 'in place');
  for (const request of [
    { file: null },
    { file: guarded },
    { file: editable, copy: true },
    { file: editable, original: true },
  ])
    assert.throws(() => saveRoute({ ...request, automatic: true }, isProtected), /editável/);
});

test('Salvar como sempre pergunta onde gravar, mesmo sem saber a base', () => {
  assert.equal(saveRoute({ file: editable, saveAs: true }, isProtected), 'choose');
  assert.equal(saveRoute({ file: guarded, saveAs: true }, isProtected), 'choose');
  assert.throws(() => saveRoute({ file: editable, saveAs: true, automatic: true }, isProtected), /editável/);
});

test('o mesmo arquivo com outra caixa só é o mesmo onde o sistema não diferencia', () => {
  assert.equal(sameFile('pack/ui/../ui/tela.json', 'pack/ui/tela.json'), true);
  assert.equal(sameFile('pack/ui/Tela.json', 'pack/ui/tela.json'), process.platform === 'win32');
  assert.equal(sameFile('pack/ui/outra.json', 'pack/ui/tela.json'), false);
});
