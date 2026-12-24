import { anchor, childAnchorsEnabled } from './layout.js';
const round = value => Math.round(value * 1e6) / 1e6;
function shift(value, delta) {
  if (!delta) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return round(value + delta);
  const match = typeof value === 'string' && value.match(/^(-?\d+(?:\.\d+)?%[csxy]?)([+-]\d+(?:\.\d+)?px)?$/);
  if (!match) throw Error('Geometria dinâmica: edite sua origem no Inspector antes de redimensionar.');
  const pixels = round(Number((match[2] || '0').replace('px', '')) + delta);
  return match[1] + (pixels ? `${pixels > 0 ? '+' : ''}${pixels}px` : '');
}
// Preserve the same edge geometry after the native layout is recomputed. Size
// changes alone would displace centered/right anchored controls under the mouse.
export function animationResizeValues(node, values, rect) {
  if (![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) || rect.w < 1 || rect.h < 1)
    throw Error('Retângulo de animação inválido.');
  const size = values.size ?? [node.w, node.h],
    offset = values.offset ?? [0, 0];
  if (!Array.isArray(size) || size.length !== 2 || !Array.isArray(offset) || offset.length !== 2)
    throw Error('Geometria dinâmica: edite sua origem no Inspector antes de redimensionar.');
  const to = anchor(node.value.anchor_to),
    parent = node.parent?.value;
  if (parent?.type === 'grid') to.fill(0);
  if (parent?.type === 'stack_panel') {
    to[parent.orientation === 'horizontal' ? 0 : 1] = 0;
    if (!childAnchorsEnabled(parent)) to.fill(0);
  }
  const delta = [round(rect.w - node.w), round(rect.h - node.h)],
    move = [round(rect.x - node.x + delta[0] * to[0]), round(rect.y - node.y + delta[1] * to[1])];
  const result = {};
  if (delta.some(Boolean)) result.size = size.map((value, index) => shift(value, delta[index]));
  if (move.some(Boolean)) result.offset = offset.map((value, index) => shift(value, move[index]));
  return result;
}
