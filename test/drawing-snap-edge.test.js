import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingHandle, drawingRect } from '../src/draw-controls.js';
import { snapRect } from '../src/smart-guides.js';

const sibling = { x: [100, 120, 140], y: [0, 20, 40], bounds: { x: 100, y: 0, w: 40, h: 40 } };

// DES-18: encaixar não pode deslocar o retângulo inteiro.
test('desenhar perto de um irmão mantém o canto inicial e devolve a guia', () => {
  const start = { x: 10, y: 50 },
    pointer = { x: 97, y: 80 },
    { rect, guides } = snapRect(drawingRect(start, pointer), [sibling], {
      handle: drawingHandle(start, pointer),
    });
  assert.equal(rect.x, 10);
  assert.equal(rect.y, 50);
  assert.equal(rect.x + rect.w, 100);
  assert.deepEqual(
    guides.filter(g => g.axis === 'x'),
    [{ axis: 'x', position: 100 }],
  );
});

test('arrastando para cima e para a esquerda, a borda que segue o ponteiro é a que encaixa', () => {
  const start = { x: 200, y: 90 },
    pointer = { x: 143, y: 43 };
  assert.equal(drawingHandle(start, pointer), 'nw');
  const { rect, guides } = snapRect(drawingRect(start, pointer), [sibling], {
    handle: drawingHandle(start, pointer),
  });
  assert.deepEqual(rect, { x: 140, y: 40, w: 60, h: 50 });
  assert.deepEqual(guides, [
    { axis: 'x', position: 140 },
    { axis: 'y', position: 40 },
  ]);
});
