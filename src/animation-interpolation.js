import { parseDimension } from './dimension.js';

// Standard preview curves (https://easings.net/); the native engine remains
// authoritative. Its undocumented spring shape is never presented as verified.
const outBounce = x => {
  const a = 7.5625,
    b = 2.75;
  if (x < 1 / b) return a * x * x;
  if (x < 2 / b) return a * (x - 1.5 / b) ** 2 + 0.75;
  if (x < 2.5 / b) return a * (x - 2.25 / b) ** 2 + 0.9375;
  return a * (x - 2.625 / b) ** 2 + 0.984375;
};
const inElastic = x =>
  x === 0 || x === 1 ? x : -(2 ** (10 * x - 10)) * Math.sin((x * 10 - 10.75) * ((2 * Math.PI) / 3));
// easings.net compõe in_out_back e in_out_elastic com constantes próprias, e não da curva in.
const inOutBack = x => {
  const c = 1.70158 * 1.525;
  return x < 0.5
    ? ((2 * x) ** 2 * ((c + 1) * 2 * x - c)) / 2
    : ((2 * x - 2) ** 2 * ((c + 1) * (2 * x - 2) + c) + 2) / 2;
};
const inOutElastic = x => {
  if (x === 0 || x === 1) return x;
  const wave = Math.sin((20 * x - 11.125) * ((2 * Math.PI) / 4.5));
  return x < 0.5 ? -(2 ** (20 * x - 10) * wave) / 2 : (2 ** (-20 * x + 10) * wave) / 2 + 1;
};
export function ease(name = 'linear', t) {
  if (name === 'in_out_back') return inOutBack(t);
  if (name === 'in_out_elastic') return inOutElastic(t);
  const type = String(name).replace(/^(in_out|in|out)_/, '');
  const base = x =>
    type === 'bounce'
      ? 1 - outBounce(1 - x)
      : type === 'elastic'
        ? inElastic(x)
        : type === 'quad'
          ? x * x
          : type === 'cubic'
            ? x ** 3
            : type === 'quart'
              ? x ** 4
              : type === 'quint'
                ? x ** 5
                : type === 'sine'
                  ? 1 - Math.cos((x * Math.PI) / 2)
                  : type === 'expo'
                    ? x === 0
                      ? 0
                      : 2 ** (10 * x - 10)
                    : type === 'circ'
                      ? 1 - Math.sqrt(1 - x * x)
                      : type === 'back'
                        ? 2.70158 * x ** 3 - 1.70158 * x * x
                        : x;
  return name.startsWith('in_out_')
    ? t < 0.5
      ? base(t * 2) / 2
      : 1 - base(2 - t * 2) / 2
    : name.startsWith('out_')
      ? 1 - base(1 - t)
      : base(t);
}
// Coeficiente de cada unidade da medida (`50%sm + 2px` vira { '%sm': 50, px: 2 }), pela mesma
// leitura do motor da prévia. Medida que não é soma de termos (default, fill, variável) devolve null.
function linearDimension(v) {
  const terms = parseDimension(v)?.terms;
  if (!terms) return null;
  const units = new Map([['px', 0]]);
  for (const part of terms) units.set(part.unit, (units.get(part.unit) || 0) + part.value);
  return units;
}
// Cada termo interpola o próprio coeficiente, com a unidade inteira (ANIM-39). Com as bases fixas,
// o tamanho calculado fica entre os dois extremos na mesma proporção do progresso.
export function interpolate(from, to, t) {
  if (Array.isArray(from) && Array.isArray(to)) return from.map((f, i) => interpolate(f, to[i], t));
  if (typeof from === 'number' && typeof to === 'number') return from + (to - from) * t;
  const a = linearDimension(from),
    b = linearDimension(to);
  if (a && b) {
    const mix = unit => (a.get(unit) || 0) + ((b.get(unit) || 0) - (a.get(unit) || 0)) * t,
      relative = [...new Set([...a.keys(), ...b.keys()])]
        .filter(unit => unit !== 'px')
        .map(unit => [unit, mix(unit)])
        .filter(([, value]) => value),
      pixel = mix('px');
    if (!relative.length) return pixel;
    const head = relative
      .map(([unit, value], index) => `${index && value >= 0 ? '+' : ''}${value}${unit}`)
      .join('');
    return `${head}${pixel >= 0 ? '+' : ''}${pixel}px`;
  }
  return t >= 1 ? to : from;
}
