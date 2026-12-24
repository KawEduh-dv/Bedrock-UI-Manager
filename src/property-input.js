import { parseDimension } from './dimension.js';

/**
 * Leitura do que a pessoa digita nos eixos de vetores do Inspector e em Adicionar propriedade.
 * Valor válido volta pronto para gravar; inválido lança Error com a mensagem para a pessoa,
 * e nada é gravado.
 *
 * Exemplo: um eixo de size.
 *   parseAxis('size', '12,5'); // 12.5 (vírgula decimal vira ponto)
 *   parseAxis('size', '100% - 4px'); // '100% - 4px' (medida guardada como texto)
 *
 * Exemplo: recusa com explicação.
 *   parseAxis('offset', 'abc'); // Error(inputMessages.dimension)
 *   parseAxis('grid_position', '-1'); // Error(inputMessages.integer0)
 *
 * Avisos:
 * - Valor dinâmico (`$`, `#`, `@`, expressão entre parênteses) passa como está (D11).
 * - Propriedade fora de `axisRules` volta sem conferência: a regra vale só onde o formato é
 *   conhecido.
 * - As mensagens são frases fixas para que a tradução em src/i18n/app.en.json as encontre.
 */
export const inputMessages = {
  dimension:
    'Medida inválida. Use pixels (12 ou 12px), porcentagem (50%, 100%c, 50%x) ou uma soma como 100% - 4px.',
  negativeSize: 'Tamanho não pode ser negativo.',
  emptyAxis: 'Eixo vazio. Preencha os dois eixos; para apagar a propriedade, use Remover override.',
  number: 'Use um número, com ponto ou vírgula decimal.',
  integer0: 'Use um número inteiro a partir de 0.',
  integer1: 'Use um número inteiro a partir de 1.',
  fillOffset: 'fill não vale como deslocamento. Use pixels ou porcentagem.',
};

const size = { kind: 'dimension', keywords: ['default', 'fill'], min: 0 };
export const axisRules = {
  size,
  min_size: size,
  max_size: size,
  offset: { kind: 'dimension', keywords: [] },
  uv: { kind: 'number' },
  uv_size: { kind: 'number' },
  grid_dimensions: { kind: 'integer', min: 1 },
  grid_position: { kind: 'integer', min: 0 },
};

const dynamic = text => /^[#$(@]/.test(text);
const decimal = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

/** Troca a vírgula decimal por ponto (`12,5` vira `12.5`), como se digita em pt-BR. */
export function decimalText(text) {
  return String(text)
    .trim()
    .replace(/(\d),(\d)/g, '$1.$2');
}

/** Número decimal simples, com ponto ou vírgula. Hexadecimal, expoente e Infinity não contam. */
export function parseDecimal(text) {
  const clean = decimalText(text);
  return decimal.test(clean) ? Number(clean) : undefined;
}

function checkNumber(rule, value) {
  if (!Number.isFinite(value)) throw Error(inputMessages.number);
  if (rule.kind === 'integer' && (!Number.isInteger(value) || value < rule.min))
    throw Error(rule.min ? inputMessages.integer1 : inputMessages.integer0);
  if (rule.min === 0 && rule.kind === 'dimension' && value < 0) throw Error(inputMessages.negativeSize);
  return value;
}

export function parseAxis(property, value) {
  const rule = axisRules[property];
  if (!rule) return value;
  if (typeof value === 'number') return checkNumber(rule, value);
  if (typeof value !== 'string')
    throw Error(rule.kind === 'dimension' ? inputMessages.dimension : inputMessages.number);
  const text = value.trim();
  if (!text) throw Error(inputMessages.emptyAxis);
  if (dynamic(text)) return value;
  const number = parseDecimal(text);
  if (number !== undefined) return checkNumber(rule, number);
  if (rule.kind === 'integer') throw Error(rule.min ? inputMessages.integer1 : inputMessages.integer0);
  if (rule.kind !== 'dimension') throw Error(inputMessages.number);
  if (rule.keywords.includes(text)) return text;
  const normalized = decimalText(text),
    syntax = parseDimension(normalized);
  if (!syntax) throw Error(inputMessages.dimension);
  if (syntax.fill && !rule.keywords.includes('fill')) throw Error(inputMessages.fillOffset);
  const [first] = syntax.terms || [];
  if (rule.min === 0 && syntax.terms?.length === 1 && first.unit === 'px' && first.value < 0)
    throw Error(inputMessages.negativeSize);
  return normalized;
}

/**
 * Confere um vetor inteiro. Eixo igual ao de `previous` não é conferido de novo: editar X não
 * pode ser recusado por causa de um Y que veio do arquivo.
 */
export function parseVector(property, value, previous) {
  return value.map((axis, index) =>
    Array.isArray(previous) && previous[index] === axis ? axis : parseAxis(property, axis),
  );
}
