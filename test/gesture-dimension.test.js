// Gesto de mover e redimensionar no canvas: a medida escrita no arquivo é lida pelo mesmo parser da
// prévia (src/dimension.js), sai no mesmo formato das setas e, com "pixels inteiros" ligado, não
// ganha fração em zoom diferente de 100% (DES-27, DES-31, DES-33).
import test from 'node:test';
import assert from 'node:assert/strict';
import { axisKind, gestureProperties } from '../src/gesture-edit.js';

const node = values => ({
  x: 10,
  y: 20,
  w: 33.33,
  h: 40,
  raw: { type: 'panel', ...values },
  value: { type: 'panel', anchor_from: 'top_left', anchor_to: 'top_left', ...values },
});

test('medida com vários termos não trava o eixo (DES-31)', () => {
  assert.equal(axisKind('50%x + 50% + 3px'), 'relative');
  assert.equal(axisKind('100% - 50%y'), 'relative');
  const item = node({ offset: ['50%x + 50% + 3px', 0], size: [30, 40] });
  assert.deepEqual(gestureProperties(item, { ...item, x: item.x + 5 }).offset, ['50%x + 50% + 8px', 0]);
});

test('arraste soma pixels no formato das setas, com espaços (DES-33)', () => {
  const item = node({ offset: ['50%', '10%+2px'], size: [30, 40] });
  assert.deepEqual(gestureProperties(item, { ...item, x: item.x + 10, y: item.y + 3 }).offset, [
    '50% + 10px',
    '10%+5px',
  ]);
});

test('pixels inteiros: mover e redimensionar não gravam fração (DES-27)', () => {
  const item = node({ offset: [10, '5px'], size: ['default', '50%'] }),
    rect = { x: item.x + 3.37, y: item.y + 2.6, w: item.w + 10.2, h: item.h + 4.4 },
    whole = gestureProperties(item, rect, 'se', { wholePixels: true });
  assert.deepEqual(whole.offset, [13, '8px']);
  assert.deepEqual(whole.size, [44, '50% + 4px']);
  // Sem a opção, o valor segue o ponteiro como antes.
  const free = gestureProperties(item, rect, 'se');
  assert.deepEqual(free.offset, [13.37, '7.6px']);
  // Movimento menor que meio pixel não grava nada.
  assert.deepEqual(gestureProperties(item, { ...item, x: item.x + 0.3 }, null, { wholePixels: true }), {});
});
