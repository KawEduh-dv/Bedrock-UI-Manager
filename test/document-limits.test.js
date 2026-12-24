// Arquivos que a prévia não acompanha viram explicação, nunca RangeError (DADOS-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, parseUI } from '../src/model.js';
import { completionSource } from '../src/completion.js';
import { scanNavigationSource } from '../src/navigation-index.js';
import { diagnoseDocument, syntaxDiagnostic } from '../src/diagnostic-engine.js';
import {
  documentLimitIssue,
  maxDocumentChars,
  maxDocumentObjects,
  maxNestingDepth,
  structureProblem,
} from '../src/document-limits.js';
import { documentProblem, previewNotice, savedInvalidNotice, statusNotice } from '../src/invalid-document.js';

const nestingOverflow = (text, limit) => structureProblem(text, limit)?.offset ?? -1;
const nested = depth => '['.repeat(depth) + ']'.repeat(depth);
const inside = depth => '{"namespace":"d","main":{"type":"panel","x":' + nested(depth - 2) + '}}';

test('a profundidade conta chaves e colchetes, fora de texto e comentários', () => {
  assert.equal(nestingOverflow(nested(5), 5), -1);
  assert.equal(nestingOverflow(nested(6), 5), 5);
  assert.equal(nestingOverflow('{"a":{"b":[{}]}}', 4), -1);
  assert.equal(nestingOverflow('{"a":{"b":[{}]}}', 3), 11);
  assert.equal(nestingOverflow('"[[[[[[[[["', 2), -1);
  assert.equal(nestingOverflow('"\\"[[[[[[[[["', 2), -1);
  assert.equal(nestingOverflow('// [[[[[[[[[\n[]', 2), -1);
  assert.equal(nestingOverflow('/* [[[[[[[[[ */[]', 2), -1);
  assert.equal(nestingOverflow('/* [[[[[[[[[', 2), -1);
  assert.equal(nestingOverflow('{"a":"sem fim\n[[[[', 3), 16);
  assert.equal(nestingOverflow('[[]]'.repeat(100), 2), -1);
});
test('fechar com o par errado não baixa a profundidade, como no parser', () => {
  assert.equal(nestingOverflow('[}[}[}[}', 2), 4);
});
test('ler o texto de um documento comum não custa quase nada', () => {
  const text = JSON.stringify({ namespace: 't', rows: Array.from({ length: 20000 }, (_, i) => ({ i, v: [i] })) }),
    started = performance.now();
  for (let i = 0; i < 20; i++) assert.equal(nestingOverflow(text), -1);
  const each = (performance.now() - started) / 20;
  assert(each < 25, each + ' ms para ' + text.length + ' caracteres');
});

test('níveis dentro do limite continuam valendo', () => {
  const d = new Document({ text: inside(maxNestingDepth) });
  assert.equal(d.valid, true);
  assert.equal(d.data.namespace, 'd');
  assert.ok(d.tree);
});
test('níveis acima do limite abrem como texto, com a posição e sem exceção', () => {
  for (const depth of [maxNestingDepth + 1, 2000, 20000, 200000, 1000000]) {
    const text = inside(depth),
      d = new Document({ text });
    assert.equal(d.valid, false, depth + ' níveis');
    assert.equal(d.data, undefined);
    assert.equal(d.tree, undefined);
    assert.equal(d.text, text);
    assert.equal(d.issues.length, 1);
    assert.equal(d.issues[0].code, 'NestingTooDeep');
    assert.equal(d.issues[0].line, 1);
    assert.equal(d.issues[0].offset, text.indexOf('[') + maxNestingDepth - 2);
  }
});
test('reduzir os níveis devolve a prévia, sem perder o histórico', () => {
  const d = new Document({ text: inside(5000) });
  d.setText(inside(3));
  assert.equal(d.valid, true);
  assert.equal(d.data.namespace, 'd');
  d.undo();
  assert.equal(d.valid, false);
  assert.equal(d.text, inside(5000));
  assert.equal(d.data.namespace, 'd', 'a última estrutura válida fica para a prévia');
});
test('objetos demais não chegam à prévia', () => {
  const rows = count => Array.from({ length: count }, (_, i) => '"c' + i + '":{}').join(','),
    inLimit = new Document({ text: '{"namespace":"d",' + rows(maxDocumentObjects - 1) + '}' }),
    beyond = new Document({ text: '{"namespace":"d",' + rows(maxDocumentObjects) + '}' });
  assert.equal(inLimit.valid, true);
  assert.equal(beyond.valid, false);
  assert.equal(beyond.issues[0].code, 'TooManyObjects');
  assert.equal(beyond.issues[0].offset, 0);
  assert.equal(beyond.tree, undefined);
  assert.equal(documentProblem(beyond).limit, true);
  assert.match(diagnoseDocument(beyond)[0].message, /passa de 50 mil objetos/);
});
test('objetos dentro de texto e comentário não contam', () => {
  const pieces = '{}'.repeat(maxDocumentObjects + 10);
  assert.equal(documentLimitIssue('{"a":"' + pieces + '"}'), null);
  assert.equal(documentLimitIssue('{ /*' + pieces + '*/ }'), null);
});
test('listas não contam como objetos', () => {
  assert.equal(documentLimitIssue('{"x":[' + '[],'.repeat(maxDocumentObjects + 10) + '[]]}'), null);
});
test('documento grande demais não passa pelo parser', () => {
  const text = '{"namespace":"d","x":"' + 'y'.repeat(maxDocumentChars) + '"}',
    d = new Document({ text });
  assert.equal(d.valid, false);
  assert.equal(d.issues[0].code, 'DocumentTooLarge');
  assert.equal(d.issues[0].line, 1);
  assert.equal(d.issues[0].offset, 0);
  assert.equal(d.tree, undefined);
  assert.equal(documentProblem(d).limit, true);
});
test('no limite exato do tamanho ainda é lido', () => {
  const body = 'y'.repeat(maxDocumentChars - 26);
  assert.equal(documentLimitIssue('{"namespace":"d","x":"' + body + '"}'), null);
});
test('editar visualmente um documento além dos limites explica, sem quebrar', () => {
  const d = new Document({ text: inside(5000) });
  assert.throws(() => d.edit(['main', 'size'], [1, 2]), /Corrija o JSON/);
});
test('diagnóstico diz o que aconteceu e o que fazer', () => {
  const deep = new Document({ text: inside(5000) }),
    large = new Document({ text: ' '.repeat(maxDocumentChars + 1) });
  const [row] = diagnoseDocument(deep);
  assert.equal(row.severity, 'error');
  assert.match(row.message, new RegExp('mais de ' + maxNestingDepth + ' níveis'));
  assert.match(row.recommendation, /edite no código/);
  assert.match(syntaxDiagnostic(large.issues[0]).message, /grande demais/);
  assert.match(syntaxDiagnostic(large.issues[0]).recommendation, /editar e salvar/);
});

test('sugestões e navegação não leem o que passa dos limites', () => {
  const text = inside(50000),
    complete = completionSource(() => ({}));
  assert.equal(
    complete({
      state: { doc: { toString: () => text } },
      pos: 20,
      explicit: true,
      matchBefore: () => ({ from: 20, to: 20, text: '' }),
    }),
    null,
  );
  const scan = scanNavigationSource({ text });
  assert.equal(scan.partial, true);
  assert.deepEqual(scan.records, []);
});
test('navegação num arquivo vazio não quebra', () => {
  const scan = scanNavigationSource({ text: '' });
  assert.deepEqual(scan.definitions, []);
  assert.equal(scan.namespace, undefined);
});

test('linha e coluna dos erros continuam certas com LF, CRLF e BOM', () => {
  const old = (text, offset) => {
    const before = text.slice(0, offset).split('\n');
    return [before.length, before.at(-1).length + 1];
  };
  for (const text of [
    '{\n  "a": 1\n  "b": 2\n  "c" 3\n}\n',
    '{\r\n  "a": 1\r\n  "b": 2\r\n  "c" 3\r\n}\r\n',
    '﻿{\n"a"\n',
    '\n\n\n,',
    'x\ny\nz',
  ]) {
    const { issues } = parseUI(text);
    assert(issues.length);
    for (const issue of issues) assert.deepEqual([issue.line, issue.column], old(text, issue.offset));
  }
});
test('arquivo com milhões de erros não trava a abertura', () => {
  const started = performance.now(),
    { issues } = parseUI('x\n'.repeat(1500000));
  assert.equal(issues.length, 1000);
  assert.equal(issues.at(-1).line, 1000);
  assert(performance.now() - started < 8000);
});

test('além dos limites não é chamado de JSON inválido', () => {
  const d = new Document({ text: inside(5000) });
  assert.doesNotMatch(statusNotice(d), /JSON inválido/);
  assert.doesNotMatch(previewNotice(d), /JSON inválido/);
  assert.equal(savedInvalidNotice(d), '');
});
