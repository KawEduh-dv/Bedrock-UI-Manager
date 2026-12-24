import test from 'node:test';
import assert from 'node:assert/strict';
import { imageTiles, tileSize, tiledImagePoint } from '../src/image-fit.js';

// FID-09: o eixo não repetido estica até o controle; tiled_scale muda o período; uv repete a região.
test('tiled por eixo estica o outro eixo e tiled_scale muda o período', () => {
  assert.deepEqual(tileSize({ tiled: 'y' }, 300, 1, 420, 50), { w: 420, h: 1 });
  assert.deepEqual(tileSize({ tiled: 'x' }, 1, 480, 300, 200), { w: 1, h: 200 });
  assert.deepEqual(tileSize({ tiled: true }, 4, 4, 100, 100), { w: 4, h: 4 });
  assert.deepEqual(tileSize({ tiled: true, tiled_scale: [2, 3] }, 4, 4, 100, 100), { w: 8, h: 12 });
  assert.deepEqual(tileSize({ tiled: 'x', tiled_scale: [2, 2] }, 4, 4, 100, 10), { w: 8, h: 10 });
  assert.deepEqual(tileSize({ tiled: true, tiled_scale: [0, 'a'] }, 4, 4, 100, 100), { w: 4, h: 4 });
});

test('tiled com uv repete a região', () => {
  assert.equal(imageTiles({ tiled: true, uv: [0, 0] }), true);
  assert.equal(imageTiles({ tiled: 'x', uv: [] }), true);
  assert.equal(imageTiles({}), false);
});

test('o clique usa a mesma conta do desenho', () => {
  // Faixa 300x1 com tiled y num controle 420x50: o eixo x estica, o y repete a cada 1 px.
  assert.deepEqual(tiledImagePoint({ tiled: 'y' }, 410, 13.5, 300, 1, 420, 50), {
    x: (410 / 420) * 300,
    y: 0.5,
  });
  assert.deepEqual(tiledImagePoint({ tiled: true, tiled_scale: [2, 2] }, 13, 5, 4, 4, 100, 100), {
    x: 2.5,
    y: 2.5,
  });
  assert.equal(tiledImagePoint({ tiled: 'x' }, 120, 5, 4, 4, 100, 10), null);
  assert.equal(tiledImagePoint({}, 1, 1, 4, 4, 100, 10), null);
});
