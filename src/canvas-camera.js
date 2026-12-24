// View state only: panning and zooming must never edit the document geometry.
export class CanvasCamera {
  constructor({ x = 0, y = 0, zoom = 1, min = 0.0625, max = 128 } = {}) {
    Object.assign(this, { x, y, zoom, min, max });
  }
  world(point) {
    return { x: (point.x - this.x) / this.zoom, y: (point.y - this.y) / this.zoom };
  }
  zoomAt(value, point) {
    if (!Number.isFinite(value) || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return this.zoom;
    const world = this.world(point);
    this.zoom = Math.max(this.min, Math.min(this.max, value));
    this.x = point.x - world.x * this.zoom;
    this.y = point.y - world.y * this.zoom;
    return this.zoom;
  }
  // integer: a fit of 100% or more drops to a whole zoom, so pixel fonts and
  // textures keep even strokes; below 100% the fractional fit stays.
  fit(width, height, contentWidth, contentHeight, padding = 16, integer = false) {
    if (!(width > 0 && height > 0 && contentWidth > 0 && contentHeight > 0)) return;
    const zoom = Math.min(
      this.max,
      (width - padding * 2) / contentWidth,
      (height - padding * 2) / contentHeight,
    );
    this.zoom = Math.max(this.min, integer && zoom >= 1 ? Math.floor(zoom + 1e-9) : zoom);
    this.x = (width - contentWidth * this.zoom) / 2;
    this.y = (height - contentHeight * this.zoom) / 2;
  }
}
