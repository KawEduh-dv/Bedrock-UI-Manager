// Editing overlay only. Containers retain their real paint order and geometry.
export function hasStructuralBounds(node) {
  const v = node.value;
  if (node.hidden || node.stateHidden || node.editorHidden || node.alpha <= 0 || node.w <= 0 || node.h <= 0)
    return false;
  if (v.type === 'image') return !v.texture;
  if (v.type === 'label') return !String(v.text ?? '').trim();
  if (v.type === 'custom') return !v.renderer;
  if (v.type === 'button')
    return !!(
      v.hover_control ||
      v.default_control ||
      v.pressed_control ||
      node.kids?.some(k => k.value.type === 'image' || k.kids?.length)
    );
  return !['slider', 'edit_box', 'text_edit', 'text_edit_control', 'text_edit_box'].includes(v.type);
}
export function drawStructureGuides(ctx, items, zoom) {
  const scale = Math.max(0.0001, zoom || 1);
  let count = 0;
  for (const node of items) {
    if (!hasStructuralBounds(node)) continue;
    ctx.save();
    if (node.clip) {
      ctx.beginPath();
      ctx.rect(node.clip.x, node.clip.y, node.clip.w, node.clip.h);
      ctx.clip();
    }
    ctx.strokeStyle = '#91b9bd99';
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([4 / scale, 3 / scale]);
    ctx.strokeRect(node.x, node.y, node.w, node.h);
    ctx.restore();
    count++;
  }
  return count;
}
