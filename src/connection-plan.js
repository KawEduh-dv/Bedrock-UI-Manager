import { identifier, evaluate } from './expression.js';
import { actionRows } from './actions.js';
import { eventAnimationAttachmentProperties } from './animation-binding.js';

export const connectionKinds = Object.freeze({
  toggle_visible: 'Toggle marcado → visibilidade',
  toggle_enabled: 'Toggle marcado → habilitar controle',
  text: 'Texto do controle → texto de outro label',
  animation: 'Botão pressionado → animação existente',
});
const descendants = (node, items) =>
  items.filter(item => {
    for (let parent = item; parent; parent = parent.parent) if (parent.key === node.key) return true;
    return false;
  });
export function connectionEvents(source, items) {
  const events = new Set();
  for (const node of descendants(source, items))
    for (const row of Array.isArray(node.value?.button_mappings) ? node.value.button_mappings : []) {
      if (!row || typeof row !== 'object' || Array.isArray(row) || evaluate(row.ignored, node.vars) === true)
        continue;
      const from = identifier(row.from_button_id, node.vars),
        type = evaluate(row.mapping_type, node.vars),
        event = identifier(row.to_button_id, node.vars);
      if (
        ((['button.menu_select', 'button.menu_ok'].includes(from) && [undefined, 'pressed'].includes(type)) ||
          (from === 'button.menu_ok' && type === 'focused')) &&
        typeof event === 'string' &&
        /^[\w.]+$/.test(event)
      )
        events.add(event);
    }
  return [...events];
}
export function planConnection({
  source,
  target,
  kind,
  reference,
  items,
  registry,
  invert = false,
  combineExisting = false,
}) {
  const blocked = (classification, message) => ({ classification, message, canApply: false });
  if (!source || !target || !items.some(n => n.key === source.key) || !items.some(n => n.key === target.key))
    return blocked('Exige binding/contexto', 'Selecione origem e destino na composição atual.');
  if (source.key === target.key && kind !== 'animation')
    return blocked('Exige binding/contexto', 'Escolha outro controle para evitar uma conexão circular.');
  if (kind === 'animation') {
    const entry = reference && registry.lookup(reference.replace(/^@/, ''), target.context);
    const native =
      entry && registry.resolve(entry.name, entry.value, entry.data, new Set(), target.vars).value;
    if (!native?.anim_type) return blocked('Exige binding/contexto', 'Escolha uma animação existente.');
    const events = connectionEvents(source, items),
      event = evaluate(native.play_event, target.vars);
    if (!event || !events.includes(event))
      return blocked(
        'Exige binding/contexto',
        'A animação precisa de play_event igual a um evento de entrada configurado na origem. Eventos encontrados: ' +
          (events.join(', ') || 'nenhum') +
          '. Configure o botão e o evento na timeline; nenhuma alteração foi feita.',
      );
    try {
      return {
        canApply: true,
        classification: 'Estrutura JSON UI · execução Minecraft pendente',
        message:
          'Evento ' +
          event +
          ' → ' +
          reference +
          '. A posição base e as outras ações são preservadas; a reprodução na versão-alvo do Minecraft ainda precisa ser verificada.',
        properties: eventAnimationAttachmentProperties(target, reference, native.anim_type, event, registry),
      };
    } catch (error) {
      return blocked('Exige binding/contexto', error.message);
    }
  }
  let origin = source,
    symbol,
    destination;
  if (kind === 'toggle_visible' || kind === 'toggle_enabled') {
    const toggles = descendants(source, items).filter(n => n.value.type === 'toggle');
    if (toggles.length !== 1)
      return blocked(
        'Exige binding/contexto',
        'Selecione um toggle específico. A origem contém ' + toggles.length + ' toggles.',
      );
    origin = toggles[0];
    symbol = '#toggle_state';
    destination = kind === 'toggle_visible' ? '#visible' : '#enabled';
  } else if (kind === 'text') {
    if (!['label', 'edit_box', 'text_edit'].includes(source.value.type) || target.value.type !== 'label')
      return blocked('Exige binding/contexto', 'A origem deve fornecer texto e o destino deve ser um label.');
    symbol = '#text';
    destination = '#text';
  } else
    return blocked(
      'Exige integração externa',
      'Esta ação não tem um mecanismo nativo identificado nesta ferramenta. Nenhuma ação arbitrária será exportada.',
    );
  if (!origin.runtimeName || !items.some(n => n.key === origin.key))
    return blocked('Exige binding/contexto', 'Nome de controle da origem não resolvido.');
  // JSON UI addresses a view by runtime name, not by our editor's path/key.
  if (items.filter(n => n.runtimeName === origin.runtimeName).length !== 1)
    return blocked(
      'Exige binding/contexto',
      'O nome ' +
        origin.runtimeName +
        ' se repete na composição. Renomeie a origem ou escolha um template com nome de view único antes de conectar.',
    );
  try {
    const bindings = actionRows(target.raw.bindings ?? target.value?.bindings, 'bindings'),
      existing = bindings.filter(
        row =>
          evaluate(row.ignored, target.vars) !== true &&
          identifier(row.binding_type, target.vars) !== 'none' &&
          identifier(row.target_property_name || row.binding_name_override, target.vars) === destination,
      ),
      expression = invert ? '(not ' + symbol + ')' : symbol;
    if (existing.length) {
      if (!combineExisting || existing.length !== 1)
        return blocked(
          'Exige binding/contexto',
          'Já existe um binding para ' +
            destination +
            '. Escolha combinar com uma única regra existente ou revise sua origem.',
        );
      const used = new Set(JSON.stringify(bindings).match(/#[\w.]+/g) || []),
        unique = base => {
          let name = base,
            index = 2;
          while (used.has(name)) name = base + '_' + index++;
          used.add(name);
          return name;
        },
        prior = unique('#studio_original_' + destination.slice(1)),
        state = unique('#studio_toggle_' + destination.slice(1)),
        row = existing[0];
      if (row.target_property_name !== undefined) row.target_property_name = prior;
      else row.binding_name_override = prior;
      bindings.push(
        {
          binding_type: 'view',
          source_control_name: origin.runtimeName,
          source_property_name: expression,
          target_property_name: state,
        },
        {
          binding_type: 'view',
          source_property_name: '(' + prior + ' and ' + state + ')',
          target_property_name: destination,
        },
      );
    } else
      bindings.push({
        binding_type: 'view',
        source_control_name: origin.runtimeName,
        source_property_name: expression,
        target_property_name: destination,
      });
    return {
      canApply: true,
      classification: 'Exige binding/contexto',
      message:
        origin.runtimeName +
        ' · ' +
        symbol +
        ' → ' +
        target.runtimeName +
        ' · ' +
        destination +
        '. O nome da view precisa continuar único e disponível no runtime.',
      properties: { bindings },
    };
  } catch (error) {
    return blocked('Exige binding/contexto', error.message);
  }
}
