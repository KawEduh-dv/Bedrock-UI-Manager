const inside = (point, rect) =>
  !rect ||
  (point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h);
// Use resolved layout bounds, including stacked siblings and current scroll.
// The state map belongs to preview simulation and never edits the document.
export function scrollPreview(items, point, delta, states) {
  let boundary = null;
  for (const node of [...items].reverse()) {
    if (
      node.hidden ||
      node.stateHidden ||
      node.editorHidden ||
      node.alpha <= 0 ||
      !node.childClip ||
      !(node.value.clips_children === true || node.value.type === 'scroll_view') ||
      !inside(point, node) ||
      !inside(point, node.clip)
    )
      continue;
    const old = states.get(node.key) || 0,
      children = (node.kids || []).filter(k => !k.hidden && !k.stateHidden && k.value?.ignored !== true);
    const extent = Math.max(node.h, ...children.map(k => k.y + old + k.h - node.y)),
      max = Math.max(0, extent - node.h);
    if (max <= 0.01) continue;
    const value = Math.max(0, Math.min(max, old + delta)),
      result = { target: node, value, max, changed: Math.abs(old - value) > 0.001 };
    if (result.changed) {
      states.set(node.key, value);
      return result;
    }
    boundary ??= result; // consume at the outer boundary instead of zooming the UI
  }
  return boundary;
}
