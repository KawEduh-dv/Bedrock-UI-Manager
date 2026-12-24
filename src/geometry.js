import { imageBounds } from './image-fit.js';
import { entityRect } from './entity-model.js';
import { nativeRect } from './native-preview.js';
// Layout rectangles never imply that a native renderer paints that rectangle.
export const rect = n => ({ x: n.x, y: n.y, w: n.w, h: n.h });
export const contains = (r, p) =>
  !!r && r.w > 0 && r.h > 0 && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
export function drawingRect(n) {
  if (n.value.type !== 'custom') return n.value.type === 'image' ? imageBounds(n) : rect(n);
  const r = n.value.renderer;
  const entity = entityRect(n);
  if (entity) return entity;
  if (['heart_renderer', 'hunger_renderer', 'armor_renderer'].includes(r))
    return {
      x: n.x - (r === 'hunger_renderer' ? 72 : 0),
      y: n.y - (r === 'armor_renderer' ? 10 : 0),
      w: 81,
      h: 9,
    };
  if (r === 'hud_player_renderer') return { x: n.x + (n.w - 16) / 2, y: n.y + (n.h - 32) / 2, w: 16, h: 32 };
  if (r === 'live_player_renderer') {
    const scale = Math.min(n.w / 16, n.h / 32);
    return { x: n.x + (n.w - 16 * scale) / 2, y: n.y + (n.h - 32 * scale) / 2, w: 16 * scale, h: 32 * scale };
  }
  if (r === 'inventory_item_renderer' && n.previewItem) return rect(n);
  if (r === 'mob_effects_renderer') {
    const count = Math.min(8, n.vars['#preview_effect_textures']?.length || 0);
    return count ? { x: n.x + n.w - 29 - (count - 1) * 26, y: n.y - 2, w: count * 26, h: 24 } : null;
  }
  if (r === 'horse_jump_renderer' && n.vars['#preview_jump_visible'])
    return { x: n.x, y: n.y, w: Math.max(20, n.w), h: 5 };
  return nativeRect(n); // flying/progress renderers require engine geometry, not a screen-sized guess.
}
export function isSlot(n) {
  if (!['input_panel', 'panel'].includes(n.value.type) || n.w <= 0 || n.h <= 0) return false;
  if (Object.hasOwn(n.raw || {}, '$cell_image_size|default')) return true;
  if (n.w > 72 || n.h > 72 || n.w / n.h < 0.5 || n.w / n.h > 2) return false;
  let renderers = 0,
    images = 0;
  function scan(node, depth) {
    if (depth > 4 || node.value.type === 'grid') return;
    if (node.value.renderer === 'inventory_item_renderer') renderers++;
    if (node.value.type === 'image') images++;
    for (const child of node.kids || []) scan(child, depth + 1);
  }
  scan(n, 0);
  return renderers === 1 && images > 0;
}
const slotCache = new WeakMap();
export function slotComponent(n) {
  if (n && slotCache.has(n)) return slotCache.get(n);
  let slot;
  for (let p = n; p?.key; p = p.parent)
    if (isSlot(p)) {
      slot = p;
      break;
    }
  if (!slot) {
    if (n) slotCache.set(n, null);
    return null;
  }
  while (
    slot.parent?.key &&
    ['panel', 'input_panel'].includes(slot.parent.value.type) &&
    Math.abs(slot.parent.w - slot.w) < 1 &&
    Math.abs(slot.parent.h - slot.h) < 1 &&
    isSlot(slot.parent)
  )
    slot = slot.parent;
  if (n) slotCache.set(n, slot);
  return slot;
}
export function componentFor(n) {
  const slot = slotComponent(n);
  if (slot) return slot;
  if (n.value.type === 'label') {
    for (let p = n.parent; p?.key; p = p.parent)
      if (['edit_box', 'text_edit'].includes(p.value.type)) return p;
    return n;
  }
  for (let p = n; p?.key; p = p.parent)
    if (
      ['button', 'toggle', 'dropdown', 'edit_box', 'slider'].includes(p.value.type) ||
      p.value.hover_control
    )
      return p;
  return n;
}
// Moving a generated cell's template displaces every repeated slot. Move its grid instead.
export function resolvePreviewSelectionTarget(hitControl) {
  if (!hitControl) return null;
  const automatic = n => ['grid', 'stack_panel'].includes(n?.value?.type);
  const unit = componentFor(hitControl);
  let child = unit,
    owner = null;
  // A layout selected explicitly is not promoted into its own parent's layout.
  if (!automatic(unit)) {
    if (automatic(unit.parent)) owner = unit.parent;
    else {
      const cell = unit.parent;
      // Visual content inside an explicitly positioned grid cell is that cell's content.
      // Do not cross ordinary panels, screen matrices, or arbitrary ancestors.
      if (
        cell?.value?.type === 'panel' &&
        cell.kids?.includes(unit) &&
        Array.isArray(cell.value.grid_position) &&
        cell.parent?.value?.type === 'grid'
      ) {
        child = cell;
        owner = cell.parent;
      }
    }
  }
  const target = owner || unit,
    layoutContext = owner
      ? {
          container: owner,
          child,
          kind: owner.value.type,
          generated:
            (child.path || []).some(p => p === '$factory' || p === '$preview') ||
            !!owner.value.collection_name,
        }
      : null;
  return {
    hitControl,
    selectionTarget: target,
    dragTarget: target,
    layoutOwner: owner,
    layoutContext,
    hitControlId: hitControl.key,
    selectionTargetId: target.key,
    dragTargetId: target.key,
    layoutOwnerId: owner?.key || null,
    selectionReason: owner
      ? 'direct-' + owner.value.type
      : unit !== hitControl
        ? 'logical-component'
        : 'individual-control',
  };
}
export function movementOwner(n) {
  return resolvePreviewSelectionTarget(n)?.dragTarget || n;
}
// Resizing a content-sized child inside a managed stack can otherwise change
// the stack's allocation and move unrelated siblings. Freeze only that direct
// child's flow-axis allocation for this local edit; explicit responsive sizes
// keep their authored behavior.
export function flowResizeAllocation(node) {
  for (let child = node; child?.parent?.key; child = child.parent) {
    const stack = child.parent;
    if (stack.value.type !== 'stack_panel') continue;
    const axis = stack.value.orientation === 'horizontal' ? 0 : 1,
      spec = child.sizeSpec?.[axis] ?? child.value.size?.[axis];
    if (spec !== 'default' && !/%c/.test(String(spec ?? ''))) return null;
    const declared = child.raw?.size ?? child.value.size,
      size = Array.isArray(declared) ? [...declared] : ['100%', '100%'];
    size[axis] = axis ? child.h : child.w;
    return { node: child, size };
  }
  return null;
}
export function gridCellOwner(n) {
  for (let p = n; p?.key; p = p.parent) if (p.parent?.value?.type === 'grid') return p;
  return null;
}
export function slotComponents(items) {
  return [
    ...new Map(
      items.filter(isSlot).map(n => {
        const slot = slotComponent(n);
        return [slot.key, slot];
      }),
    ).values(),
  ];
}
export function candidatesAt(
  items,
  point,
  { structural = false, bounds = false, invisible = false, components = true, painted = () => true } = {},
) {
  const found = [];
  const add = n => {
    if (!found.some(x => x.key === n.key)) found.push(n);
  };
  for (const n of [...items].reverse()) {
    if (n.editorHidden || (!invisible && (n.hidden || n.stateHidden || (!bounds && n.alpha <= 0)))) continue;
    if (n.clip && !contains(n.clip, point)) continue;
    const area =
      structural || (bounds && (n.value.type !== 'custom' || !n.value.renderer)) ? rect(n) : drawingRect(n);
    if (!contains(area, point)) continue;
    const visual = [
      'image',
      'label',
      'button',
      'toggle',
      'dropdown',
      'slider',
      'edit_box',
      'text_edit',
      'custom',
    ].includes(n.value.type);
    if (!structural && !bounds && (!visual || !painted(n, point))) continue;
    if (components && !structural) add(componentFor(n));
    add(n);
  }
  return found;
}
export function resizedComponent(node, raw, size) {
  const next = { ...raw, size };
  if (slotComponent(node) === node) {
    next.$cell_image_size = size;
    next.$item_renderer_panel_size = size;
    next.$item_renderer_size = size.map(v => Math.max(1, v - 2));
    const controls = structuredClone(raw.controls || node.raw.controls || []);
    for (const entry of controls)
      for (const [name, value] of Object.entries(entry))
        if (/container_item/.test(name)) {
          value.size = ['100%', '100%'];
        }
    if (controls.length) next.controls = controls;
  }
  return next;
}
