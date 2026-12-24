export function nineSlices(sw, sh, dw, dh, border, baseSize = [sw, sh]) {
  const b =
    typeof border === 'number'
      ? [border, border, border, border]
      : Array.isArray(border) && border.length === 2
        ? [border[0], border[1], border[0], border[1]]
        : border;
  if (!Array.isArray(b) || b.length !== 4 || b.some(n => !Number.isFinite(Number(n)) || Number(n) < 0))
    return null;
  let [left, top, right, bottom] = b.map(Number);
  const bw = Number(baseSize?.[0]) || sw,
    bh = Number(baseSize?.[1]) || sh;
  const sx = Math.min(1, bw / Math.max(1, left + right)),
    sy = Math.min(1, bh / Math.max(1, top + bottom));
  left *= sx;
  right *= sx;
  top *= sy;
  bottom *= sy;
  const dx = Math.min(1, dw / Math.max(1, left + right)),
    dy = Math.min(1, dh / Math.max(1, top + bottom));
  const xs = [0, (left * sw) / bw, sw - (right * sw) / bw, sw],
    ys = [0, (top * sh) / bh, sh - (bottom * sh) / bh, sh];
  const xd = [0, left * dx, dw - right * dx, dw],
    yd = [0, top * dy, dh - bottom * dy, dh];
  const result = [];
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) {
      // Vanilla metadata often meets exactly at the central texel (book_back,
      // dialog backgrounds). That texel must stretch rather than leave a hole.
      const width = xs[x + 1] - xs[x],
        height = ys[y + 1] - ys[y];
      const sourceWidth = width > 0 ? width : x === 1 ? 1 : 0,
        sourceHeight = height > 0 ? height : y === 1 ? 1 : 0;
      if (sourceWidth > 0 && sourceHeight > 0 && xd[x + 1] > xd[x] && yd[y + 1] > yd[y])
        result.push({
          sx: Math.min(xs[x], sw - sourceWidth),
          sy: Math.min(ys[y], sh - sourceHeight),
          sw: sourceWidth,
          sh: sourceHeight,
          dx: xd[x],
          dy: yd[y],
          dw: xd[x + 1] - xd[x],
          dh: yd[y + 1] - yd[y],
        });
    }
  return result;
}
