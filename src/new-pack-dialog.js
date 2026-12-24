import { packFolderName, uiName } from '../new-pack.mjs';

const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
const field = (label, value = '') => {
  const row = node('label'),
    input = node('input');
  row.className = 'field';
  input.value = value;
  row.append(node('span', label), input);
  return { row, input };
};
// Pede o que falta para criar o pack. host: chooseFolder() devolve a pasta, reserved(ui) devolve o motivo
// para recusar o nome da UI, e create(valores) cria e abre o pack.
export function openNewPackDialog(host) {
  const dialog = node('dialog'),
    name = field('Nome do pack'),
    description = field('Descrição'),
    ui = field('Nome da primeira UI', 'minha_tela'),
    destination = node('p'),
    problem = node('p'),
    actions = node('div'),
    choose = node('button', 'Escolher pasta'),
    cancel = node('button', 'Cancelar'),
    create = node('button', 'Criar pack');
  let parent = null;
  dialog.className = 'studio-tool new-pack-dialog';
  dialog.setAttribute('aria-label', 'Novo pack');
  destination.className = 'new-pack-destination';
  destination.setAttribute('data-user-content', 'true');
  problem.className = 'new-pack-problem';
  problem.setAttribute('role', 'alert');
  actions.className = 'new-pack-actions';
  create.className = 'primary';
  for (const button of [choose, cancel, create]) button.type = 'button';
  const show = () => {
    const separator = parent?.includes('\\') ? '\\' : '/';
    destination.textContent = parent
      ? parent + separator + packFolderName(name.input.value)
      : host.t('Nenhuma pasta escolhida.');
  };
  const refuse = (message, input) => {
    problem.textContent = message;
    input?.focus();
  };
  name.input.oninput = show;
  choose.onclick = async () => {
    try {
      parent = (await host.chooseFolder()) ?? parent;
      problem.textContent = '';
      show();
    } catch (error) {
      refuse(error.message);
    }
  };
  cancel.onclick = () => dialog.close();
  create.onclick = async () => {
    if (!name.input.value.trim()) return refuse('Dê um nome ao pack.', name.input);
    if (!parent) return refuse('Escolha a pasta onde o pack será criado.', choose);
    const reserved = host.reserved(uiName(ui.input.value));
    if (reserved) return refuse(reserved, ui.input);
    problem.textContent = '';
    create.disabled = true;
    try {
      await host.create({
        parent,
        name: name.input.value,
        description: description.input.value,
        ui: ui.input.value,
      });
      dialog.close();
    } catch (error) {
      refuse(error.message);
    } finally {
      create.disabled = false;
    }
  };
  actions.append(cancel, create);
  dialog.append(
    node('h2', 'Novo pack'),
    node(
      'p',
      'Cria a pasta do pack com manifest.json, ui/_ui_defs.json, as pastas ui/ e textures/ui e a primeira UI, já registrada.',
    ),
    name.row,
    description.row,
    ui.row,
    choose,
    destination,
    problem,
    actions,
  );
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  show();
  dialog.showModal();
  name.input.focus();
  return dialog;
}
