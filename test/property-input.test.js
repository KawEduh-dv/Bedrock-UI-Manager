import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAxis, inputMessages } from '../src/property-input.js';
import { parseControlProperty } from '../src/control-properties.js';
import { validate } from '../src/validation.js';
import { Document, Registry } from '../src/model.js';

// Formas digitadas na auditoria (artifacts/audit/inspector/04-units.json) e dos samples.
const accepted = [
  ['size', '100', 100],
  ['size', '  12  ', 12],
  ['size', '1.5', 1.5],
  ['size', '12,5', 12.5],
  ['size', '50%', '50%'],
  ['size', '100%c', '100%c'],
  ['size', '100%cm', '100%cm'],
  ['size', '100%sm', '100%sm'],
  ['size', '50%y', '50%y'],
  ['size', 'fill', 'fill'],
  ['size', 'default', 'default'],
  ['size', '100%+2px', '100%+2px'],
  ['size', '100% - 2px', '100% - 2px'],
  ['size', '100%c - 50%y + 24px', '100%c - 50%y + 24px'],
  ['size', '24px + 3%y', '24px + 3%y'],
  ['size', '100% - 56,25%y + 1,5px', '100% - 56.25%y + 1.5px'],
  ['size', '10px', '10px'],
  ['size', '$foo', '$foo'],
  ['size', '#bar', '#bar'],
  ['size', '(1 + 2)', '(1 + 2)'],
  ['offset', '-5', -5],
  ['offset', '50%x', '50%x'],
  ['offset', '-100%y - 1px', '-100%y - 1px'],
  ['offset', '22%-50%x', '22%-50%x'],
  ['uv', '16', 16],
  ['grid_position', '2', 2],
  ['grid_dimensions', '3', 3],
];
const refused = [
  ['size', 'abc', inputMessages.dimension],
  ['size', '', inputMessages.emptyAxis],
  ['size', '   ', inputMessages.emptyAxis],
  ['size', 'Infinity', inputMessages.dimension],
  ['size', '-5', inputMessages.negativeSize],
  ['size', '-5px', inputMessages.negativeSize],
  ['size', '1e3', inputMessages.dimension],
  ['size', '0x10', inputMessages.dimension],
  ['offset', 'fill', inputMessages.fillOffset],
  ['offset', 'default', inputMessages.dimension],
  ['uv', 'abc', inputMessages.number],
  ['grid_position', 'abc', inputMessages.integer0],
  ['grid_position', '-1', inputMessages.integer0],
  ['grid_position', '1.5', inputMessages.integer0],
  ['grid_dimensions', '0', inputMessages.integer1],
];

test('eixos válidos gravam o valor normalizado (INS-006)', () => {
  for (const [property, text, expected] of accepted)
    assert.deepEqual(parseAxis(property, text), expected, property + ' ' + JSON.stringify(text));
});

test('eixos inválidos são recusados com mensagem em português (INS-006)', () => {
  for (const [property, text, message] of refused)
    assert.throws(() => parseAxis(property, text), { message }, property + ' ' + JSON.stringify(text));
});

test('Adicionar propriedade confere vetor, número e JSON com mensagem clara (INS-006)', () => {
  assert.deepEqual(parseControlProperty('size', '["100% - 4px", 20]'), ['100% - 4px', 20]);
  assert.throws(() => parseControlProperty('size', '["abc", 20]'), { message: inputMessages.dimension });
  assert.throws(() => parseControlProperty('size', '[-3, 20]'), { message: inputMessages.negativeSize });
  assert.throws(() => parseControlProperty('size', '[10, 20'), /não é um JSON válido/);
  assert.throws(() => parseControlProperty('font_scale_factor', '-3'), /fora da faixa/);
  assert.throws(() => parseControlProperty('alpha', 'abc'), { message: inputMessages.number });
  assert.equal(parseControlProperty('alpha', '0,25'), 0.25);
  assert.equal(parseControlProperty('font_scale_factor', '0.8'), 0.8);
  // Editar X não é recusado por um Y do arquivo que o aplicativo não lê.
  assert.deepEqual(parseControlProperty('size', '[12, "100c%"]', [10, '100c%']), [12, '100c%']);
});

test('diagnóstico avisa medida que a prévia não entende em size e offset (INS-006)', () => {
  const doc = new Document({
    name: 'd.json',
    text: JSON.stringify({ namespace: 'd', main: { type: 'panel', size: ['abc', 10], offset: [0, '50%x'] } }),
  });
  const messages = validate(doc, new Registry(), new Map()).map(row => row.message);
  assert.ok(
    messages.some(m => m.includes('size') && m.includes('"abc"')),
    JSON.stringify(messages),
  );
  assert.ok(!messages.some(m => m.includes('50%x')), JSON.stringify(messages));
});
