import { shiftedDimension } from './drag.js';
import { parseDimension } from './dimension.js';
import { flowAxes, placementAnchor } from './layout.js';

// Regras dos gestos de mover e redimensionar. O gesto só grava a propriedade e
// o eixo que mudaram, sempre a partir do valor escrito no arquivo (`raw`), nunca
// do valor já avaliado. Valor dinâmico não vira número: o eixo fica travado e o
// gesto explica de onde o valor vem.

// Abaixo disso o arredondamento de shiftedDimension não muda o valor gravado.
const moved = delta => Math.abs(delta) >= 0.005;

// number e relative aceitam somar pixels. keyword vira pixels só no eixo que o
// usuário mudou. dynamic depende de variável, animação, dado do jogo ou expressão.
// relative é toda soma de termos que o parser da prévia lê, com qualquer número de termos (DES-31).
export function axisKind(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? 'number' : 'dynamic';
  if (typeof value !== 'string') return 'dynamic';
  const text = value.replaceAll(' ', '');
  if (text === 'default' || text === 'fill') return 'keyword';
  return parseDimension(value)?.terms ? 'relative' : 'dynamic';
}
const declared = (node, property) => node.raw?.[property] ?? node.value?.[property];
const label = value => (typeof value === 'string' ? value : JSON.stringify(value));
function axisLocks(value) {
  if (value === undefined || value === null) return [null, null];
  if (!Array.isArray(value) || value.length !== 2) return [label(value), label(value)];
  return value.map(item => (axisKind(item) === 'dynamic' ? label(item) : null));
}
// Binding que escreve na propriedade decide o valor: um número gravado ali não teria efeito.
// O alvo segue a mesma regra de resolveBindings.
function propertyLocks(node, property) {
  const target = '#' + property,
    bindings = node.value?.bindings ?? node.raw?.bindings,
    bound =
      Array.isArray(bindings) &&
      bindings.some(b => (b?.target_property_name || b?.binding_name_override || b?.binding_name) === target);
  return bound ? [target, target] : axisLocks(declared(node, property));
}
// No modo definição a gravação vai para a definição. A conta parte do que está escrito
// nela, mesmo que a instância selecionada sobrescreva o valor.
export function nodeAsDefinition(node, definition) {
  if (!definition) return node;
  const raw = { ...node.raw };
  for (const property of ['offset', 'size'])
    if (definition[property] !== undefined) raw[property] = definition[property];
  return { ...node, raw };
}
// Texto do valor que trava cada eixo, ou null quando o eixo está livre.
export function gestureLocks(node) {
  return { offset: propertyLocks(node, 'offset'), size: propertyLocks(node, 'size') };
}
export function selectionLocks(nodes) {
  const merged = { offset: [null, null], size: [null, null] };
  for (const node of nodes)
    gestureLocks(node).offset.forEach((lock, axis) => {
      merged.offset[axis] ??= lock;
    });
  return merged;
}
export const hasLocks = locks => [...locks.offset, ...locks.size].some(Boolean);

const lockMessages = {
  offset: {
    animation: 'A posição vem de uma animação e não foi alterada. Edite os keyframes dessa animação.',
    variable: 'A posição vem de uma variável e não foi alterada. Edite a variável no Inspector.',
    binding:
      'A posição vem de um dado do jogo e não foi alterada. Use Simular # / $ para testar outro valor.',
    expression: 'A posição vem de uma expressão e não foi alterada. Edite a expressão no Inspector.',
  },
  size: {
    animation: 'O tamanho vem de uma animação e não foi alterado. Edite os keyframes dessa animação.',
    variable: 'O tamanho vem de uma variável e não foi alterado. Edite a variável no Inspector.',
    binding:
      'O tamanho vem de um dado do jogo e não foi alterado. Use Simular # / $ para testar outro valor.',
    expression: 'O tamanho vem de uma expressão e não foi alterado. Edite a expressão no Inspector.',
  },
};
const lockKind = value =>
  value.startsWith('@')
    ? 'animation'
    : value.startsWith('$')
      ? 'variable'
      : value.startsWith('#')
        ? 'binding'
        : 'expression';
// O valor vai depois de " · " porque o dicionário de idiomas traduz a frase fixa.
export const gestureLockMessage = (property, value) =>
  lockMessages[property][lockKind(value)] + ' · ' + value;

// A base mudou, mas quem manda enquanto a animação roda são os keyframes dela.
const baseMessages = {
  offset: 'A posição base mudou e a animação continua igual. Para mudar o movimento, edite os keyframes.',
  size: 'O tamanho base mudou e a animação continua igual. Para mudar o movimento, edite os keyframes.',
};
export const animatedBaseMessage = (property, reference) => baseMessages[property] + ' · ' + reference;

// Devolve o retângulo que o gesto pode alcançar. Um eixo travado volta ao
// original, então a prévia já mostra o que será gravado ao soltar.
// No eixo em que stack ou grid decide a posição, redimensionar não move o controle: ele cresce
// a partir do início do espaço dele, como o motor o põe ao soltar (INS-005).
export function constrainGesture(node, rect, locks) {
  const factor = placementAnchor(node),
    flow = flowAxes(node),
    limited = { ...rect };
  let blocked = null;
  for (const [axis, position, length] of [
    [0, 'x', 'w'],
    [1, 'y', 'h'],
  ]) {
    const grow = rect[length] - node[length];
    if (flow[axis] && moved(grow)) limited[position] = node[position];
    const shift = limited[position] - node[position] + grow * factor[axis],
      lock = moved(grow) && locks.size[axis] ? ['size', locks.size[axis]] : null,
      hold = lock || (moved(shift) && locks.offset[axis] ? ['offset', locks.offset[axis]] : null);
    if (!hold) continue;
    limited[position] = node[position];
    limited[length] = node[length];
    blocked ??= { property: hold[0], value: hold[1] };
  }
  return { rect: limited, blocked };
}
// Soma dos termos em pixels da medida escrita; palavra-chave e medida não lida usam o valor calculado.
function pixelTerm(value, current) {
  const terms = parseDimension(value)?.terms;
  return terms ? terms.reduce((sum, part) => sum + (part.unit === 'px' ? part.value : 0), 0) : current;
}
// Com pixels inteiros (D77), o termo em pixels gravado é arredondado: em zoom diferente de 100%
// o ponteiro anda em frações de pixel da tela do jogo, e o arquivo ganharia 13.37 (DES-27).
function shiftAxes(property, base, delta, current, locks, wholePixels) {
  return base.map((value, axis) => {
    if (!moved(delta[axis])) return value;
    if (locks[axis]) throw Error(gestureLockMessage(property, locks[axis]));
    const before = pixelTerm(value, current[axis]),
      step = wholePixels ? Math.round(before + delta[axis]) - before : delta[axis];
    return moved(step) ? shiftedDimension(value, step, current[axis]) : value;
  });
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// `size` ausente usa o padrão que o motor aplicou ao tipo do controle.
function declaredSize(node) {
  const size = declared(node, 'size');
  return Array.isArray(size) ? size : node.sizeSpec || ['default', 'default'];
}
const fixedPixels = value =>
  typeof value === 'number' || /^-?\d+(?:\.\d+)?px$/.test(String(value).replaceAll(' ', ''));
// A trava automática de proporção da imagem muda os dois eixos. Só vale com os dois em
// pixels fixos: percentual, fill e default do eixo não mexido não podem virar número.
export const allowsAutomaticRatio = (node, locks) =>
  !hasLocks(locks) && declaredSize(node).every(fixedPixels);
function declaredOffset(node) {
  const offset = declared(node, 'offset');
  return Array.isArray(offset) ? offset : [0, 0];
}
// Propriedades que o gesto realmente mudou. Sem mudança, o objeto volta vazio.
// wholePixels arredonda o termo em pixels gravado (opção "pixels inteiros" de Guias e encaixe).
export function gestureProperties(node, rect, handle = null, { wholePixels = false } = {}) {
  const factor = placementAnchor(node),
    locks = gestureLocks(node),
    grow = [rect.w - node.w, rect.h - node.h],
    shift = [rect.x - node.x + grow[0] * factor[0], rect.y - node.y + grow[1] * factor[1]],
    properties = {};
  if (shift.some(moved)) {
    const base = declaredOffset(node),
      offset = shiftAxes('offset', base, shift, [0, 0], locks.offset, wholePixels);
    if (!same(offset, base)) properties.offset = offset;
  }
  if (handle && grow.some(moved)) {
    const base = declaredSize(node),
      size = shiftAxes('size', base, grow, [node.w, node.h], locks.size, wholePixels);
    if (!same(size, base)) properties.size = size;
  }
  return properties;
}
// Campo numérico do Inspector: grava o eixo pedido e mantém o outro como está.
export function sizeWithAxis(node, axis, pixels) {
  const lock = gestureLocks(node).size[axis];
  if (lock) throw Error(gestureLockMessage('size', lock));
  const size = [...declaredSize(node)];
  size[axis] = pixels;
  return size;
}
// Troca de pai: o eixo dinâmico segue como foi escrito e só os outros usam o valor calculado.
export function sizeKeepingDynamic(node, computed) {
  const locks = gestureLocks(node).size,
    size = declared(node, 'size');
  if (!locks.some(Boolean)) return computed;
  return Array.isArray(size) && size.length === 2
    ? computed.map((value, axis) => (locks[axis] ? size[axis] : value))
    : size;
}
