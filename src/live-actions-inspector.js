import { commandIcon } from './workspace-chrome.js';
import { propertyEnums } from './ui-schema.js';
import { actionMapping } from './actions.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
export function editActionRow(rows, index, property, value, kind) {
  if (!Array.isArray(rows) || !rows[index] || typeof rows[index] !== 'object' || Array.isArray(rows[index]))
    throw Error('Estrutura dinâmica: abra a definição de origem.');
  const keys =
    kind === 'button_mappings'
      ? ['from_button_id', 'to_button_id', 'mapping_type']
      : [
          'binding_type',
          'binding_name',
          'binding_name_override',
          'source_property_name',
          'target_property_name',
          'source_control_name',
          'binding_collection_name',
          'binding_condition',
        ];
  if (!keys.includes(property)) throw Error('Campo incompatível.');
  const next = structuredClone(rows);
  next[index][property] = value;
  if (kind === 'button_mappings')
    actionMapping(next[index].from_button_id, next[index].to_button_id, next[index].mapping_type);
  if (property === 'binding_type' && !propertyEnums.binding_type.includes(value))
    throw Error('Tipo de binding inválido.');
  return next;
}
export function liveActionsInspector(host, node) {
  const section = el('details');
  section.className = 'ins-group live-actions-inspector';
  section.dataset.inspectorGroup = 'live-actions';
  const summary = el('summary', 'Interações e dados');
  summary.title =
    'Edite eventos e bindings no Inspector. Handlers externos precisam existir no Minecraft ou no add-on.';
  section.append(summary);
  const tools = el('div');
  tools.className = 'live-action-tools';
  tools.setAttribute('role', 'toolbar');
  tools.ariaLabel = 'Ações do controle';
  const action = (label, icon, run) => {
      const b = el('button');
      b.type = 'button';
      b.title = b.ariaLabel = label;
      b.append(commandIcon(icon));
      b.onclick = () => {
        try {
          const result = run();
          result?.catch?.(e => (status.textContent = e.message));
        } catch (e) {
          status.textContent = e.message;
        }
      };
      return b;
    },
    status = el('p');
  status.setAttribute('role', 'status');
  tools.append(
    action('Adicionar ação', 'new', () => (host.guided ? host.guided(node) : host.advanced(node))),
    action('Configurar novas ações e bindings', 'settings', () => host.advanced(node)),
    action('Conectar controle a outro elemento', 'button', () => host.connect(node)),
    action('Ativar controle na simulação', 'simulate', () => host.activate(node)),
  );
  if (host.debug) tools.append(action('Ver conexões e eventos', 'layers', () => host.debug(node)));
  section.append(tools);
  for (const kind of ['button_mappings', 'bindings']) {
    const raw = node.raw[kind];
    if (raw === undefined) continue;
    const group = el('details'),
      heading = el('summary', kind === 'button_mappings' ? 'Eventos' : 'Bindings');
    group.open = true;
    group.append(heading);
    if (!Array.isArray(raw)) {
      group.append(
        el('p', 'Estrutura dinâmica preservada.'),
        action('Editar origem de ' + kind, 'file', () => host.origin(node, kind)),
      );
      section.append(group);
      continue;
    }
    raw.forEach((row, index) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return;
      const card = el('div');
      card.className = 'live-action-row';
      card.append(el('small', (kind === 'button_mappings' ? 'Evento ' : 'Binding ') + (index + 1)));
      const keys =
        kind === 'button_mappings'
          ? ['from_button_id', 'to_button_id', 'mapping_type']
          : [
              'binding_type',
              'binding_name',
              'binding_name_override',
              'source_property_name',
              'target_property_name',
              'source_control_name',
              'binding_collection_name',
              'binding_condition',
            ].filter(key => Object.hasOwn(row, key));
      for (const key of keys) {
        const choices =
            key === 'mapping_type'
              ? propertyEnums.mapping_type
              : key === 'binding_type'
                ? propertyEnums.binding_type
                : null,
          input = el(choices ? 'select' : 'input');
        input.ariaLabel = key + ' · ' + (index + 1);
        input.title = key;
        input.dataset.editorKey = 'live-action:' + kind + ':' + index + ':' + key;
        if (choices)
          for (const choice of new Set([...choices, row[key]])) input.append(new Option(choice, choice));
        input.value = row[key] ?? '';
        input.onchange = () => {
          try {
            host.apply(node, { [kind]: editActionRow(raw, index, key, input.value, kind) });
          } catch (e) {
            status.textContent = e.message;
          }
        };
        input.onkeydown = e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            input.blur();
          }
        };
        card.append(input);
      }
      card.append(
        action(
          'Remover ' + (kind === 'button_mappings' ? 'evento ' : 'binding ') + (index + 1),
          'trash',
          () => {
            const rows = structuredClone(raw);
            rows.splice(index, 1);
            host.apply(node, { [kind]: rows });
          },
        ),
      );
      group.append(card);
    });
    section.append(group);
  }
  section.append(status);
  return section;
}
