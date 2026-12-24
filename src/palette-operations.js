import { hsvRGB, rgbHSV } from './texture-color-picker.js';
export function copyPalette(colors) {
  if (
    !Array.isArray(colors) ||
    !colors.length ||
    colors.length > 256 ||
    colors.some(
      c => !Array.isArray(c) || c.length !== 4 || c.some(n => !Number.isInteger(n) || n < 0 || n > 255),
    )
  )
    throw Error('Use de 1 a 256 cores RGBA válidas.');
  return colors.map(c => [...c]);
}
export function sortPalette(colors, by = 'hue', descending = false) {
  const copy = copyPalette(colors),
    channel = { red: 0, green: 1, blue: 2, alpha: 3 };
  if (!['hue', 'saturation', 'brightness', 'luminance', ...Object.keys(channel)].includes(by))
    throw Error('Ordenação de paleta desconhecida.');
  const value = c => {
    if (by in channel) return c[channel[by]];
    if (by === 'luminance') {
      const linear = c
        .slice(0, 3)
        .map(n => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    }
    const hsv = rgbHSV(...c);
    return hsv[{ hue: 'h', saturation: 's', brightness: 'v' }[by]];
  };
  return copy
    .map((c, i) => ({ c, i, v: value(c) }))
    .sort((a, b) => (a.v - b.v) * (descending ? -1 : 1) || a.i - b.i)
    .map(row => row.c);
}
export function paletteGradient(colors, mode = 'rgb') {
  const copy = copyPalette(colors);
  if (!['rgb', 'hue'].includes(mode)) throw Error('Gradiente de paleta desconhecido.');
  if (copy.length === 1) return copy;
  const first = copy[0],
    last = copy.at(-1),
    a = rgbHSV(...first),
    b = rgbHSV(...last);
  if (!a.s) a.h = b.h;
  if (!b.s) b.h = a.h;
  const turn = ((b.h - a.h + 540) % 360) - 180;
  return copy.map((_, i) => {
    const t = i / (copy.length - 1),
      rgb =
        mode === 'rgb'
          ? first.slice(0, 3).map((v, n) => Math.round(v + (last[n] - v) * t))
          : hsvRGB(a.h + turn * t, a.s + (b.s - a.s) * t, a.v + (b.v - a.v) * t);
    return rgb.concat(Math.round(first[3] + (last[3] - first[3]) * t));
  });
}
export function exportGimpPalette(colors) {
  return (
    'GIMP Palette\nName: Bedrock UI Manager palette\nColumns: 8\n# RGB palette; alpha is not supported by GPL.\n' +
    copyPalette(colors)
      .map(c => c.slice(0, 3).join(' ') + '\n')
      .join('')
  );
}
// Original mathematical ramps. No palettes or assets from a third-party editor.
const ramp = (a, b, n = 12) =>
  paletteGradient([a, ...Array.from({ length: n - 2 }, () => [0, 0, 0, 255]), b]);
export const studioPalettes = [
  { name: 'Grafite', colors: ramp([15, 20, 27, 255], [242, 246, 251, 255]) },
  { name: 'Floresta', colors: ramp([18, 37, 32, 255], [196, 236, 113, 255]) },
  { name: 'Oceano', colors: ramp([20, 25, 68, 255], [138, 241, 223, 255]) },
  { name: 'Pôr do sol', colors: ramp([60, 22, 81, 255], [255, 218, 125, 255]) },
  { name: 'Terra', colors: ramp([42, 26, 27, 255], [237, 199, 149, 255]) },
  {
    name: 'Masmorra',
    colors: [
      ...ramp([24, 24, 30, 255], [186, 181, 177, 255], 8),
      ...ramp([57, 35, 27, 255], [234, 182, 91, 255], 8),
      ...ramp([36, 43, 50, 255], [165, 196, 199, 255], 8),
    ],
  },
  {
    name: 'Jardim pastel',
    colors: [
      ...ramp([82, 107, 79, 255], [216, 238, 179, 255], 6),
      ...ramp([129, 86, 117, 255], [255, 207, 224, 255], 6),
      ...ramp([90, 106, 149, 255], [205, 228, 248, 255], 6),
    ],
  },
  {
    name: 'Vulcão',
    colors: [
      ...ramp([26, 20, 27, 255], [135, 89, 92, 255], 6),
      ...ramp([94, 29, 32, 255], [243, 104, 45, 255], 6),
      ...ramp([213, 86, 33, 255], [255, 238, 156, 255], 6),
    ],
  },
  {
    name: 'Espectro',
    colors: Array.from({ length: 16 }, (_, i) => hsvRGB((i * 360) / 16, 0.72, 0.92).concat(255)),
  },
];
