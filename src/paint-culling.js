import { imageBounds } from './image-fit.js';
const outside = (r, w, h) => r.w <= 0 || r.h <= 0 || r.x >= w || r.y >= h || r.x + r.w <= 0 || r.y + r.h <= 0;
// Cull only known painted bounds. Custom renderers may paint beyond their node.
export function paintOutside(node, width, height) {
  if (node.clip && outside(node.clip, width, height)) return true;
  const v = node.value;
  if (v.type !== 'image' && v.type !== 'label') return false;
  const transformed =
      v.type === 'image' &&
      (v._editorRotation || v._editorScaleX || v._editorScaleY || v._editorFlipX || v._editorFlipY),
    bounds = transformed ? imageBounds(node) : node;
  return outside(bounds, width, height);
}
