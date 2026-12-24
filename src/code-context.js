import { propertyTokenAt } from './property-documentation.js';
import { findNodeAtOffset, getNodePath } from 'jsonc-parser';
import { referenceTokenAt } from './reference-token.js';
export function controlPathAt(source, pos) {
  const node = source.tree ? findNodeAtOffset(source.tree, pos, true) : null;
  let path = node ? getNodePath(node) : [];
  if (node?.type === 'string' && node.parent?.type === 'property' && node.parent.children[0] === node)
    path = [...getNodePath(node.parent), node.value];
  while (path.length > 1 && !(typeof path.at(-2) === 'number' && path.at(-3) === 'controls')) path.pop();
  return path;
}
export function referenceAt(view, pos) {
  return referenceTokenAt(view, pos)?.reference || null;
}
export function codeContextMenu(event, view, host) {
  event.preventDefault();
  const pos = view.posAtCoords({ x: event.clientX, y: event.clientY }) ?? view.state.selection.main.head,
    reference = referenceAt(view, pos),
    source = host.document(),
    node = source.tree ? findNodeAtOffset(source.tree, pos, true) : null;
  let path = node ? getNodePath(node) : [];
  while (path.length > 1 && !(typeof path.at(-2) === 'number' && path.at(-3) === 'controls')) path.pop();
  const menu = document.createElement('div');
  menu.className = 'canvas-context';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Menu do editor JSON');
  const button = (label, run) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.setAttribute('role', 'menuitem');
    b.onclick = async () => {
      try {
        menu.remove();
        await run();
      } catch (e) {
        host.error(e.message);
      }
    };
    menu.append(b);
    return b;
  };
  const selected = () => view.state.selection.main,
    selectionText = () => view.state.sliceDoc(selected().from, selected().to);
  button('Copiar', () => navigator.clipboard.writeText(selectionText()));
  button('Recortar', async () => {
    await navigator.clipboard.writeText(selectionText());
    view.dispatch({ changes: { from: selected().from, to: selected().to, insert: '' } });
    view.focus();
  });
  button('Colar', async () => {
    view.dispatch(view.state.replaceSelection(await navigator.clipboard.readText()));
    view.focus();
  });
  button('Desfazer', host.undo);
  button('Refazer', host.redo);
  button('Formatar JSON · Alt+Shift+F', host.format);
  if (host.suggest) button('Sugerir código · Ctrl+Espaço', host.suggest);
  const propertyPath = node ? getNodePath(node) : [],
    property =
      propertyTokenAt(view.state, pos, source.tree)?.name ||
      [...propertyPath].reverse().find(part => typeof part === 'string' && /^[a-z_]+$/.test(part)) ||
      '';
  if (host.offlineReference) button('Abrir referência offline', () => host.offlineReference(property));
  if (window.studio.documentation)
    button('Abrir documentação desta propriedade', () =>
      host.documentation ? host.documentation(property) : window.studio.documentation(property),
    );
  if (reference?.startsWith('$')) {
    button('Ir para variável · Ctrl+clique', () => host.variable(reference, pos));
    button('Encontrar usos da variável', () => host.variableUses(reference));
    if (host.rename) button('Renomear variável · F2', () => host.rename(pos));
  }
  button('Variáveis e Definições', () => host.variables?.());
  const symbol = host.symbol?.(pos),
    definition = !host.symbol && reference && host.lookup(reference, source.data);
  if (symbol) {
    if (host.rename) button('Renomear símbolo · F2', () => host.rename(pos));
    button('Ir para definição · F12', () => host.navigate(pos, 'definition'));
    button(
      symbol.kind === 'alias-declaration'
        ? 'Encontrar usos desta instância'
        : 'Encontrar todas as referências · Shift+F12',
      () => host.navigate(pos, 'uses'),
    );
  } else
    button('Ir para definição · Ctrl+clique', () => host.open(definition.data, definition.path)).disabled =
      !definition;
  if (host.parent) button('Selecionar controle pai · Ctrl+Alt+↑', host.parent);
  if (host.back) button('Voltar · Alt+←', host.back);
  if (host.forward) button('Avançar · Alt+→', host.forward);
  button('Selecionar controle na prévia / Inspector', () => {
    const instances = host.instances(source, path);
    if (!instances.length)
      throw Error(
        'Nenhuma instância renderizada deste controle. Ative o contexto correspondente em Subinterfaces.',
      );
    if (instances.length === 1) {
      host.select(instances[0]);
      return;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'symbol-browser';
    const title = document.createElement('h2');
    title.textContent = 'Escolha a instância do controle';
    dialog.append(title);
    for (const instance of instances) {
      const b = document.createElement('button');
      b.textContent = (instance.runtimeName || instance.name) + ' · ' + instance.path.join(' / ');
      b.onclick = () => {
        host.select(instance);
        dialog.close();
        dialog.remove();
      };
      dialog.append(b);
    }
    const close = document.createElement('button');
    close.textContent = 'Fechar';
    close.onclick = () => {
      dialog.close();
      dialog.remove();
    };
    dialog.append(close);
    document.body.append(dialog);
    dialog.showModal();
  });
  document.body.append(menu);
  const rect = menu.getBoundingClientRect();
  Object.assign(menu.style, {
    left: Math.max(4, Math.min(event.clientX, innerWidth - rect.width - 4)) + 'px',
    top: Math.max(4, Math.min(event.clientY, innerHeight - rect.height - 4)) + 'px',
  });
  return menu;
}
