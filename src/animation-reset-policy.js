import { identifier, evaluate } from './expression.js';

// Offer only already declared events; an imported animation's existing reset
// wins over inferred defaults. Ignored mappings cannot provide a close event.
export function animationResetChoices(track, scene, registry) {
  const options = [],
    seen = new Set(),
    vars = track.target?.vars || {};
  const add = (event, label) => {
    if (typeof event !== 'string' || !/^[\w.]+$/.test(event) || seen.has(event)) return;
    seen.add(event);
    options.push({ event, label });
  };
  const found = registry?.lookup(track.reference.replace(/^@/, ''), track.target?.context);
  const definition = found
    ? registry.resolve(found.name, found.value, found.data, new Set(), vars).value
    : track.model;
  const current = identifier(definition?.reset_event, vars);
  add(current, 'Evento atual · ' + current);
  for (let node = track.target; node?.key; node = node.parent) {
    const event = identifier(node.value.animation_reset_name, node.vars);
    add(event, 'Reset da composição · ' + event);
  }
  for (const node of scene?.items || [])
    for (const mapping of Array.isArray(node.value.button_mappings) ? node.value.button_mappings : []) {
      if (evaluate(mapping.ignored, node.vars || {}) === true) continue;
      const event = identifier(mapping.to_button_id, node.vars);
      if (['button.menu_exit', 'button.menu_cancel', 'button.menu_inventory_cancel'].includes(event))
        add(event, (node.runtimeName || node.name) + ' · ' + event);
    }
  return { options, selected: seen.has(current) ? current : options[0]?.event || '' };
}
