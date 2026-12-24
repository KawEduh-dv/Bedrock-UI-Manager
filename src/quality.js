export function renderQuality(mode, zoom, dpr = 1) {
  const scale = Math.max(0.01, zoom) * Math.max(1, dpr);
  return {
    scale,
    pixel: mode === 'pixel' || (mode === 'auto' && zoom >= 1),
    smooth: mode === 'high' || (mode === 'auto' && zoom < 1),
  };
}
