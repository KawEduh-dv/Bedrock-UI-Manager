import { shiftedDimension } from './drag.js';
export const animationPresets = [
  { id: 'fade_in', name: 'Aparecer', type: 'alpha', duration: 0.3 },
  { id: 'fade_out', name: 'Desaparecer', type: 'alpha', duration: 0.3 },
  { id: 'slide_left', name: 'Entrar pela esquerda', type: 'offset', duration: 0.4 },
  { id: 'slide_right', name: 'Entrar pela direita', type: 'offset', duration: 0.4 },
  { id: 'slide_top', name: 'Entrar pelo topo', type: 'offset', duration: 0.4 },
  { id: 'slide_bottom', name: 'Entrar por baixo', type: 'offset', duration: 0.4 },
  { id: 'pulse', name: 'Pulsar opacidade', type: 'alpha', duration: 1 },
  { id: 'bounce', name: 'Deslocamento de ida e volta', type: 'offset', duration: 1 },
];
const shift = (value, delta) => {
  if (typeof value === 'number') return value + delta;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?%(?:[xycs])?(?:[+-]\d+(?:\.\d+)?px)?$/.test(value))
    return shiftedDimension(value, delta);
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?(?:px)?$/.test(value))
    return Number.parseFloat(value) + delta;
  throw Error('Offset dinâmico não resolvido. Escolha valores compatíveis antes de aplicar o preset.');
};
export function animationPreset(id, { offset = [0, 0], duration } = {}) {
  const preset = animationPresets.find(row => row.id === id);
  if (!preset) throw Error('Preset de animação desconhecido.');
  duration ??= preset.duration;
  if (!(duration > 0 && duration <= 3600)) throw Error('Duração deve estar entre 0 e 3600 s.');
  let values,
    easing = 'out_cubic',
    playback_mode = 'hold';
  if (preset.type === 'alpha') {
    values = id === 'fade_in' ? [0, 1] : id === 'fade_out' ? [1, 0] : [0.65, 1, 0.65];
    if (id === 'pulse') {
      easing = 'in_out_sine';
      playback_mode = 'loop';
    }
  } else {
    if (!Array.isArray(offset) || offset.length !== 2)
      throw Error('Offset dinâmico não resolvido. Escolha valores compatíveis antes de aplicar o preset.');
    const base = offset.map(v => shift(v, 0));
    if (id === 'bounce') {
      values = [base, [base[0], shift(base[1], -12)], base];
      easing = 'in_out_sine';
      playback_mode = 'loop';
    } else {
      const delta = {
        slide_left: [-40, 0],
        slide_right: [40, 0],
        slide_top: [0, -30],
        slide_bottom: [0, 30],
      }[id];
      values = [[shift(base[0], delta[0]), shift(base[1], delta[1])], base];
    }
  }
  return {
    type: preset.type,
    playback_mode,
    points: values.map((value, index) => ({
      time: (index * duration) / (values.length - 1),
      value: structuredClone(value),
      easing,
    })),
  };
}
