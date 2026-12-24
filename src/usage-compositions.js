import { controls, walk } from './model.js';
// Inverse composition navigation uses structural reference fields, not matching
// arbitrary strings in labels/bindings. Results are immutable per registry revision.
const caches = new WeakMap();
export function usageCompositions(data, registry) {
  let cache = caches.get(registry);
  if (!cache || cache.revision !== registry.revision)
    caches.set(registry, (cache = { revision: registry.revision, documents: new WeakMap() }));
  if (cache.documents.has(data)) return cache.documents.get(data);
  const targets = new Set(
      controls(data)
        .filter(n => !n.value.anim_type && !n.name.includes('/'))
        .map(n => data.namespace + '.' + n.name.split('@')[0]),
    ),
    rows = [];
  for (const source of registry.documents) {
    if (source === data) continue;
    const groups = new Map();
    for (const node of walk(source)) {
      const refs = [
        node.name.split('@')[1],
        node.value.$child_control,
        node.value.$screen_content,
        node.value.grid_item_template,
        node.value.factory?.control_name,
        ...Object.values(node.value.factory?.control_ids || {}),
      ];
      for (let ref of refs) {
        if (typeof ref !== 'string' || /[#$()]/.test(ref)) continue;
        ref = ref.replace(/^@/, '');
        if (!ref.includes('.')) ref = source.namespace + '.' + ref;
        if (!targets.has(ref) || registry.lookup(ref, source)?.data !== data) continue;
        const root = node.path[0];
        let row = groups.get(root);
        if (!row) {
          row = {
            definition: { data: source, name: root, path: [root], value: source[root] },
            references: [],
            paths: [],
          };
          groups.set(root, row);
        }
        if (!row.references.includes(ref)) row.references.push(ref);
        row.paths.push([...node.path]);
      }
    }
    rows.push(...groups.values());
  }
  cache.documents.set(data, rows);
  return rows;
}
