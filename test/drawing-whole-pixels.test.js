import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingRect, drawnControlValue, wholePixelRect } from '../src/draw-controls.js';

// DES-17: a 150% ou com zoom pela roda, o ponteiro cai entre pixels lógicos.
test('área desenhada a 150% vira size e offset inteiros', () => {
  const parent = { x: 0, y: 0, w: 320, h: 180, value: { type: 'panel' } },
    rect = wholePixelRect(drawingRect({ x: 297.33, y: 135 }, { x: 364.33, y: 186.33 }), parent),
    value = drawnControlValue(rect, parent, { type: 'panel' });
  assert.deepEqual(value.size, [67, 51]);
  assert.deepEqual(value.offset, [297, 135]);
});

test('pai em posição fracionária: o offset relativo ao pai sai inteiro', () => {
  const parent = { x: 67.33, y: 20.47, w: 180, h: 110, value: { type: 'panel' } },
    value = drawnControlValue(
      wholePixelRect({ x: 70.94, y: 35.2, w: 40.94, h: 20.47 }, parent),
      parent,
      { type: 'image' },
    );
  assert.ok(value.size.every(Number.isInteger), 'size ' + value.size);
  assert.ok(value.offset.every(Number.isInteger), 'offset ' + value.offset);
  assert.deepEqual(value.offset, [4, 15]);
  assert.deepEqual(value.size, [41, 20]);
});

test('as bordas são arredondadas, não o tamanho, e a área original não muda', () => {
  const rect = { x: 10.4, y: 5.6, w: 20.3, h: 9.8 },
    before = JSON.stringify(rect);
  assert.deepEqual(wholePixelRect(rect), { x: 10, y: 6, w: 21, h: 9 });
  assert.equal(JSON.stringify(rect), before);
});
