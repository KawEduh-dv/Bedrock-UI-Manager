export function guideCandidates(scene, item) {
  const parent = item.parent;
  return [
    parent,
    ...scene.items.filter(
      n => n !== item && n.parent === parent && !n.hidden && !n.stateHidden && !n.editorHidden && n.alpha > 0,
    ),
  ]
    .filter(n => n && n.w > 0 && n.h > 0)
    .slice(0, 257)
    .map(n => ({
      x: [n.x, n.x + n.w / 2, n.x + n.w],
      y: [n.y, n.y + n.h / 2, n.y + n.h],
      bounds: { x: n.x, y: n.y, w: n.w, h: n.h },
      parent: n === parent,
    }));
}
export function snapRect(
  rect,
  candidates,
  { zoom = 1, threshold = 5, handle = null, disabled = false, preserveRatio = false } = {},
) {
  if (disabled || (handle && preserveRatio)) return { rect, guides: [] };
  const next = { ...rect },
    guides = [],
    distance = threshold / Math.max(0.01, zoom);
  for (const [axis, extent, near, far] of [
    ['x', 'w', 'w', 'e'],
    ['y', 'h', 'n', 's'],
  ]) {
    const starts = handle ? (handle.includes(near) ? [0] : handle.includes(far) ? [1] : []) : [0, 0.5, 1];
    let best;
    for (const ratio of starts)
      for (const target of candidates)
        for (const position of target[axis]) {
          const delta = position - (rect[axis] + rect[extent] * ratio);
          if (Math.abs(delta) <= distance && (!best || Math.abs(delta) < Math.abs(best.delta)))
            best = { delta, position, ratio };
        }
    if (!best) continue;
    if (!handle) next[axis] += best.delta;
    else if (best.ratio === 0) {
      next[axis] += best.delta;
      next[extent] -= best.delta;
    } else next[extent] += best.delta;
    if (next[extent] < 1) return { rect, guides: [] };
    guides.push({ axis, position: best.position });
  }
  if (!handle) {
    for (const [axis, extent, cross, crossExtent] of [
      ['x', 'w', 'y', 'h'],
      ['y', 'h', 'x', 'w'],
    ]) {
      const siblings = candidates
        .filter(c => c.bounds && !c.parent)
        .map(c => c.bounds)
        .filter(b => b[cross] < next[cross] + next[crossExtent] && b[cross] + b[crossExtent] > next[cross]);
      const before = siblings
          .filter(b => b[axis] + b[extent] <= next[axis] + distance)
          .sort((a, b) => b[axis] + b[extent] - a[axis] - a[extent])[0],
        after = siblings
          .filter(b => b[axis] >= next[axis] + next[extent] - distance)
          .sort((a, b) => a[axis] - b[axis])[0];
      if (before && after) {
        const from = before[axis] + before[extent],
          to = after[axis],
          ideal = (from + to - next[extent]) / 2;
        if (Math.abs(ideal - next[axis]) <= distance) next[axis] = ideal;
        const center = next[cross] + next[crossExtent] / 2;
        guides.push(
          {
            axis: 'gap-' + axis,
            from,
            to: next[axis],
            cross: center,
            label: Number((next[axis] - from).toFixed(1)),
          },
          {
            axis: 'gap-' + axis,
            from: next[axis] + next[extent],
            to,
            cross: center,
            label: Number((to - next[axis] - next[extent]).toFixed(1)),
          },
        );
      }
    }
  }
  return { rect: next, guides };
}
export function paintGuides(preview, guides) {
  if (!guides?.length) return;
  const ctx = preview.canvas.getContext('2d'),
    { width, height, zoom } = preview.options;
  ctx.save();
  ctx.setTransform(...preview.coordinates().drawing);
  ctx.strokeStyle = '#60d9ee';
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([4 / zoom, 3 / zoom]);
  ctx.beginPath();
  for (const g of guides) {
    if (g.axis === 'x') {
      ctx.moveTo(g.position, 0);
      ctx.lineTo(g.position, height);
    } else if (g.axis === 'y') {
      ctx.moveTo(0, g.position);
      ctx.lineTo(width, g.position);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 11 / zoom + 'px sans-serif';
  ctx.fillStyle = '#60d9ee';
  for (const g of guides.filter(g => g.axis.startsWith('gap-'))) {
    const horizontal = g.axis === 'gap-x',
      point = (a, b) => (horizontal ? [a, b] : [b, a]);
    ctx.beginPath();
    ctx.moveTo(...point(g.from, g.cross));
    ctx.lineTo(...point(g.to, g.cross));
    for (const end of [g.from, g.to]) {
      ctx.moveTo(...point(end, g.cross - 3 / zoom));
      ctx.lineTo(...point(end, g.cross + 3 / zoom));
    }
    ctx.stroke();
    const [x, y] = point((g.from + g.to) / 2, g.cross - 5 / zoom);
    ctx.fillText(String(g.label), x, y);
  }
  ctx.restore();
}
