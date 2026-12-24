import { transformSceneMany } from './drag.js';
import { relayoutScene } from './layout.js';
import { flowDrop } from './flow-edit.js';
export function projectFlowReorder(scene, context, point, options = {}) {
  const drop = flowDrop(context, point);
  if (!drop) return { scene, drop: null };
  const copy = transformSceneMany(scene, []),
    container = copy.items.find(node => node.key === context.container.key),
    child = container.kids.find(node => node.key === context.child.key),
    properties = new Map();
  if (!child) return { scene, drop: null };
  if (context.kind === 'grid') {
    const columns = Number(container.value.grid_dimensions?.[0]) || 1,
      from = child.value.grid_position || [
        container.kids.indexOf(child) % columns,
        Math.floor(container.kids.indexOf(child) / columns),
      ],
      target = container.kids.find((node, index) => {
        const position = node.value.grid_position || [index % columns, Math.floor(index / columns)];
        return node !== child && position[0] === drop.x && position[1] === drop.y;
      });
    properties.set(child.key, { grid_position: [drop.x, drop.y] });
    if (target) properties.set(target.key, { grid_position: from });
    drop.occupied = !!target;
  } else {
    const from = container.kids.indexOf(child),
      [node] = container.kids.splice(from, 1);
    container.kids.splice(Math.max(0, drop.index - (drop.index > from ? 1 : 0)), 0, node);
  }
  return { scene: relayoutScene(copy, scene.viewport.w, scene.viewport.h, { ...options, properties }), drop };
}
