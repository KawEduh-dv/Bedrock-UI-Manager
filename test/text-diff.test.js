import test from 'node:test';
import assert from 'node:assert/strict';
import { diffExcerpt, lineDiff } from '../src/text-diff.js';

const kinds = rows => rows.map(row => row.kind[0] + ':' + row.text);

test('textos iguais não têm diferença', () => {
  const rows = lineDiff('a\nb', 'a\nb');
  assert.deepEqual(kinds(rows), ['s:a', 's:b']);
});

test('linha trocada aparece como removida e adicionada, no lugar certo', () => {
  assert.deepEqual(kinds(lineDiff('a\nb\nc', 'a\nX\nc')), ['s:a', 'r:b', 'a:X', 's:c']);
});

test('inserir e apagar linhas mantém o que os dois têm em comum', () => {
  assert.deepEqual(kinds(lineDiff('a\nc', 'a\nb\nc')), ['s:a', 'a:b', 's:c']);
  assert.deepEqual(kinds(lineDiff('a\nb\nc', 'a\nc')), ['s:a', 'r:b', 's:c']);
  assert.deepEqual(kinds(lineDiff('b\nc\nd', 'a\nb\nd')), ['a:a', 's:b', 'r:c', 's:d']);
});

test('fim de linha do Windows não conta como diferença', () => {
  assert.deepEqual(kinds(lineDiff('a\r\nb', 'a\nb')), ['s:a', 's:b']);
});

test('texto vazio de um lado é tudo diferente do outro', () => {
  assert.deepEqual(kinds(lineDiff('', 'a')), ['r:', 'a:a']);
});

test('arquivo enorme continua respondendo: o trecho que difere vira bloco', () => {
  const before = Array.from({ length: 4000 }, (_, i) => 'antes ' + i).join('\n'),
    after = Array.from({ length: 4000 }, (_, i) => 'depois ' + i).join('\n'),
    started = performance.now(),
    rows = lineDiff('igual\n' + before + '\nfim', 'igual\n' + after + '\nfim');
  assert.ok(performance.now() - started < 1000);
  assert.equal(rows.length, 8002);
  assert.deepEqual(kinds([rows[0], rows[1], rows.at(-2), rows.at(-1)]), [
    's:igual',
    'r:antes 0',
    'a:depois 3999',
    's:fim',
  ]);
});

test('o trecho mostrado guarda só o contexto em volta do que mudou', () => {
  const before = Array.from({ length: 30 }, (_, i) => 'linha ' + i),
    after = before.map((line, i) => (i === 15 ? 'mudou' : line)),
    excerpt = diffExcerpt(lineDiff(before.join('\n'), after.join('\n')), { context: 2 });
  assert.equal(excerpt.changed, true);
  assert.equal(excerpt.truncated, false);
  assert.deepEqual(
    excerpt.rows.map(row => (row.kind === 'skip' ? 'pulo:' + row.count : row.kind[0] + ':' + row.text)),
    [
      'pulo:13',
      's:linha 13',
      's:linha 14',
      'r:linha 15',
      'a:mudou',
      's:linha 16',
      's:linha 17',
      'pulo:12',
    ],
  );
});

test('diferenças perto uma da outra não ganham pulo no meio', () => {
  const excerpt = diffExcerpt(lineDiff('a\nb\nc\nd\ne', 'A\nb\nc\nd\nE'), { context: 2 });
  assert.equal(excerpt.rows.some(row => row.kind === 'skip'), false);
});

test('sem diferença visível o trecho diz isso, e o limite de linhas é avisado', () => {
  assert.deepEqual(diffExcerpt(lineDiff('a', 'a')), { rows: [], changed: false, truncated: false });
  const big = diffExcerpt(lineDiff('', Array.from({ length: 50 }, (_, i) => String(i)).join('\n')), { limit: 10 });
  assert.equal(big.rows.length, 10);
  assert.equal(big.truncated, true);
});

test('parte grande demais sai em bloco e nenhuma linha fica de fora', () => {
  const side = prefix =>
    Array.from({ length: 2500 }, (_, index) => (index === 1250 ? 'igual' : prefix + index)).join('\n');
  const rows = lineDiff(side('a'), side('b'));
  assert.equal(rows.filter(row => row.kind === 'removed').length, 2500);
  assert.equal(rows.filter(row => row.kind === 'added').length, 2500);
  assert.equal(rows.filter(row => row.kind === 'same').length, 0);
});
