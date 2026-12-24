import { evaluate, identifier, scope } from './expression.js';
import { actionMapping } from './actions.js';
import { eventAnimationAttachmentProperties } from './animation-binding.js';
import { uniqueName } from './operations.js';
import { fadeChildrenProperties } from './fade-children.js';
const concrete = value =>
  Array.isArray(value)
    ? value.every(concrete)
    : value && typeof value === 'object'
      ? Object.values(value).every(concrete)
      : typeof value !== 'string' || !/^[$#(]/.test(value);
export function buttonAnimationConnection(
  document,
  button,
  target,
  reference,
  registry,
  {
    trigger = 'on',
    newAnimation,
    replaceReference,
    resetEvent,
    mappingType = 'pressed',
    input = mappingType === 'focused' ? 'button.menu_ok' : 'button.menu_select',
    reuseExistingEvent = true,
  } = {},
) {
  const toggle = button.value.type === 'toggle';
  if (button.value.type !== 'button' && !toggle)
    throw Error('Selecione um botão ou toggle para criar esta ação.');
  if (toggle && !['on', 'off'].includes(trigger)) throw Error('Escolha ativar ou desativar o toggle.');
  if (!/^[\w]+$/.test(document.data.namespace || ''))
    throw Error('O documento precisa declarar um namespace válido.');
  const definition = newAnimation
    ? { name: 'action_preset', value: newAnimation, data: document.data }
    : registry.lookup(reference.replace(/^@/, ''), target.context);
  if (!definition) throw Error('Animação não encontrada.');
  if (
    newAnimation &&
    (!['offset', 'alpha', 'size', 'color'].includes(newAnimation.anim_type) ||
      !Number.isFinite(newAnimation.duration) ||
      newAnimation.duration <= 0 ||
      newAnimation.duration > 60 ||
      newAnimation.next)
  )
    throw Error('Preset de animação inválido.');
  const resolved = registry.resolve(
      definition.name,
      definition.value,
      definition.data,
      new Set(),
      target.vars,
    ).value,
    vars = scope(target.vars, resolved),
    animation = Object.fromEntries(
      Object.entries(resolved)
        .filter(([key]) => !key.startsWith('$') && key !== 'variables')
        .map(([key, value]) => [key, evaluate(value, vars)]),
    );

  if (!concrete(animation))
    throw Error(
      'A animação depende de valores dinâmicos não resolvidos. Configure sua origem antes de conectar.',
    );
  const animationName = uniqueName(
      'button_action_' + String(button.runtimeName || 'button').replace(/\W/g, '_'),
      new Set(Object.keys(document.data).map(k => k.split('@')[0])),
    ),
    mappings = button.value.button_mappings;
  if (mappings !== undefined && !Array.isArray(mappings))
    throw Error('Mapeamento dinâmico: edite sua origem antes de conectar.');
  if (
    !['pressed', 'focused'].includes(mappingType) ||
    !['button.menu_select', 'button.menu_ok'].includes(input)
  )
    throw Error('Escolha um mapeamento pressed/focused e uma entrada compatível.');
  const mapping = reuseExistingEvent
    ? (mappings || [])
        .map(m => ({
          ...m,
          from_button_id: identifier(m.from_button_id, button.vars),
          to_button_id: identifier(m.to_button_id, button.vars),
          mapping_type: identifier(m.mapping_type, button.vars),
        }))
        .find(
          m =>
            evaluate(m.ignored, button.vars) !== true &&
            m.from_button_id === input &&
            (m.mapping_type || 'pressed') === mappingType &&
            /^[\w.]+$/.test(m.to_button_id),
        )
    : undefined;
  let event = mapping?.to_button_id || 'button.' + document.data.namespace + '.' + animationName;
  let buttonProperties = mapping
    ? {}
    : {
        ...(mappingType === 'pressed' ? { $pressed_button_name: event } : {}),
        button_mappings: [...(mappings || []), actionMapping(input, event, mappingType)],
      };
  if (!reuseExistingEvent && !mapping)
    buttonProperties = { button_mappings: [...(mappings || []), actionMapping(input, event, mappingType)] };
  if (toggle) {
    const property = trigger === 'on' ? 'toggle_on_button' : 'toggle_off_button',
      existing = identifier(button.value[property], button.vars);
    if (existing !== undefined && existing !== null && existing !== '' && !/^[\w.]+$/.test(existing))
      throw Error('Evento do toggle dinâmico não resolvido. Edite sua origem antes de conectar.');
    event = existing || 'button.' + document.data.namespace + '.' + animationName;
    buttonProperties = existing ? {} : { [property]: event, ['$' + property]: event };
  }
  let inheritedReset;
  for (let node = target; node?.key; node = node.parent) {
    const candidate = identifier(node.value.animation_reset_name, node.vars);
    if (typeof candidate === 'string' && /^[\w.]+$/.test(candidate)) {
      inheritedReset = candidate;
      break;
    }
  }
  const definitions = {},
    seen = new Map(),
    reserved = new Set([...Object.keys(document.data).map(k => k.split('@')[0]), animationName]);
  let current = definition,
    prior = null;
  // Clone complete next chains locally; never rewrite the shared source graph.
  for (let index = 0; current; index++) {
    const identity = current.value;
    if (seen.has(identity)) {
      prior.next = '@' + document.data.namespace + '.' + seen.get(identity);
      break;
    }
    if (index >= 512) throw Error('Cadeia de animação excede 512 segmentos.');
    const localName =
      index === 0 ? animationName : uniqueName(animationName + '_segment_' + (index + 1), reserved);
    reserved.add(localName);
    seen.set(identity, localName);
    const resolvedPart = registry.resolve(
        current.name,
        current.value,
        current.data,
        new Set(),
        target.vars,
      ).value,
      partVars = scope(target.vars, resolvedPart),
      part = Object.fromEntries(
        Object.entries(resolvedPart)
          .filter(([key]) => !key.startsWith('$') && key !== 'variables')
          .map(([key, value]) => [key, evaluate(value, partVars)]),
      );
    if (!concrete(part))
      throw Error(
        'A cadeia depende de valores dinâmicos não resolvidos. Configure sua origem antes de conectar.',
      );
    const next = part.next;
    delete part.next;
    if (index === 0) part.play_event = event;
    if (part.resettable === undefined) part.resettable = true;
    if (index === 0) {
      // Omission preserves the imported policy; null is an explicit user choice
      // to remove this entry's reset event, including an inherited default.
      if (resetEvent === null) delete part.reset_event;
      else {
        const reset = resetEvent ?? part.reset_event ?? inheritedReset;
        if (reset) {
          if (!/^[\w.]+$/.test(reset) || reset === event)
            throw Error('O reset precisa de outro evento real, diferente do evento que inicia a animação.');
          part.reset_event = reset;
        }
      }
    }
    definitions[localName] = part;
    if (prior) prior.next = '@' + document.data.namespace + '.' + localName;
    prior = part;
    if (!next) break;
    if (typeof next !== 'string') throw Error('Referência next inválida.');
    current = registry.lookup(next.replace(/^@/, ''), current.data);
    if (!current) throw Error('Segmento de animação não encontrado: ' + next);
  }
  if (replaceReference && replaceReference !== '@' + reference.replace(/^@/, ''))
    throw Error('A substituição precisa corresponder à animação escolhida.');
  const linked = '@' + document.data.namespace + '.' + animationName,
    targetProperties = eventAnimationAttachmentProperties(
      target,
      linked,
      animation.anim_type,
      event,
      registry,
      { replaceReference },
    );
  // alpha changes only the element itself (wiki). A new fade on a control with
  // children would not show on them, so it also turns on propagate_alpha. A value the person
  // already wrote (false, a variable) is their choice: it stays, and propagateAlphaKept tells it.
  const written = target.raw?.propagate_alpha ?? target.value?.propagate_alpha;
  let propagateAlphaKept = false;
  if (newAnimation) {
    const fade = fadeChildrenProperties(target, newAnimation.anim_type);
    if (written === undefined) Object.assign(targetProperties, fade);
    else propagateAlphaKept = Object.keys(fade).length > 0;
  }
  return {
    animationName,
    animation: definitions[animationName],
    definitions,
    event,
    reference: linked,
    buttonProperties,
    targetProperties,
    propagateAlphaKept,
    reusesEvent: toggle ? Object.keys(buttonProperties).length === 0 : !!mapping,
  };
}
