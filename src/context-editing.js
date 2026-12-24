import { Document, get, rootCandidates } from './model.js';
import { evaluate, scope } from './expression.js';
import { localPropertiesPatch, withCopyConsent } from './local-property.js';
import { uniqueName } from './operations.js';

const generated = path => path.some(part => part === '$preview' || part === '$factory');
const reference = (name, vars, context) => {
  const resolved = evaluate(name.split('@')[1], vars);
  if (typeof resolved !== 'string' || /[#$()]/.test(resolved))
    throw Error('A referência do template não foi resolvida neste contexto.');
  const ref = resolved.replace(/^@/, '');
  return ref.includes('.') ? ref : context.namespace + '.' + ref;
};
const canonical = path =>
  JSON.stringify(path.map(part => (typeof part === 'string' ? part.split('@')[0] : part)));
export { canonical as contextPathIdentity };
const contextCache = new WeakMap();

// Discover native screen entry points and the variant parameters that distinguish
// them. Presentation may recognize a 2x2/3x3 crafting layout; edit planning never
// branches on the pack, filename, namespace or screen name.
export function discoverUIContexts(data, registry) {
  let cache = contextCache.get(registry);
  if (!cache || cache.revision !== registry.revision)
    contextCache.set(registry, (cache = { revision: registry.revision, values: new WeakMap() }));
  if (cache.values.has(data)) return cache.values.get(data);
  const screens = rootCandidates(data, registry).filter(root => root.type === 'screen'),
    roots = screens.filter(
      root =>
        !screens.some(
          other =>
            other !== root && other.name.split('@')[1] === data.namespace + '.' + root.name.split('@')[0],
        ),
    );
  const contexts = roots.map(root => {
    const resolved = registry.resolve(root.name, root.value, root.data || data),
      vars = scope({}, resolved.value),
      variants = [];
    for (const [key, value] of Object.entries(resolved.value))
      if (key.startsWith('$') && typeof value === 'string') {
        const ref = evaluate(value, vars),
          definition = typeof ref === 'string' && registry.lookup(ref.replace(/^@/, ''), root.data || data);
        if (definition) variants.push({ parameter: key, reference: ref, definition });
      }
    const top =
        variants.find(row => /top_half/i.test(row.parameter)) ||
        variants.find(row => /crafting.*(?:content|panel)/i.test(row.parameter + ' ' + row.reference)),
      ref = top?.reference || '',
      name = root.name.split('@')[0];
    const label = /crafting_panel_top_half/.test(ref)
      ? 'Crafting Table 3×3'
      : /survival_panel_top_half/.test(ref)
        ? 'Inventário normal / Crafting 2×2'
        : name;
    return {
      name: root.name,
      label,
      definition: root,
      variants,
      evidence: variants.map(row => row.parameter + ' → ' + row.reference),
      reference: data.namespace + '.' + name,
    };
  });
  cache.values.set(data, contexts);
  return contexts;
}

export function contextEditImpact(data, rootName, registry, index) {
  const root = Object.entries(data).find(([name]) => name.split('@')[0] === rootName.split('@')[0]);
  if (!root) return [];
  const definition = { data, name: root[0] },
    uses = index.uses(definition, registry),
    seen = new Set();
  return uses.filter(row => {
    const key = String(row.data.namespace) + '|' + JSON.stringify(row.path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Every dynamic boundary gets a native @-inherited variant. Only the factory
// slot/grid in the current root is redirected. Nested collections remain dynamic.
export function planContextEdit(document, node, properties, registry) {
  if (node.path[0] === undefined || !get(document.data, [node.path[0]]))
    throw Error('Abra a composição que contém este contexto antes de criar uma edição local.');
  if (!generated(node.path))
    return {
      document,
      patches: localPropertiesPatch(document, node, properties),
      path: node.path,
      variants: [],
      identity: canonical(node.path),
    };
  return withCopyConsent(() => planGeneratedVariant(document, node, properties, registry));
}
// Quem chega aqui escolheu criar a variante, e o que ela copia fica só nela.
function planGeneratedVariant(document, node, properties, registry) {
  const draft = new Document({ name: document.name, text: document.text }),
    chain = [];
  for (let current = node; current?.key; current = current.parent) chain.unshift(current);
  const patches = [],
    variants = [],
    names = new Set(Object.keys(document.data).map(key => key.split('@')[0]));
  let mapped;
  const apply = next => {
    draft.editMany(next);
    patches.push(...next);
  };
  for (const current of chain) {
    const boundary =
      current.parent?.key && ['$factory', '$preview'].includes(current.path[current.parent.path.length]);
    if (boundary) {
      const ref = reference(current.name, current.vars, current.context),
        definition = registry.lookup(ref, current.context);
      if (!definition) throw Error('Template ausente: ' + ref);
      let uses = 0;
      const scan = (value, namespace) => {
        if (typeof value === 'string') {
          const text = value.includes('@') ? value.split('@').at(-1) : value;
          uses += (text.includes('.') ? text : namespace + '.' + text) === ref ? 1 : 0;
        } else if (value && typeof value === 'object')
          for (const [key, child] of Object.entries(value)) {
            if (key.includes('@')) scan(key, namespace);
            scan(child, namespace);
          }
      };
      for (const entry of registry.references.values()) {
        if (entry.data === definition.data && entry.path[0] === definition.path[0]) continue;
        scan(entry.name, entry.data.namespace);
        scan(entry.value, entry.data.namespace);
      }
      const existing =
        uses === 1 &&
        definition.data === document.data &&
        definition.name.startsWith('studio_' + node.path[0].split('@')[0] + '_');
      if (existing) {
        mapped = { ...current, path: definition.path, editable: true, parent: null };
        continue;
      }
      const name = uniqueName(
        ('studio_' + node.path[0].split('@')[0] + '_' + definition.name.split('@')[0]).replace(/[^\w]/g, '_'),
        names,
      );
      names.add(name);
      const key = name + '@' + ref,
        newReference = document.data.namespace + '.' + name;
      apply([{ path: [key], value: {} }]);
      const parent = current.parent,
        kind = current.path[parent.path.length];
      let values;
      if (kind === '$preview') values = { grid_item_template: newReference };
      else {
        const direct = parent.value.type === 'factory',
          factory = structuredClone(direct ? parent.raw : parent.raw.factory);
        if (!factory || typeof factory !== 'object')
          throw Error('A factory não possui uma declaração estrutural disponível.');
        if (factory.control_ids) {
          const slot = Object.keys(factory.control_ids).find(
            id => current.name.split('@')[0] === id + '_' + current.path[parent.path.length + 1],
          );
          if (!slot) throw Error('Não foi possível identificar o destino da factory sem ambiguidade.');
          factory.control_ids[slot] = newReference;
        } else if (factory.control_name) factory.control_name = newReference;
        else throw Error('A factory não declara control_ids/control_name.');
        values = direct ? factory : { factory };
      }
      apply(localPropertiesPatch(draft, mapped, values));
      variants.push({ name: key, reference: ref, parent: parent.path, kind });
      mapped = { ...current, path: [key], editable: true, parent: null };
    } else {
      const path = mapped
        ? [...mapped.path, ...current.path.slice(current.parent.path.length)]
        : current.path;
      mapped = { ...current, path, parent: mapped, editable: !!get(draft.data, path) };
    }
  }
  apply(localPropertiesPatch(draft, mapped, properties));
  return { document, patches, path: mapped.path, variants, identity: canonical(node.path) };
}
