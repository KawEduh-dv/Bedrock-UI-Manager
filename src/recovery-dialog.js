// Caixa que aparece ao abrir o app quando há rascunhos guardados. Nada volta sozinho nem é
// apagado sem pedido: Decidir depois deixa tudo como está para a próxima abertura.
import { draftGroups } from './recovery.js';
import './recovery-dialog.css';

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const notes = {
  same: 'Reabre no arquivo original. O arquivo só muda quando você salvar.',
  changed:
    'O arquivo original mudou depois deste rascunho. Ele reabre ligado ao arquivo, mas o app não grava por cima sem avisar.',
  missing: 'O arquivo original não foi encontrado. Ao salvar, escolha onde guardar.',
  identical: 'Reabre no arquivo original, que já tem este texto.',
};
function note(draft) {
  if (draft.kind === 'texture')
    return 'Reabre no Editor de texturas. Salve o projeto ou uma cópia no pack para concluir.';
  if (notes[draft.disk]) return notes[draft.disk];
  return draft.origin
    ? 'Não está ligado ao arquivo de origem. Ao salvar, confira onde guardar.'
    : 'Este rascunho ainda não tinha arquivo. Ao salvar, escolha onde guardar.';
}

export function openRecoveryDialog({ drafts, locale, translate, restore, discard, finished }) {
  const dialog = el('dialog', undefined, 'recovery-dialog'),
    list = el('ul'),
    message = el('p', '', 'recovery-dialog-message');
  dialog.setAttribute('aria-label', 'Rascunhos guardados');
  message.setAttribute('role', 'status');
  const formatted = time =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(time));
  let busy = false;
  const buttons = () => dialog.querySelectorAll('button');
  // Uma ação por vez: restaurar abre abas e não pode correr junto com outra.
  const act = async run => {
    if (busy) return;
    busy = true;
    message.textContent = '';
    for (const button of buttons()) button.disabled = true;
    try {
      await run();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      busy = false;
      for (const button of buttons()) button.disabled = false;
    }
  };
  const close = () => {
    dialog.close();
    dialog.remove();
    finished?.();
  };
  const done = row => {
    row.remove();
    if (!list.children.length) close();
  };
  const restoreGroup = async (group, row) => {
    for (const draft of group) await restore(draft);
    done(row);
  };
  const rows = draftGroups(drafts).map(group => {
    const row = el('li'),
      [first] = group,
      place = first.path || first.origin,
      names = group.map(draft => draft.name).join(', ');
    row.dataset.draft = first.id;
    const title = el('strong', names);
    title.dataset.userContent = '';
    row.append(title);
    if (place) {
      const origin = el('span', place, 'recovery-dialog-path');
      origin.dataset.userContent = '';
      row.append(origin);
    }
    row.append(el('span', 'Guardado em ' + formatted(first.time)), el('span', note(first)));
    const actions = el('div', undefined, 'recovery-dialog-actions'),
      restoreButton = el('button', 'Restaurar'),
      discardButton = el('button', 'Descartar');
    restoreButton.type = discardButton.type = 'button';
    restoreButton.setAttribute('aria-label', 'Restaurar rascunho ' + names);
    discardButton.setAttribute('aria-label', 'Descartar rascunho ' + names);
    restoreButton.onclick = () => act(() => restoreGroup(group, row));
    discardButton.onclick = () =>
      act(async () => {
        if (!confirm(translate('Descartar este rascunho? Ele será apagado e não dá para desfazer.'))) return;
        await discard(group.map(draft => draft.id));
        done(row);
      });
    actions.append(restoreButton, discardButton);
    row.append(actions);
    row.restoreGroup = () => restoreGroup(group, row);
    return row;
  });
  list.append(...rows);
  const restoreAll = el('button', 'Restaurar todos'),
    later = el('button', 'Decidir depois'),
    footer = el('div', undefined, 'recovery-dialog-footer');
  restoreAll.type = later.type = 'button';
  restoreAll.className = 'primary';
  restoreAll.onclick = () =>
    act(async () => {
      for (const row of [...list.children]) await row.restoreGroup();
    });
  later.onclick = close;
  footer.append(restoreAll, later);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!busy) close();
  });
  dialog.append(
    el('h2', 'Rascunhos guardados'),
    el(
      'p',
      'Estes rascunhos ficaram guardados neste computador e ainda não foram salvos. Escolha o que fazer com cada um.',
    ),
    list,
    message,
    footer,
  );
  document.body.append(dialog);
  dialog.showModal();
  restoreAll.focus();
  return dialog;
}
