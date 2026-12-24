export function platformProfile(mode) {
  if (mode === 'auto') return {};
  const pocket = mode === 'pocket';
  return {
    $desktop_screen: !pocket,
    $pocket_screen: pocket,
    $touch: pocket,
    $keyboard: !pocket,
    $gamepad: false,
    $pocket_edition: pocket,
    $win10_edition: !pocket,
    $is_mobile: pocket,
    $is_desktop: !pocket,
    '#keyboard_being_used': !pocket,
    '#touch_being_used': pocket,
  };
}
export function logicalViewport(width, height, guiScale = 1) {
  if (![width, height, guiScale].every(v => Number.isFinite(v) && v > 0))
    throw Error('Resolução física e escala de GUI precisam ser positivas.');
  return {
    width: Math.max(64, Math.min(4096, Math.floor(width / guiScale))),
    height: Math.max(64, Math.min(4096, Math.floor(height / guiScale))),
    physical: { width, height },
    guiScale,
  };
}
// Explicit calibration only. This is not Minecraft's automatic scale algorithm.
export class ViewportCalibration {
  constructor() {
    this.documents = new WeakMap();
  }
  read(owner, width, height) {
    const previous = this.documents.get(owner),
      scale = previous?.guiScale || 4;
    if (previous && previous.width === width && previous.height === height) return structuredClone(previous);
    return logicalViewport(width * scale, height * scale, scale);
  }
  apply(owner, width, height, scale) {
    const value = logicalViewport(width, height, scale);
    this.documents.set(owner, value);
    return structuredClone(value);
  }
}
export function resizeViewport(initial, dx, dy, { axis = 'both', ratio = false } = {}) {
  const clamp = value => Math.max(64, Math.min(4096, Math.round(value)));
  const width = initial.width + (axis === 'height' ? 0 : dx / initial.zoom);
  const height = initial.height + (axis === 'width' ? 0 : dy / initial.zoom);
  if (!ratio) return { width: clamp(width), height: clamp(height) };

  const useHeight =
    axis === 'height' || (axis === 'both' && Math.abs(dy / initial.height) > Math.abs(dx / initial.width));
  const requestedScale = useHeight ? height / initial.height : width / initial.width;
  const minScale = 64 / Math.min(initial.width, initial.height);
  const maxScale = 4096 / Math.max(initial.width, initial.height);
  const scale = Math.max(minScale, Math.min(maxScale, requestedScale));
  return { width: clamp(initial.width * scale), height: clamp(initial.height * scale) };
}
