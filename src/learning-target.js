/**
 * Encontra, na tela atual, o elemento visível que corresponde ao alvo de uma lição.
 *
 * As lições apontam para seletores antigos. Vários deles continuam no DOM, mas escondidos:
 * comandos guardados no banco oculto do cabeçalho viram itens de menu (`data-command-for`),
 * blocos movidos deixam no lugar antigo a marca `data-relocated-to` e menus ficam dentro de
 * `<details>` fechados ou em abas (`role=tabpanel`) escondidas. Esta função segue essas pistas,
 * sem lista de exceções por lição.
 *
 * Exemplos:
 *   lessonTarget('#localization')  // { element: item do menu Recursos, menus: [details do menu] }
 *   lessonTarget('#templates')     // { element: details "Inserção rápida", menus: [menu Ferramentas, ...] }
 *
 * Avisos:
 *   - Só lê o DOM; abrir os menus devolvidos fica com `revealLessonTarget`.
 *   - Alvo que só existe num contexto (por exemplo, um controle selecionado) volta com element null.
 *   - Um elemento visível no lugar original é devolvido como está, sem trocar pelo equivalente.
 * @param {string} selector seletor CSS do alvo da lição
 * @param {ParentNode} [root]
 * @returns {{ element: Element | null, menus: HTMLDetailsElement[], tabs: HTMLElement[] }}
 */
export function lessonTarget(selector, root = document) {
  let element = selector ? root.querySelector(selector) : null;
  if (!element) return { element: null, menus: [], tabs: [] };
  if (!shown(element)) {
    const relocated = element.dataset?.relocatedTo && root.querySelector(element.dataset.relocatedTo);
    if (relocated) element = relocated;
  }
  if (!shown(element) && element.id) {
    const proxy = [...root.querySelectorAll('[data-command-for]')].find(
      node => node.dataset.commandFor === element.id,
    );
    if (proxy) element = proxy;
  }
  const menus = [],
    tabs = [];
  if (element.tagName === 'DETAILS' && !element.open) menus.push(element);
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.tagName === 'DETAILS' && !node.open) menus.unshift(node);
    if (node.getAttribute?.('role') === 'tabpanel' && node.hidden && node.id) {
      const tab = [...root.querySelectorAll('[aria-controls]')].find(
        item => item.getAttribute('aria-controls') === node.id,
      );
      if (tab) tabs.unshift(tab);
    }
  }
  return { element, menus, tabs };
}

/**
 * Abre os menus e as abas que escondem o alvo e devolve o elemento a destacar.
 *
 * Exemplos:
 *   revealLessonTarget('#addon-scenarios') // abre Ferramentas e devolve o item do menu
 *   revealLessonTarget('#canvas')          // nada a abrir; devolve o próprio canvas
 *
 * Avisos:
 *   - Abre `<details>` e clica na aba dona do painel; painéis recolhidos do layout continuam com o host (`reveal`).
 *   - Abrir um menu pode fechar outro do mesmo grupo; chame depois de reabrir os painéis.
 * @param {string} selector
 * @param {ParentNode} [root]
 * @returns {Element | null}
 */
export function revealLessonTarget(selector, root = document) {
  const { element, menus, tabs } = lessonTarget(selector, root);
  for (const menu of menus) menu.open = true;
  for (const tab of tabs) tab.click();
  return element;
}

function shown(element) {
  if (element.closest?.('[hidden]')) return false;
  if (typeof element.checkVisibility === 'function') return element.checkVisibility();
  const rect = element.getBoundingClientRect?.();
  return !!rect && rect.width > 0 && rect.height > 0;
}
