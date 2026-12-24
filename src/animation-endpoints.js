import { validatePoints } from './animation-data.js';
import { parseDimension } from './dimension.js';

// Campos De e Para do diálogo Nova animação.
const components = { alpha: 1, clip: 1, offset: 2, size: 2, uv: 2, color: 3 };

/** Tipos que têm De e Para (flip_book, aseprite e wait não têm). */
export const hasEndpoints = type => Object.hasOwn(components, type);

/**
 * Texto do campo para um valor de keyframe: número sozinho ou componentes separados por vírgula.
 *
 * Exemplos:
 *   formatEndpoint(0.5)        // '0.5'
 *   formatEndpoint([10, '50%']) // '10, 50%'
 *
 * @param {unknown} value valor do keyframe
 * @returns {string}
 */
export function formatEndpoint(value) {
  return Array.isArray(value) ? value.join(', ') : value === undefined || value === null ? '' : String(value);
}

/**
 * Lê o que a pessoa digitou em De ou Para e devolve o valor do keyframe.
 *
 * Exemplos:
 *   parseEndpoint('alpha', '0')         // 0
 *   parseEndpoint('offset', '10, -5')   // [10, -5]
 *   parseEndpoint('size', '50%, 20')    // ['50%', 20]
 *   parseEndpoint('size', '100% - 10px, 12') // ['100% - 10px', 12]
 *
 * Avisos:
 *   - Aceita vírgula, ponto e vírgula ou espaço entre componentes; vírgula decimal não é aceita.
 *   - Com vírgula ou ponto e vírgula, o espaço não separa: a soma '5% + 2px' fica num componente só.
 *   - Lança erro com a explicação quando a quantidade ou a faixa não servem para o tipo.
 *
 * @param {string} type anim_type
 * @param {string} text texto do campo
 * @param {string} label nome do campo, para a mensagem de erro
 * @returns {number | (number|string)[]}
 */
export function parseEndpoint(type, text, label = 'Valor') {
  const parts = endpointComponents(String(text)).map(part =>
    /^-?\d+(?:\.\d+)?$/.test(part) ? Number(part) : part,
  );
  const count = components[type];
  if (!count) throw Error(type + ' não tem De e Para.');
  const value = count === 1 ? parts[0] : parts;
  if (!parts.length || (count === 1 && parts.length !== 1))
    throw Error(label + ': informe ' + (count === 1 ? 'um número' : count + ' números') + '.');
  try {
    validatePoints(type, [
      { time: 0, value },
      { time: 1, value },
    ]);
  } catch (error) {
    throw Error(label + ': ' + error.message);
  }
  return value;
}

// Separa os componentes do texto. Com vírgula ou ponto e vírgula, só eles separam, e uma soma com
// espaços ('100% - 10px, 12') fica inteira. Sem eles, o espaço separa, mas um + ou - solto ou no fim
// do termo junta o termo seguinte quando a soma é uma medida que parseDimension lê ('100% - 10px 12').
function endpointComponents(text) {
  if (/[;,]/.test(text))
    return text
      .split(/[;,]/)
      .map(part => part.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
  const parts = [];
  for (const token of text.split(/\s+/).filter(Boolean)) {
    const previous = parts[parts.length - 1];
    if (previous !== undefined && (/^[+-]$/.test(token) || /[+-]$/.test(previous))) {
      const joined = previous + ' ' + token;
      if (/[+-]$/.test(joined) || parseDimension(joined)) {
        parts[parts.length - 1] = joined;
        continue;
      }
    }
    parts.push(token);
  }
  return parts;
}

/**
 * Valores iniciais de De e Para. Partem do valor atual do controle; opacidade começa em 0 para que
 * a animação criada sem preset já mostre um fade, em vez de ir de 1 para 1.
 *
 * Exemplos:
 *   defaultEndpoints('alpha', 1)        // { from: 0, to: 1 }
 *   defaultEndpoints('offset', [10, 0]) // { from: [10, 0], to: [10, 0] }
 *
 * @param {string} type anim_type
 * @param {unknown} base valor atual do controle já como keyframe (ou undefined)
 * @param {{ from: unknown, to: unknown }} fallback valores padrão do tipo
 * @returns {{ from: unknown, to: unknown }}
 */
export function defaultEndpoints(type, base, fallback) {
  if (type === 'alpha') return { from: 0, to: typeof base === 'number' && base > 0 ? base : 1 };
  if (base === undefined) return fallback;
  return { from: structuredClone(base), to: structuredClone(base) };
}
