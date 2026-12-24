import { shiftDimension } from './dimension.js';

/**
 * Um toque de seta no offset: soma pixels ao termo em pixels e nunca altera percentuais
 * (D17). `50%` vira `50% + 1px`, `100% - 4px` vira `100% - 3px`, e a forma sem espaços
 * continua sem espaços. É a mesma regra do arraste numérico do Inspector.
 */
export function nudgeOffsetValue(value, step) {
  const next = shiftDimension(value, step);
  if (next !== null) return next;
  throw Error('Offset dinâmico: edite a expressão ou variável no Inspector.');
}
export function nudgeOffset(offset, key) {
  const delta = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, -1], ArrowDown: [1, 1] }[key];
  if (!delta) throw Error('Direção inválida.');
  if (!Array.isArray(offset) || offset.length !== 2) throw Error('Offset dinâmico: edite sua origem.');
  const next = [...offset];
  next[delta[0]] = nudgeOffsetValue(next[delta[0]], delta[1]);
  return next;
}
