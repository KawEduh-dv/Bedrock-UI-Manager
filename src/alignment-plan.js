import { selectionBounds } from './selection.js';
import { shiftedDimension } from './drag.js';
import { axisKind, gestureLockMessage } from './gesture-edit.js';
const round = value => Math.round(value * 100) / 100;
export function selectionRoots(nodes) {
  const keys = new Set(nodes.map(node => node.key));
  return nodes.filter(node => {
    for (let parent = node.parent; parent?.key; parent = parent.parent)
      if (keys.has(parent.key)) return false;
    return true;
  });
}
export function alignedOffsets(
  nodes,
  {
    action,
    basis = 'selection',
    viewport,
    values = node => node.raw?.offset ?? node.value.offset,
    gapX = 8,
    gapY = 8,
    columns,
  } = {},
) {
  nodes = selectionRoots(nodes);
  if (!nodes.length) throw Error('Selecione controles para posicionar.');
  if (nodes.some(node => ![node.x, node.y, node.w, node.h].every(Number.isFinite)))
    throw Error('A geometria da seleção não está disponível neste contexto.');
  const bounds = selectionBounds(nodes),
    destinations = new Map(nodes.map(node => [node, { x: node.x, y: node.y }]));
  const frame = node => (basis === 'page' ? viewport : basis === 'parent' ? node.parent : bounds);
  if (['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'].includes(action)) {
    for (const node of nodes) {
      const f = frame(node);
      if (!f || ![f.x, f.y, f.w, f.h].every(Number.isFinite))
        throw Error('Área de alinhamento indisponível.');
      const target = destinations.get(node);
      if (action === 'left') target.x = f.x;
      if (action === 'hcenter') target.x = f.x + (f.w - node.w) / 2;
      if (action === 'right') target.x = f.x + f.w - node.w;
      if (action === 'top') target.y = f.y;
      if (action === 'vcenter') target.y = f.y + (f.h - node.h) / 2;
      if (action === 'bottom') target.y = f.y + f.h - node.h;
    }
  } else if (['horizontal', 'vertical'].includes(action)) {
    if (nodes.length < 3) throw Error('Selecione ao menos três controles para distribuir.');
    const horizontal = action === 'horizontal',
      axis = horizontal ? 'x' : 'y',
      size = horizontal ? 'w' : 'h',
      sorted = nodes.slice().sort((a, b) => a[axis] - b[axis]),
      first = sorted[0][axis],
      last = sorted.at(-1)[axis] + sorted.at(-1)[size],
      gap = (last - first - sorted.reduce((sum, node) => sum + node[size], 0)) / (sorted.length - 1);
    let position = first;
    for (const node of sorted) {
      destinations.get(node)[axis] = position;
      position += node[size] + gap;
    }
  } else if (action === 'spacing-x' || action === 'spacing-y') {
    const horizontal = action === 'spacing-x',
      axis = horizontal ? 'x' : 'y',
      size = horizontal ? 'w' : 'h',
      gap = Number(horizontal ? gapX : gapY);
    if (!Number.isFinite(gap)) throw Error('Espaçamento inválido.');
    const sorted = nodes.slice().sort((a, b) => a[axis] - b[axis]);
    let position = sorted[0][axis];
    for (const node of sorted) {
      destinations.get(node)[axis] = position;
      position += node[size] + gap;
    }
  } else if (action === 'tidy') {
    const cols = Math.max(1, Math.min(nodes.length, Math.round(Number(columns) || Math.sqrt(nodes.length)))),
      sorted = nodes.slice().sort((a, b) => a.y - b.y || a.x - b.x),
      widths = Array(cols).fill(0),
      heights = Array(Math.ceil(nodes.length / cols)).fill(0);
    for (let i = 0; i < sorted.length; i++) {
      widths[i % cols] = Math.max(widths[i % cols], sorted[i].w);
      heights[Math.floor(i / cols)] = Math.max(heights[Math.floor(i / cols)], sorted[i].h);
    }
    if (!Number.isFinite(Number(gapX)) || !Number.isFinite(Number(gapY)))
      throw Error('Espaçamento inválido.');
    const xs = [bounds.x],
      ys = [bounds.y];
    for (let i = 1; i < cols; i++) xs[i] = xs[i - 1] + widths[i - 1] + Number(gapX);
    for (let i = 1; i < heights.length; i++) ys[i] = ys[i - 1] + heights[i - 1] + Number(gapY);
    sorted.forEach((node, i) =>
      Object.assign(destinations.get(node), { x: xs[i % cols], y: ys[Math.floor(i / cols)] }),
    );
  } else throw Error('Comando de posicionamento desconhecido.');
  return nodes
    .map(node => {
      const target = destinations.get(node),
        delta = [target.x - node.x, target.y - node.y],
        source = values(node),
        raw = Array.isArray(source) ? source : Array.isArray(node.value.offset) ? node.value.offset : [0, 0],
        offset = delta.map((change, i) => {
          const value = raw[i] ?? 0;
          if (Math.abs(change) < 0.00001) return value;
          if (typeof value === 'string' && /^-?\d+(?:\.\d+)?(?:px)?$/.test(value.trim()))
            return (
              String(round(Number.parseFloat(value) + change)) + (value.trim().endsWith('px') ? 'px' : '')
            );
          return shiftedDimension(value, change, Number.parseFloat(node.value.offset?.[i]) || 0);
        }),
        dynamicAxis = delta.findIndex(
          (change, i) => Math.abs(change) >= 0.00001 && axisKind(raw[i] ?? 0) === 'dynamic',
        );
      return {
        node,
        values: { offset },
        delta,
        rect: { x: target.x, y: target.y, w: node.w, h: node.h },
        replacesExpression: typeof source === 'string' || dynamicAxis >= 0,
        expression: typeof source === 'string' ? source : raw[dynamicAxis],
      };
    })
    .filter(row => row.delta.some(value => Math.abs(value) > 0.00001));
}
// Alinhar calcula em pixels, então um eixo dinâmico perderia a variável ou a animação.
export function assertAlignmentKeepsValues(rows) {
  const row = rows.find(item => item.replacesExpression);
  if (row) throw Error(gestureLockMessage('offset', String(row.expression)));
}
