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
].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(255));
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
export { texturePalette } from './texture-palette-panel.js';
