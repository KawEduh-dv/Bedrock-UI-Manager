import { connectionKinds, connectionEvents, planConnection } from './connection-plan.js';
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
const button = (text, run) => {
  const node = el('button', text);
  node.type = 'button';
  node.onclick = run;
  return node;
};
export function connectionDialog(host, source) {
  const owner = host.document(),
    revision = owner.revision,
    dialog = el('dialog');
  dialog.className = 'studio-tool connection-editor';
  dialog.setAttribute('aria-label', 'Nova conexão');
  const title = el('h2', 'Nova conexão'),
    origin = el('p', 'Origem: ' + source.runtimeName),
    kind = el('select'),
    animation = el('select'),
    tree = el('div'),
    classification = el('p'),
    message = el('p'),
    code = el('pre'),
    apply = button('Aplicar conexão', () => {
      try {
        if (host.document() !== owner || owner.revision !== revision)
          throw Error('O documento mudou. Reabra a conexão para revisar as alterações.');
        const fresh = host.scene().items,
          plan = planConnection({
            source: fresh.find(n => n.key === source.key),
            target: fresh.find(n => n.key === target?.key),
            kind: kind.value,
            reference: animation.value,
            items: fresh,
            registry: host.registry,
          });
        if (!plan.canApply) throw Error(plan.message);
        host.apply(target, plan.properties);
        dialog.close();
        dialog.remove();
      } catch (error) {
        message.textContent = error.message;
      }
    });
  kind.setAttribute('aria-label', 'Evento ou estado');
  for (const [value, label] of Object.entries(connectionKinds)) kind.append(new Option(label, value));
  animation.setAttribute('aria-label', 'Animação de destino');
  for (const reference of host.catalog().animations)
    animation.append(new Option('@' + reference, '@' + reference));
  tree.setAttribute('role', 'tree');
  tree.setAttribute('aria-label', 'Hierarquia de destinos');
  tree.className = 'connection-targets';
  classification.setAttribute('role', 'status');
  let target;
  const refresh = () => {
    animation.hidden = kind.value !== 'animation';
    const plan = planConnection({
      source,
      target,
      kind: kind.value,
      reference: animation.value,
      items: host.scene().items,
      registry: host.registry,
    });
    classification.textContent = plan.classification;
    message.textContent = plan.message;
    code.textContent = plan.properties ? JSON.stringify(plan.properties, null, 2) : '';
    apply.disabled = !plan.canApply;
    for (const row of tree.children)
      row.setAttribute('aria-selected', String(row.dataset.key === target?.key));
  };
  for (const item of host.scene().items) {
    const row = button(item.runtimeName + ' · ' + item.value.type + (item.hidden ? ' (oculto)' : ''), () => {
      target = item;
      refresh();
      host.highlight?.(item);
    });
    row.setAttribute('role', 'treeitem');
    row.setAttribute('aria-level', String(Math.max(1, item.depth + 1)));
    row.dataset.key = item.key;
    row.style.marginLeft = Math.max(0, item.depth) * 12 + 'px';
    tree.append(row);
  }
  kind.onchange = animation.onchange = refresh;
  dialog.append(
    title,
    origin,
    el(
      'p',
      'Eventos de entrada configurados: ' +
        (connectionEvents(source, host.scene().items).join(', ') || 'nenhum'),
    ),
    kind,
    animation,
    el('h3', 'Escolha o controle de destino'),
    tree,
    classification,
    message,
    code,
    apply,
    button('Cancelar', () => {
      dialog.close();
      dialog.remove();
    }),
  );
  document.body.append(dialog);
  refresh();
  dialog.showModal();
  return dialog;
}
