/**
 * Medidas do JSON UI em `size`, `offset`, `min_size` e `max_size`: uma soma de termos,
 * cada um com a sua base. É a mesma leitura no motor da prévia e na validação do Inspector.
 *
 * Termos aceitos (com ou sem espaços entre eles):
 * - `12` ou `12px`: pixels;
 * - `50%`: do pai no mesmo eixo;
 * - `100%c`: do conteúdo; `100%cm`: do maior filho;
 * - `100%s`: da soma dos irmãos; `100%sm`: do maior irmão;
 * - `50%x` e `50%y`: da largura e da altura do próprio controle.
 * `fill` é aceito sozinho.
 *
 * Exemplo: ler e calcular uma medida.
 *   const syntax = parseDimension('100% - 56.25%x + 1.5px');
 *   evaluateDimension(syntax, { parent: 200, x: 80 }); // 200 - 45 + 1.5 = 156.5
 *
 * Exemplo: conferir o texto digitado antes de gravar.
 *   parseDimension('50%x + 50% + 3px'); // { terms: [...] }
 *   parseDimension('abc'); // null
 *
 * Avisos:
 * - `default`, valores dinâmicos (`$`, `#`, `@`, expressão entre parênteses) e texto
 *   desconhecido devolvem null: quem chama decide o valor padrão.
 * - Base não informada em `evaluateDimension` vale 0, nunca a base de outro termo.
 * - Formas vistas nos samples que o aplicativo não comprova, como `100c%`, `fill%` e
 *   `default-4px`, continuam sem leitura até o jogo confirmar o que fazem.
 */
const units = new Set(['px', '%', '%c', '%cm', '%s', '%sm', '%x', '%y']);
const term = /([+-]?)(\d+(?:\.\d+)?|\.\d+)(px|%(?:cm|sm|c|s|x|y)?)?/y;
const cache = new Map();

export function parseDimension(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? { terms: [{ value, unit: 'px' }] } : null;
  if (typeof value !== 'string') return null;
  if (cache.has(value)) return cache.get(value);
  // Espaço só vale em volta de + e - e entre o número e a unidade (`2 px` existe nos samples).
  const text = value
    .trim()
    .replace(/\s*([+-])\s*/g, '$1')
    .replace(/(\d)\s+(?=px|%)/g, '$1');
  let syntax = null;
  if (text === 'fill') syntax = { fill: true };
  else if (text && !/\s/.test(text)) {
    const terms = [];
    term.lastIndex = 0;
    while (term.lastIndex < text.length) {
      const start = term.lastIndex,
        match = term.exec(text);
      if (!match || match.index !== start || (terms.length && !match[1])) {
        terms.length = 0;
        break;
      }
      const unit = match[3] || 'px';
      if (!units.has(unit)) {
        terms.length = 0;
        break;
      }
      terms.push({ value: Number((match[1] === '-' ? '-' : '') + match[2]), unit });
    }
    if (terms.length) syntax = { terms };
  }
  if (cache.size >= 4096) cache.delete(cache.keys().next().value);
  cache.set(value, syntax);
  return syntax;
}

const baseOf = { '%': 'parent', '%c': 'c', '%cm': 'cm', '%s': 's', '%sm': 'sm', '%x': 'x', '%y': 'y' };

/** Bases que a medida usa, para quem só calcula o que for preciso (`%cm` pede os filhos). */
export function dimensionBases(syntax) {
  return new Set((syntax?.terms || []).map(part => baseOf[part.unit]).filter(Boolean));
}

/** Calcula a medida lida por parseDimension. `fill` devolve a base do pai. */
export function evaluateDimension(syntax, bases = {}) {
  if (!syntax) return undefined;
  if (syntax.fill) return Number(bases.parent) || 0;
  let result = 0;
  for (const part of syntax.terms)
    result += part.unit === 'px' ? part.value : (part.value * (Number(bases[baseOf[part.unit]]) || 0)) / 100;
  return result;
}

/**
 * Soma pixels a uma medida sem mexer nos termos percentuais (`50%` vira `50% + 1px`, D17).
 * Devolve null quando a medida não é uma soma de termos que o aplicativo lê.
 *
 * Exemplo: shiftDimension(10, 2) === 12; shiftDimension('10px', 2) === '12px';
 *          shiftDimension('100% - 4px', 2) === '100% - 2px'.
 */
export function shiftDimension(value, delta) {
  const round = n => Math.round(n * 1000) / 1000;
  if (typeof value === 'number') return Number.isFinite(value) ? round(value + delta) : null;
  const syntax = parseDimension(value);
  if (!syntax?.terms) return null;
  const pixels = syntax.terms.filter(part => part.unit === 'px'),
    relative = syntax.terms.filter(part => part.unit !== 'px'),
    px = round(pixels.reduce((sum, part) => sum + part.value, 0) + delta);
  if (!relative.length) return /px\s*$/.test(value) ? px + 'px' : px;
  const spaced = syntax.terms.length < 2 || /\s[+-]\s/.test(value),
    join = (sign, text) => (spaced ? ` ${sign} ${text}` : sign + text),
    head = relative
      .map((part, index) => {
        const text = Math.abs(part.value) + part.unit;
        return index ? join(part.value < 0 ? '-' : '+', text) : (part.value < 0 ? '-' : '') + text;
      })
      .join('');
  return px ? head + join(px < 0 ? '-' : '+', Math.abs(px) + 'px') : head;
}
