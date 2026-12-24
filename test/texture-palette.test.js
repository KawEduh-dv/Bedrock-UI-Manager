import test from 'node:test';
import assert from 'node:assert/strict';
import {
  imagePalette,
  parseGimpPalette,
  basePalette,
  pixelArtPalette,
  parseHexPalette,
  readPaletteFile,
  writePaletteJson,
} from '../src/texture-palette.js';
test('palette extraction ranks sampled RGBA colors and skips transparency without changing pixels', () => {
  const pixels = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 128, 1, 2, 3, 255, 9, 9, 9, 0]),
    before = pixels.slice();
  assert.deepEqual(imagePalette(pixels, 2), [
    [1, 2, 3, 255],
    [4, 5, 6, 128],
  ]);
  assert.deepEqual(pixels, before);
  assert.equal(basePalette.length, 16);
});
test('GIMP palettes preserve chosen RGB colors, ignore metadata and reject malformed or excessive input', () => {
  assert.deepEqual(
    parseGimpPalette('GIMP Palette\nName: User palette\nColumns: 4\n# comment\n255 0 12 Red\n0 18 255 Blue'),
    [
      [255, 0, 12, 255],
      [0, 18, 255, 255],
    ],
  );
  for (const source of [
    'JASC-PAL\n123',
    'GIMP Palette\n999 0 0',
    'GIMP Palette\nnot color',
    'GIMP Palette\n',
  ])
    assert.throws(() => parseGimpPalette(source));
  assert.throws(() => parseGimpPalette('GIMP Palette\n' + '1 2 3\n'.repeat(257)));
});

test('import and export palettes preserve names, order and transparency', () => {
  const palette = {
    name: 'Cores da névoa',
    colors: [
      [164, 184, 216, 128],
      [25, 10, 56, 0],
    ],
  };
  assert.equal(pixelArtPalette.length, 36);
  assert.deepEqual(readPaletteFile('névoa.JSON', writePaletteJson(palette.name, palette.colors)), palette);
  assert.deepEqual(readPaletteFile('Terra.GPL', 'GIMP Palette\n22 17 66'), {
    name: 'Terra',
    colors: [[22, 17, 66, 255]],
  });
  assert.throws(() => readPaletteFile('pack.json', '{"format_version":1}'), /incompatível/);
  assert.throws(() => readPaletteFile('paleta.gpl', ' '.repeat(65537)), /64 KiB/);
});

test('Pixilart-style pasted HEX retains order and handles duplicate lines', () => {
  assert.deepEqual(parseHexPalette('#271a2e\n#271A2E\n 564479, #dce8c980'), [
    [39, 26, 46, 255],
    [86, 68, 121, 255],
    [220, 232, 201, 128],
  ]);
  assert.throws(() => parseHexPalette('https://www.pixilart.com/palettes'), /HEX/);
});
