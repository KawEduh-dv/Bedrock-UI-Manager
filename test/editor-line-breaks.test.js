import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEditorChanges, sourceOffset, sourcePosition } from '../src/editor-text-change.js';

const range = (startLineNumber, startColumn, endLineNumber = startLineNumber, endColumn = startColumn) => ({
  startLineNumber,
  startColumn,
  endLineNumber,
  endColumn,
});
// O Monaco devolve o arquivo com um só final de linha, como no model.
const model = (text, eol = '\n') => text.replace(/\r\n|\r|\n/g, eol);

test('digitar mantém os finais de linha mistos do resto do arquivo', () => {
  const before = '{\r\n  "a": 1,\n  "b": 2\r\n}\n',
    typed = model(before).replace('"a"', '"ax"');
  assert.equal(
    applyEditorChanges(before, typed, [{ range: range(2, 5), text: 'x' }]),
    before.replace('"a"', '"ax"'),
  );
});

test('digitar mantém CR puro', () => {
  const before = '{\r  "a": 1\r}\r',
    typed = model(before, '\r\n').replace('"a"', '"ax"');
  assert.equal(
    applyEditorChanges(before, typed, [{ range: range(2, 5), text: 'x' }]),
    before.replace('"a"', '"ax"'),
  );
});

test('quebra nova usa o final de linha do trecho editado', () => {
  const before = 'a\r\nb\nc',
    typed = model(before).replace('c', 'c\nd');
  assert.equal(
    applyEditorChanges(before, model(typed), [{ range: range(3, 2), text: '\nd' }]),
    'a\r\nb\nc\nd',
  );
  const crlf = 'a\r\nb',
    next = model(crlf).replace('a', 'a\nz');
  assert.equal(applyEditorChanges(crlf, next, [{ range: range(1, 2), text: '\nz' }]), 'a\r\nz\r\nb');
});

test('várias edições no mesmo evento e substituição entre linhas', () => {
  const before = 'um\r\ndois\ntres\r\n',
    changes = [
      { range: range(1, 1, 1, 3), text: 'UM' },
      { range: range(3, 1, 3, 5), text: 'TRES' },
    ];
  assert.equal(applyEditorChanges(before, 'UM\ndois\nTRES\n', changes), 'UM\r\ndois\nTRES\r\n');
  assert.equal(
    applyEditorChanges(before, 'umtres\n', [{ range: range(1, 3, 3, 1), text: '' }]),
    'umtres\r\n',
  );
});

test('evento que não bate com o texto do editor deixa o texto do editor valer', () => {
  assert.equal(applyEditorChanges('a\r\nb', 'outro\ntexto', [{ range: range(1, 1), text: 'x' }]), 'outro\ntexto');
  assert.equal(applyEditorChanges('a\r\nb', 'a\nb'), 'a\r\nb');
});

test('linha e coluna convertem para offset nos dois sentidos, em qualquer final de linha', () => {
  const text = 'ab\r\ncd\nef\rgh';
  for (const [offset, position] of [
    [0, { lineNumber: 1, column: 1 }],
    [2, { lineNumber: 1, column: 3 }],
    [4, { lineNumber: 2, column: 1 }],
    [7, { lineNumber: 3, column: 1 }],
    [11, { lineNumber: 4, column: 2 }],
  ]) {
    assert.equal(sourceOffset(text, position), offset);
    assert.deepEqual(sourcePosition(text, offset), position);
  }
  assert.equal(sourceOffset(text, { lineNumber: 1, column: 99 }), 4, 'coluna além do fim fica na linha');
  assert.equal(sourceOffset(text, { lineNumber: 9, column: 1 }), text.length);
});
