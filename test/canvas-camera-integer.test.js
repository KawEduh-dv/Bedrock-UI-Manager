import test from 'node:test';
import assert from 'node:assert/strict';
import { CanvasCamera } from '../src/canvas-camera.js';

// FID-16: Ajustar da prévia pede zoom inteiro quando sobra espaço; abaixo de 100% fica fracionário.
test('fit inteiro arredonda para baixo acima de 100% e centraliza', () => {
  const c = new CanvasCamera();
  c.fit(1100, 700, 480, 270, 24, true);
  assert.equal(c.zoom, 2);
  assert.equal(c.x, (1100 - 960) / 2);
  assert.equal(c.y, (700 - 540) / 2);
});

test('fit inteiro abaixo de 100% mantém o valor fracionário', () => {
  const c = new CanvasCamera();
  c.fit(600, 400, 4096, 4096, 24, true);
  assert.ok(c.zoom > 0 && c.zoom < 1);
  assert.equal(c.zoom, (400 - 48) / 4096);
});

test('fit sem a opção continua fracionário (editor de textura)', () => {
  const c = new CanvasCamera();
  c.fit(1100, 700, 480, 270, 24);
  assert.equal(c.zoom, Math.min((1100 - 48) / 480, (700 - 48) / 270));
});
