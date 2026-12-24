// Painel da seleção múltipla: propriedades comuns, valor misto e o validador do Inspector (INS-016).
import test from 'node:test';
import assert from 'node:assert/strict';
import { commonProperties, commonValue, parseCommonValue } from '../src/multi-inspector.js';

const image = { key: 'i', value: { type: 'image', alpha: 0.5, offset: [10, 20] } },
  label = { key: 'l', value: { type: 'label', alpha: 0.5, offset: [10, 100] } };

test('só propriedades que valem para todos os selecionados', () => {
  const names = commonProperties([image, label]);
  for (const name of ['offset', 'size', 'alpha', 'layer']) assert(names.includes(name), name);
  for (const name of ['texture', 'text', 'controls', 'bindings', 'anims']) assert(!names.includes(name), name);
});

test('valor igual aparece, valor diferente vem como misto', () => {
  assert.deepEqual(commonValue([image, label], 'alpha'), { mixed: false, text: '0.5' });
  assert.deepEqual(commonValue([image, label], 'offset'), { mixed: true, text: '' });
});

test('mesmo validador do Inspector', () => {
  assert.equal(parseCommonValue('alpha', '0,5'), 0.5);
  assert.throws(() => parseCommonValue('alpha', '7'), /fora da faixa/);
  assert.throws(() => parseCommonValue('alpha', ''), /Informe um valor/);
  assert.throws(() => parseCommonValue('propriedade_inventada', '1'), /Escolha uma propriedade/);
  assert.throws(() => parseCommonValue('anchor_from', 'meio'), /Escolha um destes valores/);
  assert.equal(parseCommonValue('anchor_from', 'top_left'), 'top_left');
  assert.deepEqual(parseCommonValue('offset', '[1, 2]'), [1, 2]);
  assert.equal(parseCommonValue('offset', '$pos'), '$pos');
  assert.throws(() => parseCommonValue('color', '[2, 0, 0]'), /entre 0 e 1/);
});
