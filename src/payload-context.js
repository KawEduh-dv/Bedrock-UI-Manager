import { controls, chooseRoot } from './model.js';
import { layout } from './layout.js';
import { scope, evaluate } from './expression.js';
// Follow real references from an entry composition to a component. No screen-name rules.
export function compositionUses(data, root, target, registry) {
  const visited = new Set();
  let budget = 5000;
  function visit(name, raw, context, inherited) {
    if (--budget < 0) return false;
    const ref = name.includes('@') ? name.slice(name.indexOf('@') + 1) : context.namespace + '.' + name;
    if (ref === target || context.namespace + '.' + name.split('@')[0] === target) return true;
    const id = context.namespace + '|' + name;
    if (visited.has(id)) return false;
    visited.add(id);
    const resolved = registry.resolve(name, raw, context, new Set(), inherited),
      vars = scope(inherited, resolved.value),
      next = resolved.context || context;
    function scan(value) {
      if (typeof value === 'string') {
        const candidate = evaluate(value, vars);
        if (typeof candidate === 'string') {
          const m = candidate.match(/^@?([A-Za-z_][\w]*\.[\w.]+)$/);
          const found = m && registry.lookup(m[1], next);
          if (found && visit(found.name, found.value, found.data, vars)) return true;
        }
        return false;
      }
      if (Array.isArray(value)) return value.some(scan);
      if (value && typeof value === 'object') {
        for (const [key, v] of Object.entries(value)) {
          if (key.includes('@')) {
            const ref = key.slice(key.indexOf('@') + 1),
              found = registry.lookup(ref, next);
            if (ref === target || (found && visit(key, v, next, vars))) return true;
          }
          if (scan(v)) return true;
        }
      }
      return false;
    }
    return scan(resolved.value);
  }
  const node = controls(data).find(n => n.name === root);
  return !!node && visit(node.name, node.value, data, scope({}, data));
}
export function componentPayloads(data, root, registry, examples, source) {
  // Documento com JSON inválido não tem componente para simular.
  if (!data) return [];
  const target = data.namespace + '.' + root.split('@')[0];
  return examples.filter(example =>
    registry.documents.some(entry => {
      if (source(entry)?.relative !== example.file) return false;
      const entryRoot = chooseRoot(entry, example.file, registry);
      if (!compositionUses(entry, entryRoot, target, registry)) return false;
      const scene = layout(
        entry,
        entryRoot,
        registry,
        example.width || 480,
        example.height || 270,
        {},
        { overrides: example.values },
      );
      return scene.items.some(
        n =>
          !n.hidden &&
          (n.name.split('@')[1] === target || (n.context === data && n.runtimeName === root.split('@')[0])),
      );
    }),
  );
}
