// A comparison is evidence only within a declared equivalent capture context.
// Unknown metadata never becomes a zero-error/native-fidelity result.
const required = [
  'targetVersion',
  'resourceIdentity',
  'screen',
  'state',
  'platform',
  'locale',
  'logicalSize',
  'dpi',
  'guiScale',
  'fontIdentity',
];
export function comparableCaptures(a, b) {
  const reasons = [];
  for (const key of required) {
    const x = a?.context?.[key],
      y = b?.context?.[key];
    if (x === undefined || x === null || x === '' || y === undefined || y === null || y === '')
      reasons.push('unknown:' + key);
    else if (JSON.stringify(x) !== JSON.stringify(y)) reasons.push('different:' + key);
  }
  for (const capture of [a, b]) {
    for (const key of ['dpi', 'guiScale'])
      if (!Number.isFinite(capture?.context?.[key]) || capture.context[key] <= 0)
        reasons.push('invalid:' + key);
    const size = capture?.context?.logicalSize;
    if (!Array.isArray(size) || size.length !== 2 || size.some(v => !Number.isFinite(v) || v <= 0))
      reasons.push('invalid:logicalSize');
    if (
      !Number.isInteger(capture?.width) ||
      !Number.isInteger(capture?.height) ||
      capture.width < 1 ||
      capture.height < 1
    )
      reasons.push('invalid:pixelDimensions');
  }
  if (a?.width !== b?.width || a?.height !== b?.height) reasons.push('different:pixelDimensions');
  return { comparable: !reasons.length, reasons: [...new Set(reasons)] };
}
export function comparePixels(a, b, { threshold = 8 } = {}) {
  const gate = comparableCaptures(a, b);
  if (!gate.comparable) return { ...gate, metrics: null, heatmap: null, overlay: null };
  const count = a.width * a.height;
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 16777216 ||
    a.rgba?.length !== count * 4 ||
    b.rgba?.length !== count * 4
  )
    throw Error('Invalid or excessive RGBA capture');
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 255) throw Error('Invalid pixel threshold');
  const heatmap = new Uint8ClampedArray(count * 4),
    overlay = new Uint8ClampedArray(count * 4);
  let changed = 0,
    total = 0,
    max = 0;
  for (let i = 0; i < count * 4; i += 4) {
    let delta = Math.abs(a.rgba[i + 3] - b.rgba[i + 3]);
    const alpha = (a.rgba[i + 3] + b.rgba[i + 3]) / 2;
    for (let c = 0; c < 3; c++) {
      const x = (a.rgba[i + c] * a.rgba[i + 3]) / 255,
        y = (b.rgba[i + c] * b.rgba[i + 3]) / 255,
        d = Math.abs(x - y);
      total += d;
      delta = Math.max(delta, d);
      overlay[i + c] = alpha ? (((x + y) / 2) * 255) / alpha : 0;
    }
    overlay[i + 3] = alpha;
    max = Math.max(max, delta);
    if (delta > threshold) changed++;
    heatmap[i] = delta;
    heatmap[i + 3] = 255;
  }
  return {
    ...gate,
    metrics: {
      pixels: count,
      changedPixels: changed,
      changedRatio: changed / count,
      meanRGBError: total / (count * 3),
      maxChannelError: max,
      threshold,
    },
    heatmap,
    overlay,
  };
}
export function compareGeometry(reference, candidate) {
  const indexed = rows => {
      const result = new Map();
      for (const row of rows) {
        if (typeof row.id !== 'string' || result.has(row.id))
          throw Error('Geometry requires unique explicit correspondence IDs');
        for (const key of ['x', 'y', 'w', 'h'])
          if (!Number.isFinite(row[key])) throw Error('Invalid geometry');
        result.set(row.id, row);
      }
      return result;
    },
    a = indexed(reference),
    b = indexed(candidate),
    rows = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(id),
      y = b.get(id);
    if (!x || !y) {
      rows.push({ id, state: x ? 'missing' : 'extra' });
      continue;
    }
    rows.push({
      id,
      state: 'paired',
      delta: {
        x: y.x - x.x,
        y: y.y - x.y,
        w: y.w - x.w,
        h: y.h - x.h,
        centerX: y.x + y.w / 2 - x.x - x.w / 2,
        centerY: y.y + y.h / 2 - x.y - x.h / 2,
      },
      layerKnown: x.layer !== undefined && y.layer !== undefined,
      layerChanged: x.layer !== undefined && y.layer !== undefined ? x.layer !== y.layer : null,
      clipChanged:
        x.clip !== undefined && y.clip !== undefined
          ? JSON.stringify(x.clip) !== JSON.stringify(y.clip)
          : null,
    });
  }
  return rows;
}
