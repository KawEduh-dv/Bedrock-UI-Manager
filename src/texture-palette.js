import { copyPalette } from './palette-operations.js';

const fromHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(255);
export const basePalette = [
  '#171c22',
  '#ffffff',
  '#7a818b',
  '#c7cdd6',
  '#a83c45',
  '#ee765a',
  '#f4ba4c',
  '#fff19a',
  '#406d42',
  '#83bf54',
  '#45b8a2',
  '#7de1dc',
  '#325c99',
  '#7d9de0',
  '#744692',
  '#cf7eb1',
].map(fromHex);

export const pixelArtPalette = [
  '#1a181c',
  '#35323c',
  '#585562',
  '#84828d',
  '#b9b7bf',
  '#f5f2e9',
  '#472a27',
  '#704533',
  '#9d6647',
  '#c58f61',
  '#e0b783',
  '#f5dbb0',
  '#542439',
  '#8c3345',
  '#c44849',
  '#ef7054',
  '#f59f48',
  '#f6cd57',
  '#243b36',
  '#375640',
  '#4b7945',
  '#76a449',
  '#a6cc64',
  '#dce387',
  '#24314e',
  '#315077',
  '#3379a1',
  '#4aa6bc',
  '#82cede',
  '#cbebed',
  '#382748',
  '#5b4073',
  '#875491',
  '#ad6aaa',
  '#d39ac2',
  '#f1cadd',
].map(fromHex);
export function imagePalette(pixels, limit = 32) {
  if (
    !(pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) ||
    pixels.length % 4 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 256
  )
    throw Error('Dados de paleta inválidos.');
  const counts = new Map(),
    step = Math.max(1, Math.ceil(pixels.length / 4 / 8192));
  for (let i = 0; i < pixels.length; i += step * 4) {
    if (!pixels[i + 3]) continue;
    const key = pixels.slice(i, i + 4).join(',');
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key]) => key.split(',').map(Number));
}
export function parseGimpPalette(text) {
  if (
    typeof text !== 'string' ||
    text.length > 65536 ||
    !text.replace(/^\uFEFF/, '').startsWith('GIMP Palette')
  )
    throw Error('Escolha uma paleta GIMP .gpl de até 64 KiB.');
  const colors = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    const value = line.trim();
    if (!value || value.startsWith('#') || /^(Name|Columns):/i.test(value)) continue;
    const match = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s|$)/.exec(value);
    if (!match) throw Error('Linha inválida na paleta.');
    const rgba = match.slice(1, 4).map(Number).concat(255);
    if (rgba.some(n => n > 255)) throw Error('Cor fora da faixa RGB.');
    colors.push(rgba);
    if (colors.length > 256) throw Error('Use até 256 cores na paleta.');
  }
  if (!colors.length) throw Error('A paleta não contém cores.');
  return colors;
}

export const paletteFileLimit = 65536;

export function parseHexPalette(text) {
  if (typeof text !== 'string' || text.length > paletteFileLimit) throw Error('Paleta maior que 64 KiB.');
  const colors = new Map();
  for (const value of text.trim().split(/[\s,;]+/)) {
    const code = value.replace(/^#/, '');
    if (!/^[\da-f]{6}(?:[\da-f]{2})?$/i.test(code))
      throw Error('Use cores em HEX, uma por linha ou separadas por vírgulas.');
    const rgba = [0, 2, 4].map(i => parseInt(code.slice(i, i + 2), 16));
    rgba.push(code.length === 8 ? parseInt(code.slice(6), 16) : 255);
    colors.set(rgba.join(','), rgba);
    if (colors.size > 256) throw Error('Use até 256 cores na paleta.');
  }
  return [...colors.values()];
}

export function readPaletteFile(name, text) {
  if (typeof text !== 'string' || text.length > paletteFileLimit) throw Error('Paleta maior que 64 KiB.');
  if (/\.gpl$/i.test(name)) return { name: name.replace(/\.gpl$/i, ''), colors: parseGimpPalette(text) };
  if (/\.txt$/i.test(name)) return { name: name.replace(/\.txt$/i, ''), colors: parseHexPalette(text) };
  if (!/\.json$/i.test(name)) throw Error('Escolha um arquivo GPL ou uma paleta JSON do Bedrock UI Manager.');
  let palette;
  try {
    palette = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('O arquivo da paleta não contém JSON válido.');
  }
  if (palette?.format !== 'bedrock-ui-palette' || palette.version !== 1)
    throw Error('Formato ou versão de paleta JSON incompatível.');
  return { name: String(palette.name || 'Minha paleta').slice(0, 60), colors: copyPalette(palette.colors) };
}

export function writePaletteJson(name, colors) {
  return (
    JSON.stringify({ format: 'bedrock-ui-palette', version: 1, name, colors: copyPalette(colors) }, null, 2) +
    '\n'
  );
}

export { texturePalette } from './texture-palette-panel.js';
