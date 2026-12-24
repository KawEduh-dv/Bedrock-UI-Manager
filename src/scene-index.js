// Layout owns scene.items: structural resolution creates a new array. Animation
// paint updates values/state on those nodes without changing their identity.
const indexes = new WeakMap();
export function sceneIndex(scene) {
  const items = scene?.items;
  if (!Array.isArray(items)) return { nodes: new Map(), depth: [] };
  const previous = indexes.get(items);
  if (previous?.length === items.length) return previous;
  const result = {
    length: items.length,
    nodes: new Map(items.map(node => [node.key, node])),
    depth: [...items].sort((a, b) => a.depth - b.depth),
  };
  indexes.set(items, result);
  return result;
}
