// Pai de um controle novo (D15) e alvo de clique sem pintura (D16).
// Desenhar, colar e Inserção rápida usam a mesma regra: o selecionado que não é contêiner
// sobe até o contêiner mais próximo, e um retângulo que começa fora do contêiner
// escolhido vai para o menor contêiner sob o ponteiro.

// Tipos que existem para agrupar filhos. Botão, imagem e texto têm `controls` no formato,
// mas o filho desenhado dentro deles vira parte do componente, não um irmão.
export const containerTypes = new Set([
  'panel',
  'stack_panel',
  'grid',
  'input_panel',
  'collection_panel',
  'screen',
]);
export const isContainer = node => containerTypes.has(node?.value?.type);
const inside = (box, point) =>
  !!box && point.x >= box.x && point.y >= box.y && point.x <= box.x + box.w && point.y <= box.y + box.h;
const isRoot = node => !node?.parent?.key;
// O retângulo de `node` contém o de `top` inteiro.
const covers = (node, top) =>
  node.x <= top.x && node.y <= top.y && node.x + node.w >= top.x + top.w && node.y + node.h >= top.y + top.h;

// O próprio controle, se for contêiner, ou o ancestral contêiner mais próximo.
export function containerOf(node) {
  for (let current = node; current?.key; current = current.parent) if (isContainer(current)) return current;
  return null;
}
/**
 * Menor contêiner visível que contém o ponto.
 *
 * Exemplo: `smallestContainerAt(scene.items, { x: 40, y: 30 })` devolve o painel interno
 * em vez do painel que o envolve.
 * Exemplo: `smallestContainerAt(items, point, { root: false })` nunca devolve a raiz, para
 * que o clique em área vazia continue limpando a seleção.
 *
 * Aviso: considera só o retângulo do controle, recortado pelo `clip` do pai; não olha pixels.
 * Aviso: `accept` filtra por contexto de edição; sem ele, qualquer contêiner da cena vale.
 * Aviso: com `root: false`, contêiner que cobre a raiz inteira (o painel de 100% de uma tela)
 * conta como a raiz e também fica de fora (UX-33).
 */
export function smallestContainerAt(items, point, { root = true, accept = () => true } = {}) {
  const roots = root ? [] : items.filter(isRoot);
  let best = null;
  for (const node of items) {
    if (!isContainer(node) || node.editorHidden || node.hidden || node.stateHidden) continue;
    if (!root && (isRoot(node) || roots.some(top => covers(node, top)))) continue;
    if ((node.clip && !inside(node.clip, point)) || !inside(node, point) || !accept(node)) continue;
    const area = node.w * node.h,
      bestArea = best ? best.w * best.h : Infinity;
    if (area < bestArea || (area === bestArea && node.depth > best.depth)) best = node;
  }
  return best;
}
/**
 * Contêiner que recebe o controle novo.
 *
 * Exemplo: com uma imagem selecionada dentro de `painel`, `insertionContainer(items, imagem)`
 * devolve `painel`, e o próximo desenho entra como irmão da imagem.
 * Exemplo: com `painel` selecionado e o ponto inicial fora dele,
 * `insertionContainer(items, painel, ponto)` devolve o menor contêiner sob o ponto.
 *
 * Aviso: sem `point` (colar, Inserção rápida) vale só a subida pela hierarquia.
 * Aviso: sem contêiner nenhum na cadeia, a raiz da composição responde.
 */
export function insertionContainer(items, selected, point, { accept = () => true } = {}) {
  const root = items.find(node => node.depth === 0) || null,
    chosen = containerOf(selected) || root;
  if (!point || !chosen || inside(chosen, point)) return chosen;
  return smallestContainerAt(items, point, { accept }) || root;
}
