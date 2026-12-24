import { drawingRect, contains, isSlot } from './geometry.js';
// Editor-only state: never serialize these values into a resource pack.
export class PreviewState {
  constructor() {
    this.documents = new WeakMap();
  }
  forDocument(document) {
    if (!this.documents.has(document)) this.documents.set(document, new Map());
    return this.documents.get(document);
  }
  set(document, key, property, value) {
    const map = this.forDocument(document),
      next = { ...map.get(key) };
    if (value === undefined) delete next[property];
    else next[property] = value;
    if (Object.keys(next).length) map.set(key, next);
    else map.delete(key);
  }
  reveal(document, node) {
    for (let n = node; n?.key; n = n.parent) {
      this.set(document, n.key, 'visible', true);
      this.set(document, n.key, 'ignored', false);
      this.set(document, n.key, 'alpha', 1);
    }
  }
}
export function visualNode(n) {
  const v = n.value;
  return v.type === 'image'
    ? !!v.texture || !!v.hover_control
    : v.type === 'label'
      ? !!String(v.text ?? '')
      : v.type === 'custom'
        ? !!drawingRect(n)
        : ['button', 'toggle', 'edit_box', 'text_edit'].includes(v.type) || isSlot(n);
}
export function hitNode(items, point, structural = false, painted = () => true, includeInvisible = false) {
  return [...items]
    .reverse()
    .find(
      n =>
        (includeInvisible || (!n.hidden && !n.editorHidden && n.alpha > 0)) &&
        (structural || visualNode(n)) &&
        (!n.clip || inside(n.clip, point)) &&
        contains(structural ? n : drawingRect(n), point) &&
        (structural || painted(n, point)),
    );
}
function inside(n, p) {
  return n.w > 0 && n.h > 0 && p.x >= n.x && p.x <= n.x + n.w && p.y >= n.y && p.y <= n.y + n.h;
}
// clip_ratio is the removed fraction, rather than a scale applied to the bitmap.
export function clippedRect(n) {
  const ratio = Math.max(0, Math.min(1, Number(n.value.clip_ratio) || 0));
  const r = { x: n.x, y: n.y, w: n.w, h: n.h };
  switch (n.value.clip_direction || 'left') {
    case 'right':
      r.x += r.w * ratio;
      r.w *= 1 - ratio;
      break;
    case 'up':
    case 'top':
      r.h *= 1 - ratio;
      break;
    case 'down':
    case 'bottom':
      r.y += r.h * ratio;
      r.h *= 1 - ratio;
      break;
    default:
      r.w *= 1 - ratio;
  }
  return r;
}
