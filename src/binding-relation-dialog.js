import { commandIcon } from './workspace-chrome.js';
import { identifier } from './expression.js';
import { bindingRelationProperties } from './binding-relation.js';

export function bindingRelationDialog(host, edge) {
  const owner = host.document(),
    revision = owner.revision,
    signature = host.structureRevision?.(),
    dialog = document.createElement('dialog');
  dialog.className = 'studio-tool animation-event-dialog';
  dialog.ariaLabel = 'Editar vínculo de dados';
  // Scene.raw is the merged template value, not the local declaration. Read
  // the document explicitly so editing cannot silently flatten inheritance.
  const localTarget = node => ({ ...node, raw: host.localControl(node) });
  const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    },
    status = el('p');
  status.role = 'status';
  const field = (label, input) => {
    const wrap = el('label', label);
    input.ariaLabel = label;
    wrap.append(input);
    return wrap;
  };
  const source = el('select'),
    search = el('input'),
    expression = el('input'),
    destination = el('input');
  search.type = 'search';
  search.ariaLabel = search.placeholder = 'Buscar origem do binding';
  expression.value = edge.binding.source_property_name || '';
  destination.value = edge.binding.target_property_name || '';
  const rawName = identifier(edge.binding.source_control_name, edge.target.vars || {});
  let chosen = rawName;
  const sources = () =>
    host.scene().items.filter(node => (node.runtimeName || node.name.split('@')[0]) === source.value);
  const filter = () => {
    chosen = source.value || chosen;
    source.replaceChildren();
    const names = new Map();
    for (const node of host.scene().items) {
      const name = node.runtimeName || node.name.split('@')[0];
      names.set(name, (names.get(name) || 0) + 1);
    }
    if (chosen && !names.has(chosen)) names.set(chosen, 0);
    for (const [name, count] of names)
      if (name.toLocaleLowerCase().includes(search.value.toLocaleLowerCase())) {
        const option = new Option(
          name + (count === 1 ? '' : count ? ' · ' + count + ' candidatos' : ' · origem indisponível'),
          name,
        );
        source.add(option);
      }
    if ([...source.options].some(option => option.value === chosen)) source.value = chosen;
  };
  search.oninput = filter;
  const action = (label, icon, run) => {
    const button = el('button');
    button.type = 'button';
    button.title = button.ariaLabel = label;
    button.append(commandIcon(icon));
    button.onclick = () => {
      try {
        run();
      } catch (error) {
        status.textContent = error.message;
      }
    };
    return button;
  };
  const apply = (remove = false) => {
    if (host.document() !== owner || owner.revision !== revision || host.structureRevision?.() !== signature)
      throw Error('A composição mudou. Reabra esta relação para revisar.');
    const current = host.scene().items.find(node => node.key === edge.target.key);
    if (!current) throw Error('Destino indisponível na composição.');
    if (!remove && sources().length !== 1)
      throw Error(
        'A origem precisa ter um único candidato resolvido nesta composição. Abra a origem para revisar nomes e escopo.',
      );
    const changes = {
      source_control_name: source.value,
      source_property_name: expression.value,
      target_property_name: destination.value,
    };
    const properties = bindingRelationProperties(
      localTarget(current),
      edge.bindingIndex,
      edge.binding,
      changes,
      { remove },
    );
    host.writeBinding(current, properties);
    dialog.close();
    host.updated?.();
  };
  const footer = el('footer'),
    save = action('Aplicar alteração do binding', 'apply', () => apply()),
    remove = action('Remover somente este binding', 'trash', () => apply(true));
  footer.append(save, remove);
  try {
    bindingRelationProperties(localTarget(edge.target), edge.bindingIndex, edge.binding, {});
  } catch (error) {
    status.textContent = error.message;
    save.disabled = remove.disabled = true;
    source.disabled = expression.disabled = destination.disabled = true;
    if (host.origin)
      footer.append(
        action('Abrir origem do binding', 'file', () => {
          dialog.close();
          host.origin(edge.target);
        }),
      );
  }
  footer.append(action('Cancelar edição do binding', 'close', () => dialog.close()));
  dialog.append(
    el('h2', 'Editar vínculo de dados'),
    el('p', 'Destino: ' + (edge.target.runtimeName || edge.target.name)),
    search,
    field('Controle de origem do binding', source),
    field('Expressão da origem', expression),
    field('Propriedade afetada', destination),
    el(
      'p',
      'Apenas esta relação local será alterada. Expressões e campos adicionais dos outros bindings serão preservados. O escopo e a propriedade precisam funcionar na tela real do Minecraft.',
    ),
    status,
    footer,
  );
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  filter();
  dialog.showModal();
  return dialog;
}
