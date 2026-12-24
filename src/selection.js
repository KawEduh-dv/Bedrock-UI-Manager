import { drawingRect, componentFor } from './geometry.js';
import { visualNode } from './preview-state.js';
export function marquee(
  items,
  rect,
  { contained = true, structural = false, descendants = false, components = false } = {},
) {
  if (components) items = [...new Set(items.map(n => componentFor(n)))];
  const hits = items
    .filter(
      n =>
        !n.hidden &&
        !n.stateHidden &&
        !n.editorHidden &&
        n.alpha > 0 &&
        n.w > 0 &&
        n.h > 0 &&
        (structural || visualNode(n)),
    )
    .filter(n => {
      const r = structural ? n : drawingRect(n);
      if (!r) return false;
      const x = Math.max(r.x, n.clip?.x ?? r.x),
        y = Math.max(r.y, n.clip?.y ?? r.y),
        right = Math.min(r.x + r.w, n.clip ? n.clip.x + n.clip.w : Infinity),
        bottom = Math.min(r.y + r.h, n.clip ? n.clip.y + n.clip.h : Infinity);
      if (right <= x || bottom <= y) return false;
      return contained
        ? x >= rect.x && y >= rect.y && right <= rect.x + rect.w && bottom <= rect.y + rect.h
        : x < rect.x + rect.w && right > rect.x && y < rect.y + rect.h && bottom > rect.y;
    });
  if (descendants) return hits;
  const keys = new Set(hits.map(n => n.key));
  return hits.filter(n => {
    for (let p = n.parent; p?.key; p = p.parent) if (keys.has(p.key)) return false;
    return true;
  });
}
export function selectionBounds(nodes) {
  if (!nodes.length) return null;
  const x = Math.min(...nodes.map(n => n.x)),
    y = Math.min(...nodes.map(n => n.y));
  return {
    x,
    y,
    w: Math.max(...nodes.map(n => n.x + n.w)) - x,
    h: Math.max(...nodes.map(n => n.y + n.h)) - y,
  };
}
export class MarqueeTool {
  constructor(canvas, host) {
    this.host = host;
    this.enabled = false;
    this.contained = true;
    this.structural = false;
    this.descendants = false;
    const outline = document.createElement('div');
    outline.className = 'marquee-outline';
    outline.hidden = true;
    document.body.append(outline);
    this.outline = outline;
    canvas.addEventListener(
      'pointerdown',
      e => {
        if ((!this.enabled && !e.ctrlKey && !e.metaKey) || e.button !== 0 || host.interacting?.()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        host.suspend?.();
        this.start = host.point(e);
        this.client = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
        outline.hidden = false;
        this.move(e);
      },
      true,
    );
    this.move = e => {
      if (!this.start) return;
      e.stopImmediatePropagation();
      this.end = host.point(e);
      Object.assign(outline.style, {
        left: Math.min(e.clientX, this.client.x) + 'px',
        top: Math.min(e.clientY, this.client.y) + 'px',
        width: Math.abs(e.clientX - this.client.x) + 'px',
        height: Math.abs(e.clientY - this.client.y) + 'px',
      });
    };
    canvas.addEventListener('pointermove', this.move, true);
    canvas.addEventListener(
      'pointerup',
      e => {
        if (!this.start) return;
        e.stopImmediatePropagation();
        const a = this.start,
          b = this.end || a,
          contained = b.x >= a.x;
        if (Math.hypot(e.clientX - this.client.x, e.clientY - this.client.y) < 4 && host.click) {
          host.click(e);
          this.cancel();
          return;
        }
        host.select(
          marquee(
            host.items(),
            { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) },
            { ...this, contained, components: host.components?.() },
          ),
          { add: e.shiftKey, subtract: e.altKey },
        );
        this.cancel();
      },
      true,
    );
    this.cancel = () => {
      this.start = null;
      this.end = null;
      outline.hidden = true;
    };
    canvas.addEventListener('pointercancel', this.cancel, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.cancel();
    });
  }
}

export function nearestParentPanel(node) {
  for (let parent = node?.parent; parent?.key; parent = parent.parent)
    if (parent.value?.type === 'panel') return parent;
  return node?.parent?.key ? node.parent : node;
}
export function modifiedSelection(
  keys,
  active,
  hit,
  { ctrlKey = false, metaKey = false, shiftKey = false } = {},
) {
  const node = shiftKey ? nearestParentPanel(hit) : hit;
  if (!node) return { keys: new Set(), active: null };
  const additive = ctrlKey || metaKey,
    next = additive ? new Set(keys?.size ? keys : active ? [active.key] : []) : new Set();
  if (additive && next.has(node.key)) next.delete(node.key);
  else next.add(node.key);
  return { keys: next, active: next.has(node.key) ? node : null };
}
