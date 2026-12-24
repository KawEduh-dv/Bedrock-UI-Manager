import * as gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc.default?.GIFEncoder ? gifenc.default : gifenc;
import { gifLimits, validateGif } from './gif-limits.js';
export { gifLimits, validateGif } from './gif-limits.js';
export function framePalette(rgba) {
  const colors = new Map();
  let transparent = false,
    overflow = false;
  for (let p = 0; p < rgba.length; p += 4) {
    if (rgba[p + 3] < 128) {
      transparent = true;
      continue;
    }
    if (colors.size <= 256) {
      const key = (rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2];
      if (!colors.has(key)) colors.set(key, colors.size);
    }
    if (colors.size > 256) overflow = true;
  }
  const exact = !overflow && colors.size <= (transparent ? 255 : 256);
  let palette = exact
    ? [...colors.keys()].map(key => [key >> 16, (key >> 8) & 255, key & 255])
    : quantize(rgba, transparent ? 255 : 256, { format: 'rgb565' });
  if (!palette.length) palette = [[0, 0, 0]];
  const transparentIndex = transparent ? palette.length : 0;
  if (transparent) palette.push([0, 0, 0]);
  const indexed = exact
    ? new Uint8Array(rgba.length / 4)
    : applyPalette(rgba, palette.slice(0, transparent ? transparentIndex : palette.length), 'rgb565');
  for (let p = 0, i = 0; p < rgba.length; p += 4, i++) {
    if (rgba[p + 3] < 128) indexed[i] = transparentIndex;
    else if (exact) indexed[i] = colors.get((rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2]);
  }
  return { palette, indexed, transparent, transparentIndex, exact };
}
export class GifSession {
  constructor({ width, height, fps = 12, loop = true, count = 1 }) {
    validateGif({ width, height, fps, count });
    Object.assign(this, { width, height, fps, loop, count, index: 0 });
    this.encoder = GIFEncoder();
  }
  add(input) {
    if (this.finished || this.index >= this.count) throw Error('Sequência GIF já concluída.');
    const rgba =
      input instanceof Uint8Array || input instanceof Uint8ClampedArray ? input : new Uint8Array(input);
    if (rgba.length !== this.width * this.height * 4) throw Error('Quadro GIF incompleto.');
    const colors = framePalette(rgba),
      delay =
        (Math.round(((this.index + 1) * 100) / this.fps) - Math.round((this.index * 100) / this.fps)) * 10;
    this.encoder.writeFrame(colors.indexed, this.width, this.height, {
      palette: colors.palette,
      transparent: colors.transparent,
      transparentIndex: colors.transparentIndex,
      delay,
      repeat: this.loop ? 0 : -1,
      dispose: 2,
    });
    this.index++;
    if (this.encoder.bytesView().length > gifLimits.bytes)
      throw Error('GIF excedeu 32 MiB. Reduza resolução, duração ou FPS.');
    return {
      index: this.index,
      colors: colors.palette.length,
      exact: colors.exact,
      bytes: this.encoder.bytesView().length,
    };
  }
  finish() {
    if (this.finished || this.index !== this.count) throw Error('Sequência GIF incompleta.');
    this.encoder.finish();
    this.finished = true;
    return this.encoder.bytes();
  }
}
export function encodeGif({ frames, ...options }) {
  if (!Array.isArray(frames) || !frames.length) throw Error('GIF fora dos limites de exportação.');
  const session = new GifSession({ ...options, count: frames.length });
  for (const frame of frames) session.add(frame);
  return session.finish();
}
