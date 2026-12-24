import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { applyQuickFix, diagnoseDocument, duplicateKeyDiagnostics } from '../src/diagnostic-engine.js';

test('DADOS-27: chave duplicada gera aviso, com correção, e a edição continua valendo', () => {
  const document = new Document({ text: '{"namespace":"t","main":{"type":"label","size":[1,2],"size":[3,4]}}' }),
    [issue] = duplicateKeyDiagnostics(document);
  assert.equal(issue.severity, 'warning');
  assert.equal(issue.code, 'structure.duplicate-key');
  assert.match(issue.message, /size/);
  assert.deepEqual(issue.path, ['main', 'size']);
  assert.equal(document.text.slice(issue.offset, issue.offset + 6), '"size"');
  const registry = new Registry();
  registry.set([document.data]);
  assert.ok(diagnoseDocument(document, registry).some(row => row.code === 'structure.duplicate-key'));
  document.edit(['main', 'size'], [9, 9]);
  assert.deepEqual(document.data.main.size, [9, 9]);
  applyQuickFix(document, duplicateKeyDiagnostics(document)[0].fixes[0]);
  assert.equal(document.text, '{"namespace":"t","main":{"type":"label","size":[9,9]}}');
  assert.deepEqual(duplicateKeyDiagnostics(document), []);
});
test('objeto repetido inteiro: vale o último, e a edição cai nele', () => {
  const document = new Document({ text: '{"a":{"x":1},"a":{"y":2}}' });
  assert.equal(duplicateKeyDiagnostics(document).length, 1);
  document.edit(['a', 'y'], 3);
  assert.equal(document.data.a.y, 3);
  assert.equal(document.text, '{"a":{"x":1},"a":{"y":3}}');
});
test('comentário entre as repetições fica: a correção automática não é oferecida', () => {
  const document = new Document({ text: '{\n  "a": 1, // nota\n  "a": 2\n}' }),
    [issue] = duplicateKeyDiagnostics(document);
  assert.equal(issue.line, 2);
  assert.deepEqual(issue.fixes, []);
});
test('arquivo muito aninhado passa sem custo, e a lista de avisos tem limite', () => {
  // Desde DADOS-29, acima de 256 níveis o arquivo abre só no código, sem árvore: o aviso sai até esse teto.
  const depth = 250,
    deep = new Document({ text: '['.repeat(depth) + '{"a":1,"a":2}' + ']'.repeat(depth) }),
    start = performance.now(),
    [issue] = duplicateKeyDiagnostics(deep);
  assert.equal(issue.path.length, depth + 1);
  const tooDeep = new Document({ text: '['.repeat(3000) + '{"a":1,"a":2}' + ']'.repeat(3000) });
  assert.deepEqual(duplicateKeyDiagnostics(tooDeep), []);
  assert.ok(performance.now() - start < 2000);
  const many = new Document({
    text: '[' + Array.from({ length: 500 }, () => '{"a":1,"a":2}').join(',') + ']',
  });
  assert.equal(duplicateKeyDiagnostics(many).length, 200);
});
test('arquivo sem repetição não ganha aviso, inclusive com a mesma chave em objetos diferentes', () => {
  const document = new Document({ text: '{"a":{"size":1},"b":{"size":2},"c":[{"size":3},{"size":4}]}' });
  assert.deepEqual(duplicateKeyDiagnostics(document), []);
});
