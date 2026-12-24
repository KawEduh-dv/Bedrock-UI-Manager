// Teclado e foco da Hierarquia. A lista é recriada a cada seleção; sem isto o foco caía no body e a
// seta seguinte movia o controle na prévia em vez de andar pela lista.

const rowOf = element => element?.closest?.('.node-row');

/**
 * Guarda qual item da Hierarquia tem o foco, antes de a lista ser recriada.
 *
 * @example
 * const memory = rememberTreeFocus(tree);
 * tree.replaceChildren(...rows);
 * restoreTreeFocus(tree, memory);
 * @example
 * rememberTreeFocus(tree); // null quando o foco está fora da lista
 *
 * Avisos: só reconhece linhas com `data-key`; a linha de instância, sem chave, não volta a ter foco.
 * Chame antes de `replaceChildren`, porque depois o foco já foi para o body.
 * @param {HTMLElement} tree
 * @returns {{key: string, part: string} | null}
 */
export function rememberTreeFocus(tree) {
  const active = tree.ownerDocument.activeElement,
    row = tree.contains(active) ? rowOf(active) : null;
  if (!row?.dataset.key) return null;
  return { key: row.dataset.key, part: active.classList.contains('fold') ? 'fold' : 'select-node' };
}

/**
 * Devolve o foco ao mesmo item depois de a lista ser recriada.
 *
 * @example
 * restoreTreeFocus(tree, { key: '["main"]', part: 'select-node' });
 * @example
 * restoreTreeFocus(tree, null); // não faz nada
 *
 * Avisos: se o item sumiu (filtro ou exclusão), o foco vai para o item selecionado ou para o primeiro,
 * para continuar na lista. Não rola a página.
 * @param {HTMLElement} tree
 * @param {{key: string, part: string} | null} memory
 */
export function restoreTreeFocus(tree, memory) {
  if (!memory) return;
  const rows = [...tree.querySelectorAll('.node-row')],
    row = rows.find(r => r.dataset.key === memory.key) || tree.querySelector('.node-row.active') || rows[0];
  const target =
    row?.querySelector('.' + memory.part + ':not([tabindex="-1"])') || row?.querySelector('.select-node');
  target?.focus({ preventScroll: true });
}

/**
 * Setas na Hierarquia: cima e baixo andam pelos itens, direita expande ou desce para o filho,
 * esquerda recolhe ou sobe para o pai, Home e End vão ao primeiro e ao último. Enter seleciona,
 * porque o item é um botão.
 *
 * @example
 * tree.addEventListener('keydown', event => treeKeyDown(event, tree));
 * @example
 * // Num item recolhido com filhos, ArrowRight expande; no seguinte, desce para o primeiro filho.
 *
 * Avisos: só age quando o foco está num item da lista e sem Ctrl, Alt ou Shift. Expandir e recolher
 * usam o clique do próprio botão de dobrar, então a lista é recriada e o foco volta pelo
 * restoreTreeFocus.
 * @param {KeyboardEvent} event
 * @param {HTMLElement} tree
 * @returns {boolean} true quando a tecla foi tratada
 */
export function treeKeyDown(event, tree) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return false;
  const row = rowOf(event.target);
  if (!row || !tree.contains(row)) return false;
  const rows = [...tree.querySelectorAll('.node-row')].filter(r => r.querySelector('.select-node')),
    index = rows.indexOf(row),
    depth = Number(row.dataset.depth || 0),
    fold = row.querySelector('.fold[aria-expanded]'),
    focusRow = r => r?.querySelector('.select-node')?.focus({ preventScroll: true });
  let handled = true;
  if (event.key === 'ArrowDown') focusRow(rows[index + 1]);
  else if (event.key === 'ArrowUp') focusRow(rows[index - 1]);
  else if (event.key === 'Home') focusRow(rows[0]);
  else if (event.key === 'End') focusRow(rows.at(-1));
  else if (event.key === 'ArrowRight') {
    if (fold?.getAttribute('aria-expanded') === 'false') fold.click();
    else if (fold && Number(rows[index + 1]?.dataset.depth) > depth) focusRow(rows[index + 1]);
  } else if (event.key === 'ArrowLeft') {
    if (fold?.getAttribute('aria-expanded') === 'true') fold.click();
    else focusRow(rows.slice(0, index).findLast(r => Number(r.dataset.depth) < depth));
  } else handled = false;
  if (handled) event.preventDefault();
  return handled;
}
