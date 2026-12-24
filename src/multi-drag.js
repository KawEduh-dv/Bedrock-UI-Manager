function ancestorOf(parent, node) {
  for (let current = node?.parent; current?.key; current = current.parent)
    if (current.key === parent.key) return true;
  return false;
}

// Resolve visual selections to the smallest safe JSON UI movement units. A
// partially selected automatic layout is explicitly blocked so it can never
// masquerade as an independent child move.
export function resolveMultiDragTargets(nodes, resolve) {
  const selected = new Set(nodes.map(n => n.key)),
    resolved = nodes.map(node => ({ node, ...resolve(node) })),
    blocked = new Map();
  for (const row of resolved) {
    const owner = row.layoutOwner,
      child = row.layoutContext?.child;
    if (!owner || selected.has(owner.key)) continue;
    const required = (owner.kids || []).filter(n => !n.hidden && !n.stateHidden && n.w > 0 && n.h > 0),
      covered = new Set(
        resolved
          .filter(other => other.layoutOwner?.key === owner.key)
          .map(other => other.layoutContext?.child?.key)
          .filter(Boolean),
      );
    if (required.some(n => !covered.has(n.key))) blocked.set(owner.key, owner);
  }
  if (blocked.size) return { targets: [], blocked: [...blocked.values()] };
  const targets = [
    ...new Map(
      resolved.map(row => [row.dragTarget?.key || row.node.key, row.dragTarget || row.node]),
    ).values(),
  ];
  return {
    targets: targets.filter(node => !targets.some(other => other !== node && ancestorOf(other, node))),
    blocked: [],
  };
}
