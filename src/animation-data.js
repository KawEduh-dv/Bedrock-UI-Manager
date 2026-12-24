import { animationKinds } from './ui-constants.js';
export const timelineTypes = animationKinds;
// Limite de keyframes de uma faixa. A prévia percorre cadeias do mesmo tamanho (animations.js).
export const maxTimelineKeyframes = 512;
export const animationProperty = type =>
  type === 'clip' ? 'clip_ratio' : ['flip_book', 'aseprite_flip_book'].includes(type) ? 'uv' : type;
export function defaultPoints(type, base) {
  const values = {
    alpha: [0, 1],
    clip: [1, 0],
    offset: [
      [0, 0],
      [0, 0],
    ],
    size: [
      [20, 20],
      [40, 40],
    ],
    uv: [
      [0, 0],
      [16, 0],
    ],
    color: [
      [1, 1, 1],
      [0.3, 1, 0.3],
    ],
    wait: [0, 0],
  };
  return [
    { time: 0, value: structuredClone(base ?? values[type]?.[0] ?? 0), easing: 'linear' },
    { time: 1, value: structuredClone(base ?? values[type]?.[1] ?? 1), easing: 'linear' },
  ];
}
export function validatePoints(type, points) {
  if (!timelineTypes.includes(type)) throw Error('Tipo de animação desconhecido.');
  if (!Array.isArray(points) || points.length < 2 || points.length > maxTimelineKeyframes)
    throw Error('A timeline precisa de 2 a ' + maxTimelineKeyframes + ' keyframes.');
  const sorted = points.slice().sort((a, b) => a.time - b.time);
  if (sorted[0].time !== 0) throw Error('O primeiro keyframe precisa estar em 0 s.');
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (!Number.isFinite(p.time) || p.time < 0 || p.time > 3600 || (i && p.time <= sorted[i - 1].time))
      throw Error('Tempos precisam ser distintos, crescentes e entre 0 e 3600 s.');
    if (type === 'wait') continue;
    const values = Array.isArray(p.value) ? p.value : [p.value],
      count = ['offset', 'size', 'uv'].includes(type) ? 2 : type === 'color' ? 3 : 1;
    if (values.length !== count && !(type === 'color' && values.length === 4))
      throw Error('Quantidade de componentes incompatível com ' + type + '.');
    if (!values.every(v => keyframeComponent(type, v))) throw Error('Valor de keyframe incompatível.');
    if (['alpha', 'clip', 'color'].includes(type) && values.some(v => v < 0 || v > 1))
      throw Error(type + ' aceita valores entre 0 e 1.');
  }
  return sorted;
}
// Um componente que a timeline sabe interpolar: número, ou px e % simples em size e offset.
function keyframeComponent(type, v) {
  return (
    (typeof v === 'number' && Number.isFinite(v)) ||
    (['size', 'offset'].includes(type) &&
      typeof v === 'string' &&
      /^-?\d+(?:\.\d+)?(?:px|%(?:[xycs])?(?:[+-]\d+(?:\.\d+)?px)?)$/.test(v.replaceAll(' ', '')))
  );
}
const validKeyframe = (type, value) => {
  try {
    validatePoints(type, [
      { time: 0, value },
      { time: 1, value },
    ]);
    return true;
  } catch {
    return false;
  }
};

/**
 * Escolhe o valor de partida dos keyframes de uma animação nova a partir do valor atual do controle.
 *
 * Usa o valor do controle quando a timeline consegue interpolá-lo. Componentes que ela não interpola
 * (default, fill, 50%sm, variável não resolvida) vêm do tamanho medido do nó. Se nada servir, devolve
 * undefined e a animação parte dos valores padrão do tipo.
 *
 * Exemplos:
 *   keyframeBase('size', ['default', 10], [64, 10]) // [64, 10]
 *   keyframeBase('size', ['50%', 12], [80, 12])     // ['50%', 12]
 *
 * Avisos:
 *   - O valor do controle não muda: só os keyframes partem do tamanho medido (D18 mantém o valor base).
 *   - measured só faz sentido para size; para os outros tipos passe undefined.
 *
 * @param {string} type tipo da animação (alpha, offset, size, color, clip...)
 * @param {unknown} base valor atual da propriedade no controle
 * @param {unknown[]} [measured] valor medido equivalente, por exemplo [largura, altura]
 * @returns {unknown} valor válido para keyframe, ou undefined
 */
export function keyframeBase(type, base, measured) {
  if (base !== undefined && validKeyframe(type, base)) return base;
  if (Array.isArray(measured) && validKeyframe(type, measured)) {
    const mixed =
      Array.isArray(base) && base.length === measured.length
        ? base.map((v, i) => (keyframeComponent(type, v) ? v : measured[i]))
        : measured;
    return validKeyframe(type, mixed) ? mixed : measured;
  }
  return undefined;
}
