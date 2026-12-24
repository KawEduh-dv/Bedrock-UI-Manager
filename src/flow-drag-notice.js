// Aviso do arraste no canvas quando o ponteiro pegou um filho de Stack Panel ou Grid (DES-32).
// Fora da Animação o gesto move o contêiner inteiro, porque ele decide a posição do filho; no
// modo Keyframe o gesto anima só o filho. Sem o aviso, o primeiro arraste parecia mover a coisa
// errada. A frase fixa vem antes de " · " porque o dicionário de idiomas traduz só ela.

const moveText = {
  stack_panel:
    'O Stack Panel decide a posição deste filho: o arraste move o contêiner inteiro. Duplo clique reorganiza os filhos.',
  grid: 'O Grid decide a posição deste filho: o arraste move o contêiner inteiro. Duplo clique reorganiza os filhos.',
};
const keyframeText = {
  stack_panel:
    'Filho de Stack Panel: no modo Keyframe o arraste anima só este filho. Fora da Animação, ele move o contêiner inteiro.',
  grid: 'Filho de Grid: no modo Keyframe o arraste anima só este filho. Fora da Animação, ele move o contêiner inteiro.',
};
const label = node => node.runtimeName || node.name;

/**
 * Texto para a barra de status do arraste, ou '' quando o controle pego não é filho de fluxo.
 *
 * `context` é o layoutContext de resolvePreviewSelectionTarget (src/geometry.js) para o controle
 * sob o ponteiro, e `hit` é esse controle.
 *
 * Exemplo: flowDragNotice(resolvePreviewSelectionTarget(s2).layoutContext, s2)
 *          === 'O Stack Panel decide a posição deste filho: ... · stack › s2'.
 * Exemplo: flowDragNotice(context, s2, { keyframe: true }) começa com 'Filho de Stack Panel: ...'.
 * Aviso: clique no próprio contêiner, ou contêiner de tipo sem texto, devolve ''.
 */
export function flowDragNotice(context, hit, { keyframe = false } = {}) {
  if (!context?.container || !hit || hit.key === context.container.key) return '';
  const text = (keyframe ? keyframeText : moveText)[context.kind];
  return text ? text + ' · ' + label(context.container) + ' › ' + label(context.child) : '';
}
