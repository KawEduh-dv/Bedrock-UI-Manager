// Gravar um campo do Inspector troca o painel inteiro. O Tab que confirmou o valor precisa
// chegar ao campo seguinte do painel novo, e não ao corpo da página (INS-015).
const focusable =
  'input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),[tabindex]:not([tabindex="-1"])';
const visible = element => element.getClientRects().length > 0;
const fields = root => [...root.querySelectorAll(focusable)].filter(visible);
// O mesmo campo no painel novo: pela chave do editor, pelo nome acessível ou pela posição.
const describe = (root, element) => {
  const list = fields(root),
    label = element.getAttribute('aria-label') || '';
  return {
    key: element.dataset.editorKey || '',
    label,
    nth: label ? list.filter(other => other.getAttribute('aria-label') === label).indexOf(element) : -1,
    index: list.indexOf(element),
  };
};

/**
 * Descreve o campo que o Tab alcançaria a partir de `from`, para achá-lo depois que o painel
 * for desenhado de novo. Devolve null quando o Tab sairia do painel.
 *
 * Exemplo: no keydown de Tab num campo com edição pendente.
 *   const next = tabTarget(inspector, event.target, event.shiftKey);
 */
export function tabTarget(root, from, backwards = false) {
  const list = fields(root),
    next = list[list.indexOf(from) + (backwards ? -1 : 1)];
  return next ? describe(root, next) : null;
}

/**
 * Foca no painel atual o campo descrito por `tabTarget`. Devolve true se achou.
 *
 * Exemplo: depois de confirmar o valor.
 *   focusTarget(inspector, next);
 */
export function focusTarget(root, target) {
  const list = fields(root),
    element =
      (target.key && list.find(item => item.dataset.editorKey === target.key)) ||
      (target.label &&
        list.filter(item => item.getAttribute('aria-label') === target.label)[Math.max(0, target.nth)]) ||
      list[target.index];
  if (!element) return false;
  element.focus({ preventScroll: false });
  if (element.select && ['text', 'search', 'number', ''].includes(element.type ?? '')) element.select();
  return true;
}
