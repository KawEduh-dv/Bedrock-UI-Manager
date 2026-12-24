import { intersect } from './layout.js';
import { shiftDimension } from './dimension.js';
export function handleAt(item, point, zoom = 1) {
  if (!item) return null;
  const r = 7 / zoom,
    x = item.x,
    y = item.y,
    w = item.w,
    h = item.h;
  // Em controle menor que duas alças as áreas delas cobririam o interior inteiro: ali o
  // ponteiro move, e as alças continuam ao alcance pelo lado de fora da caixa.
  if ((w < 2 * r || h < 2 * r) && point.x > x && point.x < x + w && point.y > y && point.y < y + h)
    return null;
  let best = null,
    distance = Infinity;
  for (const [name, hx, hy] of [
    ['nw', x, y],
    ['n', x + w / 2, y],
    ['ne', x + w, y],
    ['e', x + w, y + h / 2],
    ['se', x + w, y + h],
    ['s', x + w / 2, y + h],
    ['sw', x, y + h],
    ['w', x, y + h / 2],
  ]) {
    const dx = Math.abs(point.x - hx),
      dy = Math.abs(point.y - hy),
      d = Math.hypot(dx, dy);
    if (dx <= r && dy <= r && d < distance) {
      best = name;
      distance = d;
    }
  }
  return best;
}
export function dragRect(item, dx, dy, handle, keepRatio = false, centered = false) {
  if (!handle) return { x: item.x + dx, y: item.y + dy, w: item.w, h: item.h };
  let left = item.x,
    top = item.y,
    right = item.x + item.w,
    bottom = item.y + item.h;
  if (handle.includes('w')) {
    left = Math.min(right - 1, left + dx);
    if (centered) right = Math.max(left + 1, right - dx);
  }
  if (handle.includes('e')) {
    right = Math.max(left + 1, right + dx);
    if (centered) left = Math.min(right - 1, left - dx);
  }
  if (handle.includes('n')) {
    top = Math.min(bottom - 1, top + dy);
    if (centered) bottom = Math.max(top + 1, bottom - dy);
  }
  if (handle.includes('s')) {
    bottom = Math.max(top + 1, bottom + dy);
    if (centered) top = Math.min(bottom - 1, top - dy);
  }
  if (keepRatio && item.w > 0 && item.h > 0) {
    let w = right - left,
      h = bottom - top;
    const ratio = typeof keepRatio === 'number' ? keepRatio : item.w / item.h;
    if (handle === 'n' || handle === 's') w = h * ratio;
    else if (handle === 'e' || handle === 'w' || Math.abs(w - item.w) >= Math.abs(h - item.h) * ratio)
      h = w / ratio;
    else w = h * ratio;
    if (centered) {
      const cx = item.x + item.w / 2,
        cy = item.y + item.h / 2;
      left = cx - w / 2;
      right = cx + w / 2;
      top = cy - h / 2;
      bottom = cy + h / 2;
    } else {
      if (handle.includes('w')) left = right - w;
      else if (handle.includes('e')) right = left + w;
      else {
        left = item.x + (item.w - w) / 2;
        right = left + w;
      }
      if (handle.includes('n')) top = bottom - h;
      else if (handle.includes('s')) bottom = top + h;
      else {
        top = item.y + (item.h - h) / 2;
        bottom = top + h;
      }
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}
/**
 * Soma pixels a uma medida do arquivo, pelo mesmo parser e no mesmo formato das setas
 * (shiftDimension em src/dimension.js): `50%` vira `50% + 10px`, e a forma sem espaços
 * (`50%+3px`) continua sem espaços. Palavra-chave (`default`, `fill`) ou medida que o parser
 * não lê vira pixels a partir de `fallback`, o valor calculado do eixo (DES-31, DES-33).
 *
 * Exemplo: shiftedDimension('50%x + 50% + 3px', 5) === '50%x + 50% + 8px';
 *          shiftedDimension('default', 10, 33.3) === 43.3.
 */
export function shiftedDimension(value, delta, fallback = 0) {
  return shiftDimension(value, delta) ?? Math.round((fallback + delta) * 1000) / 1000;
}
export function transformScene(scene, item, rect) {
  const affected = new Set(),
    pending = [item];
  while (pending.length) {
    const node = pending.pop();
    if (affected.has(node)) continue;
    affected.add(node);
    pending.push(...(node.kids || []));
  }
  const dx = rect.x - item.x,
    dy = rect.y - item.y,
    copies = new Map(
      scene.items.map(n => [
        n,
        {
          ...n,
          ...(affected.has(n)
            ? { x: n.x + dx, y: n.y + dy, ...(n === item ? { w: rect.w, h: rect.h } : {}) }
            : {}),
        },
      ]),
    );
  for (const [old, n] of copies) {
    n.parent = copies.get(old.parent) || old.parent;
    n.kids = (old.kids || []).map(k => copies.get(k) || k);
    if (n.stateBranch)
      n.stateBranch = { ...n.stateBranch, owner: copies.get(n.stateBranch.owner) || n.stateBranch.owner };
  }
  // Project only geometry while dragging. Resolve expressions/bindings once on commit.
  for (const old of [...affected].sort((a, b) => a.depth - b.depth)) {
    if (old === item) continue;
    const n = copies.get(old),
      p = n.parent,
      op = old.parent;
    if (!p || !op) continue;
    const dw = p.w - op.w,
      dh = p.h - op.h;
    const size = old.value.size || [],
      percent = (v, axis) => {
        const m = typeof v === 'string' && v.trim().match(/^(-?\d+(?:\.\d+)?)%([cxy]?)/);
        return m ? (Number(m[1]) / 100) * (m[2] === 'x' ? dw : m[2] === 'y' ? dh : axis ? dh : dw) : 0;
      };
    n.w = Math.max(0, old.w + percent(size[0], 0));
    n.h = Math.max(0, old.h + percent(size[1], 1));
    const anchor = String(old.value.anchor_to || 'center'),
      from = String(old.value.anchor_from || 'center'),
      factor = (a, low, high) => (a.includes(low) ? 0 : a.includes(high) ? 1 : 0.5);
    n.x =
      old.x +
      p.x -
      op.x +
      dw * factor(from, 'left', 'right') -
      (n.w - old.w) * factor(anchor, 'left', 'right');
    n.y =
      old.y +
      p.y -
      op.y +
      dh * factor(from, 'top', 'bottom') -
      (n.h - old.h) * factor(anchor, 'top', 'bottom');
  }
  // Parents have already been remapped. The depth ordering is the layout's own hierarchy.
  for (const n of [...affected].sort((a, b) => a.depth - b.depth).map(n => copies.get(n))) {
    n.clip = n.parent?.childClip || null;
    n.childClip =
      n.value.clips_children === true || n.value.type === 'scroll_view' ? intersect(n.clip, n) : n.clip;
  }
  return { ...scene, items: scene.items.map(n => copies.get(n)) };
}

// Project a set of disjoint drag targets from one shared starting scene. This
// keeps every target on the same logical delta and prevents parent/child double
// movement while preserving the scene's object relationships for hit testing.
export function transformSceneMany(scene, moves) {
  const changed = new Map();
  for (const { item, dx, dy } of moves) {
    const projected = transformScene(scene, item, { x: item.x + dx, y: item.y + dy, w: item.w, h: item.h }),
      affected = new Set(),
      pending = [item];
    while (pending.length) {
      const node = pending.pop();
      if (affected.has(node.key)) continue;
      affected.add(node.key);
      pending.push(...(node.kids || []));
    }
    for (const node of projected.items) if (affected.has(node.key)) changed.set(node.key, node);
  }
  const items = scene.items.map(old => ({ ...(changed.get(old.key) || old) })),
    byKey = new Map(items.map(n => [n.key, n]));
  for (let i = 0; i < items.length; i++) {
    const old = scene.items[i],
      node = items[i];
    node.parent = old.parent?.key ? byKey.get(old.parent.key) || old.parent : old.parent;
    node.kids = (old.kids || []).map(child => byKey.get(child.key) || child);
    if (old.stateBranch)
      node.stateBranch = {
        ...old.stateBranch,
        owner: byKey.get(old.stateBranch.owner?.key) || old.stateBranch.owner,
      };
  }
  for (const node of [...items].sort((a, b) => a.depth - b.depth)) {
    node.clip = node.parent?.childClip || null;
    node.childClip =
      node.value.clips_children === true || node.value.type === 'scroll_view'
        ? intersect(node.clip, node)
        : node.clip;
  }
  return { ...scene, items };
}

export function imageResizeRatio(node, assets) {
  if (node?.value.type !== 'image') return false;
  const v = node.value;
  // Imagem esticada ou repetida não tem proporção a manter.
  if (v.keep_ratio === false || v.fill === true || (v.tiled !== undefined && v.tiled !== false)) return false;
  if ((v.nineslice_size ?? assets?.textureMetadata(v.texture)?.nineslice_size) !== undefined) return false;
  const image = assets?.images.get(v.texture),
    size = Array.isArray(v.uv_size) ? v.uv_size : [image?.naturalWidth, image?.naturalHeight];
  return Number(size[0]) > 0 && Number(size[1]) > 0
    ? Number(size[0]) / Number(size[1])
    : node.w > 0 && node.h > 0
      ? node.w / node.h
      : false;
}
