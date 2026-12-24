import { evaluate, identifier } from './expression.js';
const properties = new Set([
  'visible',
  'enabled',
  'text',
  'alpha',
  'color',
  'size',
  'offset',
  'texture',
  'uv',
  'uv_size',
  'layer',
  'ignored',
  'grid_dimensions',
  'collection_length',
  'clip_ratio',
  'clip_direction',
  'propagate_alpha',
  'maximum_grid_items',
  // Targets found in the official samples (#grayscale, #font_type, ...).
  'grayscale',
  'font_type',
  'font_scale_factor',
  'text_alignment',
  'nineslice_size',
]);
export function bindingRows(raw, vars) {
  const rows = evaluate(raw.bindings, vars);
  return Array.isArray(rows) ? rows : [];
}
export function bindingExpression(value, vars) {
  const seen = new Set();
  while (typeof value === 'string' && /^\$[\w.]+$/.test(value) && value in vars && !seen.has(value)) {
    seen.add(value);
    value = vars[value];
  }
  return value;
}
export function hasControlBindings(raw, vars) {
  return bindingRows(raw, vars).some(b => b && evaluate(b.source_control_name, vars));
}
export function resolveBindings(raw, vars, options, warnings, parentKey = '', nodeKey = '') {
  const started = options.profiler?.profiling ? performance.now() : null;
  const updates = {},
    bindings = evaluate(raw.bindings, vars);
  if (!Array.isArray(bindings)) return updates;
  const rows = bindings
    .map(b => ({
      ...b,
      source_property_name: bindingExpression(b.source_property_name, vars),
      ignored: evaluate(b.ignored, vars),
      binding_name: identifier(b.binding_name, vars),
      binding_name_override: identifier(b.binding_name_override, vars),
      target_property_name: identifier(b.target_property_name, vars),
      source_control_name: evaluate(b.source_control_name, vars),
      binding_type: evaluate(b.binding_type, vars),
      binding_condition: evaluate(b.binding_condition, vars),
    }))
    .filter(b => b.ignored !== true && b.binding_type !== 'none' && b.binding_condition !== 'none');
  const targets = rows.map(b => b.target_property_name || b.binding_name_override || b.binding_name);
  const graph = new Map();
  rows.forEach((b, i) => {
    const target = targets[i];
    if (!target?.startsWith('#')) return;
    const expression = b.source_property_name ?? b.binding_name;
    const deps = (typeof expression === 'string' ? expression.match(/[#\$][\w.]+/g) : []) || [];
    graph.set(
      target,
      deps.filter(d => d !== target && targets.includes(d)),
    );
  });
  const cycle = new Set(),
    visiting = new Set(),
    done = new Set();
  function visit(key) {
    if (visiting.has(key)) {
      cycle.add(key);
      return;
    }
    if (done.has(key)) return;
    visiting.add(key);
    for (const dep of graph.get(key) || []) visit(dep);
    visiting.delete(key);
    done.add(key);
  }
  for (const key of graph.keys()) visit(key);
  if (cycle.size) warnings.add('Ciclo de bindings detectado: ' + [...cycle].join(', '));
  const completed = new Set();
  for (let pass = 0; pass <= Math.min(32, rows.length); pass++) {
    let changed = false;
    rows.forEach((b, i) => {
      const target = targets[i];
      if (completed.has(i)) return;
      if (typeof target !== 'string' || !target.startsWith('#') || cycle.has(target)) return;
      const expression = b.source_property_name ?? b.binding_name;
      const deps = typeof expression === 'string' ? expression.match(/[#\$][\w.]+/g) || [] : [];
      if (
        targets.some(
          (t, j) =>
            j !== i && !completed.has(j) && ((t === target && j < i) || (t !== target && deps.includes(t))),
        )
      )
        return;
      if (options.profiler)
        options.profiler.bindingsEvaluated = (options.profiler.bindingsEvaluated || 0) + 1;
      let value = evaluate(expression, vars);
      if (b.source_control_name && typeof b.source_property_name === 'string') {
        const symbols = b.source_property_name.match(/#[\w.]+/g) || [];
        const sourceVars = { ...vars };
        let found = false;
        for (const symbol of symbols) {
          const source = '#' + b.source_control_name + '.' + symbol.slice(1),
            scoped = parentKey + '|' + source;
          if (Object.hasOwn(options.overrides || {}, source)) {
            sourceVars[symbol] = options.overrides[source];
            found = true;
          } else if (Object.hasOwn(options.interactions?.bindings || {}, source)) {
            sourceVars[symbol] = options.interactions.bindings[source];
            found = true;
          } else if (options.controlValues?.has(nodeKey + '|' + source)) {
            sourceVars[symbol] = options.controlValues.get(nodeKey + '|' + source);
            found = true;
          } else if (options.controlValues?.has(scoped)) {
            sourceVars[symbol] = options.controlValues.get(scoped);
            found = true;
          } else if (!b.resolve_sibling_scope && options.controlValues?.has(source)) {
            sourceVars[symbol] = options.controlValues.get(source);
            found = true;
          }
        }
        if (found) value = evaluate(b.source_property_name, sourceVars);
        else if (
          b.source_property_name === '#toggle_state' &&
          String(b.source_control_name).endsWith('_button_toggle')
        )
          value = b.source_control_name === (options.topic || 'movingAround') + '_button_toggle';
      }
      // An expression that builds a property name reads that property: the wiki's
      // ('#list' + #choice) feeds #collection_length with the list in #list1.
      if (
        typeof value === 'string' &&
        value !== expression &&
        /^#[\w.]+$/.test(value) &&
        value !== target &&
        value in vars
      )
        value = vars[value];
      if (Object.hasOwn(options.overrides || {}, target)) value = options.overrides[target];
      if (value === undefined || (typeof value === 'string' && /^[#$(]/.test(value))) {
        if (target === '#visible') {
          const fallback = evaluate(raw.visible, vars);
          value = typeof fallback === 'boolean' ? fallback : false;
        } else return;
      }
      completed.add(i);
      changed = true;
      if (JSON.stringify(vars[target]) !== JSON.stringify(value)) {
        vars[target] = value;
        changed = true;
      }
      if (properties.has(target.slice(1))) updates[target.slice(1)] = value;
    });
    if (!changed) break;
  }
  if (started !== null)
    options.profiler.bindingsMs = (options.profiler.bindingsMs || 0) + performance.now() - started;
  return updates;
}
export function controlValues(scene) {
  const requested = new Map();
  for (const n of scene.bindingNodes || scene.items)
    for (const b of bindingRows(n.raw, n.vars)) {
      const name = evaluate(b.source_control_name, n.vars);
      if (typeof name !== 'string' || !name) continue;
      if (!requested.has(name)) requested.set(name, new Set());
      for (const key of String(bindingExpression(b.source_property_name, n.vars) || '').match(/#[\w.]+/g) ||
        [])
        requested.get(name).add(key);
    }
  const values = new Map();
  for (const n of scene.bindingNodes || scene.items) {
    const keys = requested.get(n.runtimeName);
    if (!keys) continue;
    for (const key of keys) {
      const value =
        key === '#text'
          ? n.value.text
          : key === '#visible'
            ? !n.hidden
            : key === '#enabled'
              ? n.value.enabled !== false
              : key === '#alpha'
                ? n.alpha
                : n.vars[key];
      if (value === undefined) continue;
      const qualified = '#' + n.runtimeName + '.' + key.slice(1);
      values.set(qualified, value);
      values.set((n.parent?.key || '') + '|' + qualified, value);
    }
  }
  return values;
}
