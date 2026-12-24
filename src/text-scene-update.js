import { labelValue, boundLabel } from './label-value.js';
import { evaluate, identifier, scope } from './expression.js';
import { resolveBindings, controlValues } from './reactive.js';
import { relayoutScene } from './layout.js';
const fixedDimension = value =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' &&
    /^-?\d+(?:\.\d+)?(?:px|%[xy]?(?:m)?(?:[+-]\d+(?:\.\d+)?(?:px)?)*)?$/.test(value.replaceAll(' ', '')));
const textNeedsArrangement = node =>
  node.value.type === 'label' &&
  (!Array.isArray(node.sizeSpec || node.value.size) ||
    !(node.sizeSpec || node.value.size).every(fixedDimension) ||
    [node.value.min_size, node.value.max_size]
      .flatMap(value => (value === undefined ? [] : Array.isArray(value) ? value : [value]))
      .some(value => !fixedDimension(value)));
const plans = new WeakMap(),
  equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tokens = value => (typeof value === 'string' ? value.match(/[#\$][\w.]+/g) || [] : []);
function depends(value, vars, dirty, seen = new Set()) {
  if (Array.isArray(value)) return value.some(v => depends(v, vars, dirty, new Set(seen)));
  if (value && typeof value === 'object')
    return Object.values(value).some(v => depends(v, vars, dirty, new Set(seen)));
  for (const token of tokens(value)) {
    if (dirty.has(token)) return true;
    if (!seen.has(token)) {
      seen.add(token);
      if (depends(vars[token], vars, dirty, seen)) return true;
    }
  }
  return false;
}
// Accept only a text-input transaction with all non-input scene inputs unchanged.
export function textInputDelta(previous, current) {
  if (!previous || !current) return null;
  const a = JSON.parse(previous),
    b = JSON.parse(current),
    patch = {};
  let typed = false;
  if (a.length !== 17 || b.length !== 17) return null;
  const before = new Map(a[12]),
    after = new Map(b[12]);
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const old = { ...before.get(key) },
      next = { ...after.get(key) };
    if (old.text !== next.text) {
      if (typeof next.text !== 'string') return null;
      typed = true;
    }
    delete old.text;
    delete next.text;
    if (!equal(old, next)) return null;
  }
  if (!typed) return null;
  for (const index of [13, 9]) {
    const old = a[index] || {},
      next = b[index] || {};
    for (const key of new Set([...Object.keys(old), ...Object.keys(next)]))
      if (!equal(old[key], next[key])) {
        if (
          !key.startsWith('#') ||
          typeof next[key] !== 'string' ||
          /[#$]|^\(/.test(next[key]) ||
          next[key].length > 100000
        )
          return null;
        patch[key] = next[key];
      }
  }
  for (const index of [9, 12, 13]) a[index] = b[index] = null;
  return Object.keys(patch).length && equal(a, b) ? patch : null;
}
function compile(scene, patch, options) {
  const reject = reason => {
    options.onReject?.(reason);
    return null;
  };
  if (!scene.bindingNodes) return reject('missing binding graph');
  const seed = Object.keys(patch),
    dirtySeed = new Set(seed),
    entries = [],
    parents = new Set(scene.bindingNodes.map(node => node.parent?.vars));
  if (
    seed.some(key =>
      [
        '#text',
        '#visible',
        '#ignored',
        '#enabled',
        '#alpha',
        '#color',
        '#size',
        '#offset',
        '#texture',
        '#uv',
        '#uv_size',
        '#layer',
      ].includes(key),
    )
  )
    return reject('guard-5');
  for (const node of scene.bindingNodes) {
    const local = new Set(dirtySeed),
      bindingValue = evaluate(node.raw.bindings, node.vars),
      bindings = Array.isArray(bindingValue) ? bindingValue : [];
    for (let pass = 0; pass <= bindings.length; pass++) {
      let changed = false;
      for (const binding of bindings) {
        const target = identifier(
          binding.target_property_name || binding.binding_name_override || binding.binding_name,
          node.vars,
        );
        if (
          typeof target === 'string' &&
          !local.has(target) &&
          depends(binding.source_property_name ?? binding.binding_name, node.vars, local)
        ) {
          local.add(target);
          changed = true;
        }
      }
      if (!changed) break;
    }
    const textChanged =
      local.has('#text') ||
      depends(node.raw.text, node.vars, local) ||
      depends(node.raw.localize_parameters, node.vars, local);
    if (textChanged) dirtySeed.add('#' + node.runtimeName + '.text');
  }
  // Paused/static animation tracks do not depend on every text field. Resolve
  // only their definitions and reject any track whose scope consumes this input.
  for (const track of scene.animationTracks || []) {
    if (!options.registry) return reject('guard-10');
    const pending = [track.ref],
      seen = new Set();
    while (pending.length) {
      const ref = pending.pop();
      if (seen.has(ref)) continue;
      seen.add(ref);
      if (seen.size > 32) return reject('guard-11');
      const definition = options.registry.lookup(String(ref).replace(/^@/, ''), track.context);
      if (!definition) return reject('guard-11');
      const raw = options.registry.resolve(
          definition.name,
          definition.value,
          definition.data,
          new Set(),
          track.vars,
        ).value,
        vars = scope(track.vars, raw);
      if (depends(raw, vars, dirtySeed)) return reject('guard-11');
      const next = evaluate(raw.next, vars);
      if (next) pending.push(next);
    }
  }
  for (let index = 0; index < scene.bindingNodes.length; index++) {
    const node = scene.bindingNodes[index],
      raw = node.raw,
      vars = node.vars,
      dirty = new Set(dirtySeed);
    if (typeof raw.bindings === 'string' && depends(raw.bindings, vars, dirty))
      return reject('input-dependent binding list · ' + node.runtimeName);
    const bindings = evaluate(raw.bindings, vars) || [];
    if (!Array.isArray(bindings)) return reject('guard-16' + ' · ' + node.runtimeName);
    // Unrelated control/collection graphs do not invalidate a text transaction.
    // If a source identity, source value or a qualified runtime property changes,
    // keep the full resolver responsible for that graph and its visibility.
    const cross = bindings.filter(b => b.source_control_name || b.binding_collection_name);
    for (const binding of cross) {
      if (
        depends(binding.source_control_name, vars, dirty) ||
        depends(binding.binding_collection_name, vars, dirty) ||
        depends(binding.source_property_name ?? binding.binding_name, vars, dirty)
      )
        return reject('guard-22' + ' · ' + node.runtimeName);
      const source = evaluate(binding.source_control_name, vars);
      if (
        typeof source === 'string' &&
        tokens(binding.source_property_name).some(
          key => key.startsWith('#') && dirty.has('#' + source + '.' + key.slice(1)),
        )
      )
        return reject('guard-24' + ' · ' + node.runtimeName);
    }
    for (const binding of bindings)
      for (const key of [
        'ignored',
        'target_property_name',
        'binding_name_override',
        'binding_type',
        'binding_condition',
      ])
        if (depends(binding[key], vars, dirty)) return reject('guard-26' + ' · ' + node.runtimeName);
    for (let pass = 0; pass <= bindings.length; pass++) {
      let changed = false;
      for (const binding of bindings) {
        const target = identifier(
          binding.target_property_name || binding.binding_name_override || binding.binding_name,
          vars,
        );
        if (
          depends(binding.source_property_name ?? binding.binding_name, vars, dirty) &&
          typeof target === 'string' &&
          !dirty.has(target)
        ) {
          dirty.add(target);
          changed = true;
        }
      }
      if (!changed) break;
    }
    let affected = false;
    for (const [key, value] of Object.entries(raw)) {
      if (key === 'controls' || key === 'bindings' || key.startsWith('$')) continue;
      if (!depends(value, vars, dirty)) continue;
      if (!['text', 'localize_parameters', 'text_box_name'].includes(key)) return reject('guard-32');
      affected = true;
    }
    for (const binding of bindings) {
      if (!depends(binding.source_property_name ?? binding.binding_name, vars, dirty)) continue;
      if (parents.has(node.vars)) return reject('guard-35' + ' · ' + node.runtimeName);
      const target = identifier(
        binding.target_property_name || binding.binding_name_override || binding.binding_name,
        vars,
      );
      if (target === '#text') affected = true;
      else if (
        [
          '#visible',
          '#ignored',
          '#enabled',
          '#alpha',
          '#color',
          '#size',
          '#offset',
          '#texture',
          '#uv',
          '#uv_size',
          '#layer',
          '#grid_dimensions',
          '#collection_length',
          '#clip_ratio',
          '#maximum_grid_items',
        ].includes(target)
      )
        return reject('guard-35' + ' · ' + node.runtimeName);
    }
    if (depends(node.name, vars, dirty) || depends(node.runtimeName, vars, dirty))
      return reject('guard-36' + ' · ' + node.runtimeName);

    if (affected) entries.push(index);
  }
  return { seed: seed.sort().join('|'), entries };
}
// Re-evaluate text consumers only, then reuse the native geometry pass. This
// supports content-sized labels/parents without reconstructing their controls.
export function refreshTextScene(source, patch, options = {}) {
  if (!source?.items?.length) return null;
  const seed = Object.keys(patch).sort().join('|');
  let cache = plans.get(source);
  if (cache?.seed !== seed) cache = compile(source, patch, options);
  if (!cache) return null;
  let needsArrangement = false;
  const replacements = new Map(),
    warnings = new Set(source.warnings),
    bindingOptions = { ...options, controlValues: controlValues(source) };
  for (const index of cache.entries) {
    const node = source.bindingNodes[index],
      vars = Object.assign(Object.create(Object.getPrototypeOf(node.vars)), node.vars, patch),
      updates = resolveBindings(
        node.raw,
        vars,
        bindingOptions,
        warnings,
        node.parent?.key || '',
        source.items.find(n => n.vars === node.vars)?.key || '',
      );
    if (Object.entries(updates).some(([key, value]) => key !== 'text' && !equal(value, node.value[key]))) {
      options.onReject?.('binding update changes ' + node.runtimeName);
      return null;
    }
    const value = {
      ...node.value,
      ...Object.fromEntries(
        Object.entries(node.raw)
          .filter(([key]) => key === 'text' || key === 'localize_parameters' || key.startsWith('$'))
          .map(([key, value]) => [key, evaluate(value, vars)]),
      ),
      ...updates,
    };
    if (value.type === 'label') {
      value.text = labelValue(value.text, boundLabel(node.raw, updates));
      if (typeof value.text === 'string' && /^[#$][\w.]+$/.test(value.text)) value.text = '';
      if (String(value.text).startsWith('#pre_process_'))
        value.text = String(value.text).slice('#pre_process_'.length);
      value.text =
        value.localize === false
          ? String(value.text ?? '')
          : (options.translate || String)(String(value.text ?? ''), value.localize_parameters || []);
    }
    if (textNeedsArrangement(source.items.find(item => item.vars === node.vars) || node))
      needsArrangement = true;
    replacements.set(node.vars, { vars, value });
  }
  const bindingNodes = source.bindingNodes.map(node =>
    replacements.has(node.vars) ? { ...node, ...replacements.get(node.vars) } : node,
  );
  const items = source.items.map(node =>
    replacements.has(node.vars) ? { ...node, ...replacements.get(node.vars) } : node,
  );
  // relayoutScene rebuilds the parent/child links from item identity. Replace
  // those links before arranging so no geometry/cache entry is mutated in place.
  const copies = new Map(source.items.map((node, index) => [node, items[index]]));
  for (let i = 0; i < items.length; i++)
    items[i] = {
      ...items[i],
      kids: source.items[i].kids.map(n => copies.get(n) || n),
      parent: copies.get(source.items[i].parent) || source.items[i].parent,
    };
  const byKey = new Map(items.map(n => [n.key, n]));
  for (const node of items) {
    node.interaction = options.interactions?.states.get(node.key) || node.interaction;
    node.parent = byKey.get(node.parent?.key) || node.parent;
    node.kids = node.kids.map(n => byKey.get(n.key) || n);
    if (node.stateBranch)
      node.stateBranch = {
        ...node.stateBranch,
        owner: byKey.get(node.stateBranch.owner.key) || node.stateBranch.owner,
      };
  }
  const updated = { ...source, items, bindingNodes, warnings: [...warnings] },
    scene = needsArrangement
      ? relayoutScene(updated, source.viewport.w, source.viewport.h, options)
      : updated;
  scene.incrementalText = {
    consumers: cache.entries.length,
    controls: items.length,
    arranged: needsArrangement,
  };
  plans.set(scene, cache);
  return scene;
}
