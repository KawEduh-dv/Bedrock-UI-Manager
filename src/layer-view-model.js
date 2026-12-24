export const layerVisible = node => !node.hidden && !node.stateHidden && !node.editorHidden && node.alpha > 0;
export function layerPlanes(items, { mode = 'layer', includeHidden = false } = {}) {
  const planes = [];
  for (const [ordinal, node] of items.entries()) {
    if (!includeHidden && !layerVisible(node)) continue;
    let plane = planes.at(-1);
    if (mode !== 'layer' || !plane || plane.layer !== node.layer) {
      plane = { id: node.key, layer: node.layer, nodes: [], ordinals: [], first: ordinal };
      planes.push(plane);
    }
    plane.nodes.push(node);
    plane.ordinals.push(ordinal);
    plane.last = ordinal;
  }
  return planes;
}
export function layerMatrix({
  width,
  height,
  viewWidth,
  viewHeight,
  index = 0,
  count = 1,
  yaw = -0.55,
  pitch = 0.8,
  gap = 35,
  zoom = 1,
}) {
  const a0 = Math.cos(yaw),
    b0 = Math.sin(yaw) * Math.cos(pitch),
    c0 = -Math.sin(yaw),
    d0 = Math.cos(yaw) * Math.cos(pitch),
    depth = Math.max(0, count - 1) * gap * Math.sin(pitch);
  const spanX = Math.abs(a0) * width + Math.abs(c0) * height,
    spanY = Math.abs(b0) * width + Math.abs(d0) * height + depth,
    scale = Math.min((viewWidth - 70) / Math.max(1, spanX), (viewHeight - 70) / Math.max(1, spanY)) * zoom;
  const a = a0 * scale,
    b = b0 * scale,
    c = c0 * scale,
    d = d0 * scale,
    e = viewWidth / 2 - (a * width) / 2 - (c * height) / 2,
    f =
      viewHeight / 2 -
      (b * width) / 2 -
      (d * height) / 2 -
      (index - (count - 1) / 2) * gap * Math.sin(pitch) * scale;
  return [a, b, c, d, e, f];
}
export function projectLayer(matrix, point) {
  const [a, b, c, d, e, f] = matrix;
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f };
}
export function unprojectLayer(matrix, point) {
  const [a, b, c, d, e, f] = matrix,
    det = a * d - b * c;
  if (Math.abs(det) < 1e-10) return null;
  const x = point.x - e,
    y = point.y - f;
  return { x: (d * x - c * y) / det, y: (a * y - b * x) / det };
}
