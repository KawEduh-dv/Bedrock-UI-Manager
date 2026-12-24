// DES-14: em controle pequeno o centro serve para mover, e a alça escolhida é a mais próxima.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAt } from '../src/drag.js';

test('o centro de um controle menor que duas alças move em vez de redimensionar', () => {
  const item = { x: 100, y: 100, w: 8, h: 8 };
  for (const zoom of [1, 1.5, 2]) assert.equal(handleAt(item, { x: 104, y: 104 }, zoom), null, 'zoom ' + zoom);
  // As alças continuam ao alcance pelo lado de fora da caixa.
  assert.equal(handleAt(item, { x: 97, y: 97 }, 1), 'nw');
  assert.equal(handleAt(item, { x: 111, y: 111 }, 1), 'se');
  assert.equal(handleAt(item, { x: 111, y: 104 }, 1), 'e');
  assert.equal(handleAt(item, { x: 104, y: 97 }, 1), 'n');
});

test('quando as áreas das alças se cruzam, vale a mais próxima do ponteiro', () => {
  const item = { x: 0, y: 0, w: 12, h: 40 };
  assert.equal(handleAt(item, { x: 13, y: 1 }, 1), 'ne');
  assert.equal(handleAt(item, { x: 7, y: -2 }, 1), 'n');
  assert.equal(handleAt(item, { x: -2, y: -2 }, 1), 'nw');
});

test('controle grande mantém as alças dentro e fora da borda', () => {
  const item = { x: 0, y: 0, w: 200, h: 100 };
  assert.equal(handleAt(item, { x: 3, y: 3 }, 1), 'nw');
  assert.equal(handleAt(item, { x: 197, y: 50 }, 1), 'e');
  assert.equal(handleAt(item, { x: 100, y: 102 }, 1), 's');
  assert.equal(handleAt(item, { x: 100, y: 50 }, 1), null);
});
