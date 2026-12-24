// O que a pessoa lê sobre um documento inválido sai de um lugar só (DADOS-07, UX-02, UX-15).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document } from '../src/model.js';
import { diagnoseDocument } from '../src/diagnostic-engine.js';
import {
  documentProblem,
  openNotice,
  previewNotice,
  savedInvalidNotice,
  statusNotice,
} from '../src/invalid-document.js';

test('arquivo vazio diz que está vazio', () => {
  for (const text of ['', '   \r\n\t ', '﻿']) {
    const [row] = diagnoseDocument(new Document({ text }));
    assert.equal(row.message, 'O arquivo está vazio.');
    assert.match(row.recommendation, /namespace/);
  }
});
test('raiz que não é objeto ensina como começar', () => {
  const [row] = diagnoseDocument(new Document({ text: '[1,2,3]' }));
  assert.equal(row.message, 'O documento UI precisa ser um objeto.');
  assert.match(row.recommendation, /Comece o arquivo com/);
});
test('textos de JSON inválido sem prévia anterior', () => {
  const d = new Document({ text: '{\n  "a": 1\n  "b": 2\n}' });
  assert.equal(documentProblem(d).line, 3);
  assert.equal(documentProblem(d).column, 3);
  assert.equal(
    previewNotice(d),
    'JSON inválido na linha 3: Falta uma vírgula entre os campos ou elementos. Separe cada propriedade ou entrada com uma vírgula.',
  );
  assert.equal(
    statusNotice(d),
    'Edição visual pausada · JSON inválido na linha 3, coluna 3 · Falta uma vírgula entre os campos ou elementos.',
  );
  assert.equal(openNotice(d), previewNotice(d));
  assert.match(savedInvalidNotice(d), /^JSON inválido na linha 3: o arquivo foi gravado assim/);
});
test('textos com prévia anterior não fingem que a prévia está em dia', () => {
  const d = new Document({ text: '{"namespace":"t","main":{"type":"panel"}}' });
  d.setText('{"namespace":"t",');
  assert.match(previewNotice(d), /^Prévia anterior · JSON inválido na linha 1/);
  assert.match(statusNotice(d), / · última prévia válida preservada$/);
});
test('documento válido não tem problema nem aviso de salvar', () => {
  const d = new Document({ text: '{"namespace":"t"}' });
  assert.equal(documentProblem(d), null);
  assert.equal(savedInvalidNotice(d), '');
});
test('os textos passam pela tradução', () => {
  const seen = [],
    d = new Document({ text: '{' });
  previewNotice(d, text => (seen.push(text), text.toUpperCase()));
  assert.deepEqual(seen.slice(0, 2), ['JSON inválido na linha 1', 'Falta fechar um objeto com “}”.']);
});
