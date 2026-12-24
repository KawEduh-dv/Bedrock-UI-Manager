import { evaluate } from './expression.js';
// Engine-only previews are explicit approximations, never exported as UI controls.
export function nativeRect(n) {
  const type = n.value.renderer;
  if (
    type === 'progress_bar_renderer' &&
    !(
      Number(n.vars?.['#progress_bar_total_amount']) > 0 &&
      Number.isFinite(Number(n.vars?.['#progress_bar_current_amount']))
    ) &&
    !Number.isFinite(n.value._editorProgress ?? n.vars?.['#preview_native_progress'])
  )
    return null;
  if (type === 'progress_bar_renderer') {
    const bindings = (n.raw?.bindings || []).filter(b =>
      ['#touch_progress_bar_visible', '#progress_bar_visible'].includes(
        b.binding_name_override || b.target_property_name || b.binding_name,
      ),
    );
    if (bindings.length && !bindings.some(b => evaluate(b.binding_name, n.vars || {}) === true)) return null;
  }
  if (
    type === 'progress_bar_renderer' &&
    n.value.property_bag?.is_durability &&
    !n.vars?.['#touch_progress_bar_visible']
  )
    return null;
  if (['progress_bar_renderer', 'progress_indicator_renderer'].includes(type)) {
    if (type === 'progress_indicator_renderer' && !n.vars?.['#preview_native_transients']) return null;
    const w = Math.min(n.w, 120),
      h = Math.min(n.h, 8);
    return { x: n.x + (n.w - w) / 2, y: n.y + (n.h - h) / 2, w, h };
  }
  if (!n.vars?.['#preview_native_placeholders']) return null;
  if (
    [
      'inventory_item_renderer',
      'flying_item_renderer',
      'cursor_renderer',
      'hover_text_renderer',
      'vignette_renderer',
      'hotbar_renderer',
    ].includes(type)
  )
    return null;
  const w = Math.min(n.w, 140),
    h = Math.min(n.h, 36);
  return { x: n.x + (n.w - w) / 2, y: n.y + (n.h - h) / 2, w, h };
}
export function drawNative(ctx, n) {
  const r = nativeRect(n);
  if (!r || r.w <= 0 || r.h <= 0) return false;
  const type = n.value.renderer;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  if (['progress_bar_renderer', 'progress_indicator_renderer'].includes(type)) {
    const total = Number(n.vars?.['#progress_bar_total_amount']),
      current = Number(n.vars?.['#progress_bar_current_amount']),
      value = Number(
        n.value._editorProgress ??
          (total > 0 ? current / total : (n.vars?.['#preview_native_progress'] ?? 0.5)),
      ),
      ratio = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    ctx.fillStyle = '#171717';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#80cb45';
    ctx.fillRect(r.x + 1, r.y + 1, Math.max(0, (r.w - 2) * ratio), Math.max(0, r.h - 2));
  } else {
    ctx.fillStyle = '#263344cc';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#e5b956';
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, Math.max(0, r.w - 1), Math.max(0, r.h - 1));
    ctx.fillStyle = '#f5dfa5';
    ctx.font = '7px monospace';
    ctx.fillText('SIMULAÇÃO DO MOTOR', r.x + 3, r.y + 10);
    ctx.fillStyle = 'white';
    ctx.fillText(String(type), r.x + 3, r.y + 21);
  }
  ctx.restore();
  return true;
}
