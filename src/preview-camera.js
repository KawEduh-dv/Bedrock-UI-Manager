import { CanvasCamera } from './canvas-camera.js';
import './preview-camera.css';
// One view per document and mode. Coordinates remain in CSS pixels; JSON layout
// and exported renders never depend on this camera.
export class PreviewCamera {
  constructor(viewport, canvas) {
    this.viewport = viewport;
    this.canvas = canvas;
    this.documents = new WeakMap();
    viewport.classList.add('preview-camera');
  }
  sync(owner, width, height, zoom, game = false) {
    const w = this.viewport.clientWidth,
      h = this.viewport.clientHeight;
    if (!owner || !w || !h) return;
    let modes = this.documents.get(owner);
    if (!modes) {
      modes = {};
      this.documents.set(owner, modes);
    }
    const mode = game ? 'game' : 'design';
    let view = modes[mode];
    if (!view) {
      view = modes[mode] = {
        camera: new CanvasCamera({
          x: (w - width * zoom) / 2,
          y: (h - height * zoom) / 2,
          zoom,
          min: 0.025,
          max: 64,
        }),
        w,
        h,
      };
    }
    const c = view.camera;
    if (view.w !== w || view.h !== h) {
      c.x += (w - view.w) / 2;
      c.y += (h - view.h) / 2;
      view.w = w;
      view.h = h;
    }
    if (c.zoom !== zoom) c.zoomAt(zoom, { x: w / 2, y: h / 2 });
    this.current = view;
    this.place();
    return c;
  }
  place() {
    if (this.current) {
      const c = this.current.camera;
      this.canvas.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)';
    }
  }
  pan(x, y) {
    if (!this.current) return;
    this.current.camera.x = x;
    this.current.camera.y = y;
    this.place();
  }
  zoom(value, point) {
    if (!this.current) return;
    const z = this.current.camera.zoomAt(value, point);
    this.place();
    return z;
  }
  fit(width, height, padding = 24, integer = false) {
    if (!this.current) return;
    const w = this.viewport.clientWidth;
    const h = this.viewport.clientHeight;
    if (!(w > 0 && h > 0 && width > 0 && height > 0)) return;
    this.current.camera.fit(w, h, width, height, padding, integer);
    // A fit already centers against the current viewport. The following sync
    // must not apply the same resize displacement a second time.
    this.current.w = w;
    this.current.h = h;
    this.place();
    return this.current.camera.zoom;
  }
}
export function peeledLayerKeys(items, count = 0) {
  const visible = items.filter(n => !n.hidden && !n.stateHidden && n.alpha > 0),
    layers = [...new Set(visible.map(n => n.layer))].sort((a, b) => b - a),
    hidden = new Set(layers.slice(0, Math.max(0, count)));
  return { keys: new Set(visible.filter(n => hidden.has(n.layer)).map(n => n.key)), layers };
}
