import test from 'node:test';
import assert from 'node:assert/strict';
import { labelAlignment } from '../src/text.js';

// FID-07: sem text_alignment, o anchor declarado decide; anchor omitido continua à esquerda.
test('alinhamento do texto segue o anchor declarado quando text_alignment falta', () => {
  assert.equal(labelAlignment({}), 'left');
  assert.equal(labelAlignment({ anchor_from: 'top_middle', anchor_to: 'top_middle' }), 'center');
  assert.equal(labelAlignment({ anchor_from: 'top_right', anchor_to: 'top_right' }), 'right');
  assert.equal(labelAlignment({ anchor_to: 'right_middle' }), 'right');
  assert.equal(labelAlignment({ anchor_from: 'center', anchor_to: 'center' }), 'center');
  assert.equal(labelAlignment({ anchor_from: 'bottom_left', anchor_to: 'bottom_left' }), 'left');
  assert.equal(labelAlignment({ text_alignment: 'left', anchor_to: 'top_right' }), 'left');
  assert.equal(labelAlignment({ text_alignment: 'center' }), 'center');
  assert.equal(labelAlignment({ text_alignment: 'right', anchor_to: 'top_left' }), 'right');
});
