import test from 'node:test';
import assert from 'node:assert/strict';
import { formattedTextLines, visibleTextLines } from '../src/text.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// Sem canvas, measure() usa 0,6 do tamanho da fonte por caractere: 6 px em font_size normal.
const text = line => line.map(run => run.text).join('');
const width = line => line.reduce((sum, run) => sum + run.width, 0);

// FID-06: palavra maior que a largura quebra com hífen; altura que acaba vira reticências.
test('palavra maior que a largura quebra com hífen, e hide_hyphen tira o hífen', () => {
  const lines = formattedTextLines({ text: 'Palavragrandeaqui' }, 30);
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok(width(line) <= 30, text(line));
  assert.ok(text(lines[0]).endsWith('-'));
  assert.equal(lines.map(text).join('').replaceAll('-', ''), 'Palavragrandeaqui');
  const hidden = formattedTextLines({ text: 'Palavragrandeaqui', hide_hyphen: true }, 30);
  assert.equal(hidden.map(text).join(''), 'Palavragrandeaqui');
});

test('texto que passa da altura termina em reticências dentro da largura', () => {
  const v = { text: 'aaaa bbbb cccc' };
  assert.deepEqual(visibleTextLines(v, 30, 12).map(text), ['aa...']);
  assert.deepEqual(visibleTextLines(v, 30, 24).map(text), ['aaaa', 'bb...']);
  assert.deepEqual(visibleTextLines(v, 30, 36).map(text), ['aaaa', 'bbbb', 'cccc']);
  for (const line of visibleTextLines(v, 30, 12)) assert.ok(width(line) <= 30);
  assert.deepEqual(visibleTextLines({ text: 'curto' }, 100, 10).map(text), ['curto']);
});

test('largura default do label é o texto numa linha, limitada só por size ou max_size', () => {
  const sizeOf = extra => {
    const data = {
      namespace: 'fid06',
      main: {
        type: 'panel',
        size: [30, 40],
        controls: [{ leaf: { type: 'label', text: 'Combustível', ...extra } }],
      },
    };
    const leaf = layout(data, 'main', new Registry([data]), 30, 40, {}, { retainStates: true }).items.find(
      n => n.runtimeName === 'leaf',
    );
    return [leaf.w, leaf.h];
  };
  assert.equal(sizeOf({})[0], 66);
  assert.equal(sizeOf({ max_size: [40, 100] })[0], 40);
  assert.equal(sizeOf({ size: [20, 'default'] })[0], 20);
});

// Revisão: texto sem espaço (chinês, japonês, URL longa) é uma palavra só. Partir essa palavra não
// pode medir o resto inteiro a cada caractere: com 2000 caracteres o desenho travava por segundos.
test('palavra muito longa quebra em tempo linear e cada linha cabe na largura', () => {
  const started = Date.now();
  const lines = formattedTextLines({ text: 'あ'.repeat(2000) }, 30);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 1500, 'levou ' + elapsed + ' ms');
  for (const line of lines) assert.ok(width(line) <= 30, text(line));
  assert.equal(lines.map(text).join('').replaceAll('-', ''), 'あ'.repeat(2000));
});

// Revisão: com line_padding negativo a altura natural de k linhas é k * altura_da_linha, e o
// corte não pode tirar uma delas do label no próprio tamanho.
test('label no próprio tamanho mostra todas as linhas também com line_padding negativo', () => {
  for (const line_padding of [-2, 0, 1.5, 3]) {
    const data = {
      namespace: 'rev_lp',
      main: {
        type: 'panel',
        size: [300, 200],
        controls: [{ leaf: { type: 'label', text: 'aaaa bbbb', line_padding, max_size: [30, 1000] } }],
      },
    };
    const leaf = layout(data, 'main', new Registry([data]), 300, 200, {}, { retainStates: true }).items.find(
      n => n.runtimeName === 'leaf',
    );
    assert.deepEqual(
      visibleTextLines(leaf.value, leaf.w, leaf.h).map(text),
      ['aaaa', 'bbbb'],
      'line_padding ' + line_padding,
    );
  }
});
