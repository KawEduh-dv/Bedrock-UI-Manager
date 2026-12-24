export function imageFit(w, h, sw, sh, mode = 'auto') {
  if (!['contain', 'cover'].includes(mode)) return { x: 0, y: 0, w, h };
  const scale = (mode === 'cover' ? Math.max : Math.min)(w / Math.max(1, sw), h / Math.max(1, sh));
  return { x: (w - sw * scale) / 2, y: (h - sh * scale) / 2, w: sw * scale, h: sh * scale };
}
// Native sprite defaults: keep_ratio=true, fill=false. Tiling and nine-slice
// are handled by their own renderer branches before proportional drawing.
export function nativeImageMode(value) {
  return value.keep_ratio !== false && value.fill !== true ? 'contain' : 'auto';
}
/**
 * How an image fills its control: what the preview draws, what a click hits and what a derived
 * texture bakes. They only agree because all of them ask here.
 *
 * Example: the native rule, with no choice made in the editor.
 *   effectiveImageMode({ type: 'image' }); // 'contain'
 *   effectiveImageMode({ fill: true }); // 'auto', which stretches
 *
 * Example: the choice made in the Transformations panel wins.
 *   imageFit(160, 40, 32, 32, effectiveImageMode({ _editorSizing: 'cover' }));
 *
 * Warning: pass the result to imageFit. Tiling and nine-slice do not go through it, so asking this
 * for them says nothing about what is drawn.
 */
export function effectiveImageMode(value) {
  const chosen = value._editorSizing;
  return chosen && chosen !== 'auto' ? chosen : nativeImageMode(value);
}
// The part of the bitmap a control shows. Native templates use `uv: []` for "no value".
export function imageRegion(value, width, height) {
  const uv = Array.isArray(value.uv) ? value.uv : [],
    size = Array.isArray(value.uv_size) ? value.uv_size : [];
  return {
    x: Number(uv[0]) || 0,
    y: Number(uv[1]) || 0,
    w: Number(size[0]) || width,
    h: Number(size[1]) || height,
  };
}
export const imageTiles = value => !!imageRepeat(value.tiled);
export function imageRepeat(value) {
  return value === true ? 'repeat' : value === 'x' ? 'repeat-x' : value === 'y' ? 'repeat-y' : null;
}
/**
 * The size of one tile of a tiled image in a control of w x h. A repeated axis takes the region
 * times tiled_scale; the axis that does not repeat stretches to the control.
 *
 * Example: csbBannerBackground (300 x 1) with tiled: 'y' in a control 420 wide.
 *   tileSize({ tiled: 'y' }, 300, 1, 420, 50); // { w: 420, h: 1 }
 *   tileSize({ tiled: true, tiled_scale: [2, 2] }, 4, 4, 100, 100); // { w: 8, h: 8 }
 *
 * Warning: drawing, clicking and baking all ask here so they agree. That the free axis stretches
 * in the game is inferred from the samples and still to be confirmed in Minecraft.
 */
export function tileSize(value, regionW, regionH, w, h) {
  const repeat = imageRepeat(value.tiled),
    scale = Array.isArray(value.tiled_scale) ? value.tiled_scale : [],
    factor = axis => (Number(scale[axis]) > 0 ? Number(scale[axis]) : 1);
  return {
    w: repeat === 'repeat-y' ? w : regionW * factor(0),
    h: repeat === 'repeat-x' ? h : regionH * factor(1),
  };
}
// The point of the region under (x, y) of a tiled control of w x h, or null outside it.
export function tiledImagePoint(value, x, y, regionW, regionH, w, h) {
  if (!imageRepeat(value.tiled) || regionW <= 0 || regionH <= 0) return null;
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const tile = tileSize(value, regionW, regionH, w, h);
  return { x: ((x % tile.w) / tile.w) * regionW, y: ((y % tile.h) / tile.h) * regionH };
}
/**
 * A pattern that fills a tiled control from its top left corner: the uv region of `bitmap`,
 * one tile per tileSize().
 *
 * Example:
 *   ctx.fillStyle = tilePattern(ctx, bitmap, value, region, n.w, n.h);
 *
 * Warning: the context must already be translated to the control's corner.
 */
export function tilePattern(ctx, bitmap, value, region, w, h) {
  const width = bitmap.naturalWidth || bitmap.width,
    height = bitmap.naturalHeight || bitmap.height;
  let source = bitmap;
  if (region.x || region.y || region.w !== width || region.h !== height) {
    source = document.createElement('canvas');
    source.width = Math.max(1, Math.round(region.w));
    source.height = Math.max(1, Math.round(region.h));
    source
      .getContext('2d')
      .drawImage(bitmap, region.x, region.y, region.w, region.h, 0, 0, source.width, source.height);
  }
  const tile = tileSize(value, source.width, source.height, w, h),
    pattern = ctx.createPattern(source, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(tile.w / source.width, tile.h / source.height));
  return pattern;
}
export function imageMatrix(n) {
  const v = n.value,
    angle = ((Number(v._editorRotation) || 0) * Math.PI) / 180,
    sx = (Number(v._editorScaleX) || 1) * (v._editorFlipX ? -1 : 1),
    sy = (Number(v._editorScaleY) || 1) * (v._editorFlipY ? -1 : 1),
    a = Math.cos(angle) * sx,
    b = Math.sin(angle) * sx,
    c = -Math.sin(angle) * sy,
    d = Math.cos(angle) * sy,
    p = v._editorPivot || [0.5, 0.5],
    x = n.x + n.w * p[0],
    y = n.y + n.h * p[1];
  return [a, b, c, d, x - a * x - c * y, y - b * x - d * y];
}
export function imagePoint(n, p) {
  const [a, b, c, d, e, f] = imageMatrix(n),
    det = a * d - b * c,
    x = p.x - e,
    y = p.y - f;
  return { x: (d * x - c * y) / det, y: (a * y - b * x) / det };
}
export function imageBounds(n) {
  const [a, b, c, d, e, f] = imageMatrix(n),
    points = [
      [n.x, n.y],
      [n.x + n.w, n.y],
      [n.x + n.w, n.y + n.h],
      [n.x, n.y + n.h],
    ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]),
    xs = points.map(p => p[0]),
    ys = points.map(p => p[1]),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
