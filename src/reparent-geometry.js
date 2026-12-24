import { gestureLockMessage, gestureLocks, sizeKeepingDynamic } from './gesture-edit.js';
import { childAnchorsEnabled } from './layout.js';
const anchor = value => {
  const s = String(value || 'center');
  return [
    s.includes('left') ? 0 : s.includes('right') ? 1 : 0.5,
    s.includes('top') ? 0 : s.includes('bottom') ? 1 : 0.5,
  ];
};
const add = (x, y) => ({ a: x.a + y.a, b: x.b + y.b }),
  scale = (x, k) => ({ a: x.a * k, b: x.b * k }),
  constant = b => ({ a: 0, b });
function scalar(value, basis, fallback) {
  if (typeof value === 'number') return constant(value);
  const text = typeof value === 'string' ? value.replaceAll(' ', '') : '';
  if (text === 'fill') return basis;
  const m = text.match(/^(-?\d+(?:\.\d+)?)%((?:[+-]\d+(?:\.\d+)?(?:px)?)*)$/);
  if (m) {
    const px = [...(m[2] || '').matchAll(/[+-]\d+(?:\.\d+)?/g)].reduce((sum, m) => sum + Number(m[0]), 0);
    return add(scale(basis, Number(m[1]) / 100), constant(px));
  }
  return constant(fallback);
}
function encode(value) {
  const a = Number(value.a.toPrecision(14)),
    b = Number(value.b.toPrecision(14));
  return Math.abs(a) < 1e-12
    ? b
    : Number((a * 100).toPrecision(14)) + '%' + (Math.abs(b) < 1e-12 ? '' : (b >= 0 ? '+' : '') + b + 'px');
}
function projectAxis(node, destination, axis) {
  const dimension = axis ? 'h' : 'w',
    reference = destination[dimension],
    chain = [];
  for (let n = node; n && n !== destination; n = n.parent) chain.unshift(n);
  if (!chain.length || chain[0].parent !== destination)
    throw Error('O novo pai precisa ser um ancestral válido para converter as coordenadas.');
  let size = { a: 1, b: 0 },
    position = constant(0);
  const childSize = (n, parent, basis) => {
    const available =
      parent.value.type === 'grid'
        ? parent.autoCellSize
          ? constant(parent.autoCellSize[axis])
          : scale(basis, 1 / Math.max(1, Number(parent.value.grid_dimensions?.[axis]) || 1))
        : basis;
    const raw = (n.sizeSpec || n.value.size || [])[axis],
      candidate = scalar(raw, available, n[dimension]);
    return Math.abs(candidate.a * reference + candidate.b - n[dimension]) < 0.01
      ? candidate
      : constant(n[dimension]);
  };
  for (const n of chain) {
    const parent = n.parent,
      nextSize = childSize(n, parent, size),
      from = anchor(n.value.anchor_from)[axis],
      to = anchor(n.value.anchor_to)[axis];
    let next;
    if (parent.value.type === 'grid') {
      const cols = Math.max(1, Number(parent.value.grid_dimensions?.[0]) || 1),
        rows = Math.max(1, Number(parent.value.grid_dimensions?.[1]) || 1),
        index = parent.kids.indexOf(n),
        cell = n.value.grid_position || [index % cols, Math.floor(index / cols)];
      next = add(
        position,
        parent.autoCellSize
          ? constant(cell[axis] * parent.autoCellSize[axis])
          : scale(size, cell[axis] / (axis ? rows : cols)),
      );
    } else if (parent.value.type === 'stack_panel') {
      const primary = parent.value.orientation === 'horizontal' ? 0 : 1;
      if (axis === primary) {
        let cursor = constant(0);
        for (const sibling of parent.kids) {
          if (sibling === n) break;
          cursor = add(cursor, childSize(sibling, parent, size));
        }
        next = add(position, cursor);
      } else
        next = childAnchorsEnabled(parent.value)
          ? add(add(position, scale(size, from)), scale(nextSize, -to))
          : position;
    } else next = add(add(position, scale(size, from)), scale(nextSize, -to));
    next = add(next, scalar(n.value.offset?.[axis], size, n.ownOffset?.[axis] || 0));
    position = next;
    size = nextSize;
  }
  return { position, size };
}
export function reparentGeometry(node, parent, position = node) {
  if (![parent.w, parent.h].every(n => Number.isFinite(n) && n > 0))
    throw Error('O novo pai precisa ter dimensões válidas antes de desagrupar.');
  if (
    node.value.bindings?.some(b =>
      /#(?:offset|size|anchor_from|anchor_to)$/.test(b.binding_name_override || b.target_property_name || ''),
    )
  )
    throw Error('O posicionamento é controlado por binding. Edite essa origem antes de trocar o pai.');
  // A posição é recalculada no novo pai. Valor dinâmico não tem como acompanhar essa conta.
  const dynamicOffset = gestureLocks(node).offset.find(Boolean);
  if (dynamicOffset) throw Error(gestureLockMessage('offset', dynamicOffset));
  const from = node.value.anchor_from || 'center',
    to = node.value.anchor_to || 'center',
    a = anchor(from),
    b = anchor(to),
    offset = [],
    size = [];
  for (let axis = 0; axis < 2; axis++) {
    const projected = projectAxis(node, parent, axis),
      delta = axis ? position.y - node.y : position.x - node.x,
      offsetValue = add(
        add(add(projected.position, constant(delta)), { a: -a[axis], b: 0 }),
        scale(projected.size, b[axis]),
      );
    offset.push(encode(offsetValue));
    size.push(encode(projected.size));
  }
  return { anchor_from: from, anchor_to: to, offset, size: sizeKeepingDynamic(node, size) };
}
export function geometryDifference(a, b, tolerance = 0.01) {
  return (
    !a ||
    !b ||
    ['x', 'y', 'w', 'h'].some(
      k => !Number.isFinite(a[k]) || !Number.isFinite(b[k]) || Math.abs(a[k] - b[k]) > tolerance,
    )
  );
}
export function auditSceneGeometry(scene) {
  const issues = [];
  for (const n of scene.items) {
    if (n.hidden || n.stateHidden) continue;
    if (n.value.grid_position && n.parent?.value?.type !== 'grid')
      issues.push({
        node: n,
        message: 'grid_position fora de Grid: a propriedade não posiciona este controle no pai atual.',
      });
    if (
      n.parent?.key &&
      (!Number.isFinite(n.parent.w) || !Number.isFinite(n.parent.h) || n.parent.w <= 0 || n.parent.h <= 0) &&
      n.w > 0 &&
      n.h > 0
    )
      issues.push({ node: n, message: 'Controle visível em pai com tamanho zero ou inválido.' });
    if (
      n.parent?.w >= scene.viewport?.w &&
      n.parent?.h >= scene.viewport?.h &&
      n.value.anchor_from === 'top_left' &&
      Array.isArray(n.value.offset) &&
      n.value.offset.some(v => typeof v === 'number' && Math.abs(v) > 64)
    )
      issues.push({
        node: n,
        message:
          'Posição fixa em pai do tamanho da tela: confira a resolução lógica/GUI Scale; o controle não acompanha automaticamente uma janela centralizada.',
      });
  }
  return issues;
}
