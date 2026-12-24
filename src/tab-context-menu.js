// Menu de contexto das abas de documento (UX-17).
//
// O botão direito numa aba fechava o documento na hora. Agora ele abre este menu, e fechar vira uma
// escolha explícita. O menu usa a mesma aparência do menu da prévia (.canvas-context) e devolve o
// elemento para quem chama guardar e fechar junto com os outros menus de contexto.
//
// Exemplo 1, uma aba com arquivo:
//   const menu = tabContextMenu(event, [
//     { label: 'Fechar aba', run: () => closeTab(i) },
//     { label: 'Copiar caminho', run: () => navigator.clipboard.writeText(path) },
//   ]);
// Exemplo 2, item indisponível:
//   tabContextMenu(event, [{ label: 'Copiar caminho', run, disabled: true }]);
//
// Avisos: o menu não fecha sozinho com clique fora; quem chama já trata isso para os menus de
// contexto do aplicativo. Setas para cima e para baixo trocam o item em foco. Esc fecha o menu e
// devolve o foco a quem o abriu (UX-37): por padrão, o elemento do ouvinte (event.currentTarget).
// Quando esse elemento não recebe foco ou é redesenhado, passe returnFocus, uma função que devolve
// o elemento certo na hora do Esc.

export function tabContextMenu(event, items, { label = 'Menu da aba', returnFocus } = {}) {
  event.preventDefault();
  const opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : null,
    focusBack = () => {
      const target = returnFocus ? returnFocus() : opener;
      if (target?.isConnected) target.focus();
    };
  const menu = document.createElement('div');
  menu.className = 'canvas-context tab-context';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', label);
  for (const item of items) {
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.textContent = item.label;
    entry.setAttribute('role', 'menuitem');
    entry.disabled = !!item.disabled;
    entry.onclick = () => {
      menu.remove();
      return item.run();
    };
    menu.append(entry);
  }
  menu.onkeydown = key => {
    if (key.key === 'Escape') {
      key.preventDefault();
      menu.remove();
      focusBack();
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(key.key)) return;
    key.preventDefault();
    const entries = [...menu.querySelectorAll('button:not(:disabled)')],
      at = entries.indexOf(document.activeElement);
    entries[(at + (key.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length]?.focus();
  };
  document.body.append(menu);
  const box = menu.getBoundingClientRect(),
    // Pelo teclado (tecla de menu), o evento vem sem posição do mouse: o menu abre sob a aba.
    anchor = event.clientX || event.clientY ? event : event.target.getBoundingClientRect(),
    x = anchor.clientX ?? anchor.left,
    y = anchor.clientY ?? anchor.bottom;
  Object.assign(menu.style, {
    left: Math.max(4, Math.min(x, innerWidth - box.width - 4)) + 'px',
    top: Math.max(4, Math.min(y, innerHeight - box.height - 4)) + 'px',
  });
  menu.querySelector('button:not(:disabled)')?.focus();
  return menu;
}
