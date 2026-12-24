import { get, keyOf } from './model.js';
import { selectionBounds } from './selection.js';
import { gestureLocks } from './gesture-edit.js';
export function uniqueName(name, names) {
  const [base, ...ref] = name.split('@');
  let id = base,
    i = 2;
  while (names.has(id)) id = base + '_' + i++;
  return id + (ref.length ? '@' + ref.join('@') : '');
}
// Agrupar e desagrupar recalculam posição e tamanho em pixels. Com valor dinâmico
// isso trocaria a variável ou a animação por um número fixo.
function assertFixedGeometry(nodes) {
  for (const node of nodes) {
    const locks = gestureLocks(node),
      lock = [...locks.offset, ...locks.size].find(Boolean);
    if (lock)
      throw Error(
        'Esta operação trocaria uma posição ou um tamanho dinâmico por um número fixo. Edite esse valor no Inspector antes. · ' +
          (node.runtimeName || node.name) +
          ': ' +
          lock,
      );
  }
}
export function prepareGroup(document, nodes, name = 'grupo', stack = false) {
  if (nodes.length < 2) throw Error('Selecione ao menos dois controles irmãos.');
  const parent = nodes[0].parent,
    paths = nodes.map(n => n.path),
    arrayPath = paths[0].slice(0, -2);
  if (['stack_panel', 'grid'].includes(parent.value?.type))
    throw Error('Agrupar neste stack/grid altera o fluxo. Mova os controles para um painel livre antes.');
  if (
    !paths.every(p => keyOf(p.slice(0, -2)) === keyOf(arrayPath)) ||
    !Array.isArray(get(document.data, arrayPath)) ||
    arrayPath.at(-1) !== 'controls'
  )
    throw Error('Agrupamento requer controles irmãos reais no mesmo arquivo.');
  assertFixedGeometry(nodes);
  const bounds = selectionBounds(nodes),
    list = structuredClone(get(document.data, arrayPath)),
    indices = paths.map(p => p.at(-2)),
    names = new Set(list.flatMap(e => Object.keys(e).map(k => k.split('@')[0]))),
    id = uniqueName(name, names);
  const controls = nodes
    .slice()
    .sort((a, b) => a.path.at(-2) - b.path.at(-2))
    .map(n => ({
      [n.path.at(-1)]: {
        ...structuredClone(get(document.data, n.path)),
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: [n.x - bounds.x, n.y - bounds.y],
        size: [n.w, n.h],
      },
    }));
  // A stack cannot preserve arbitrary free positioning. Only accept an existing vertical flow.
  if (stack) {
    let y = 0;
    for (const n of nodes.slice().sort((a, b) => a.y - b.y)) {
      if (Math.abs(n.x - bounds.x) > 0.5 || Math.abs(n.y - bounds.y - y) > 0.5)
        throw Error(
          'Os controles não formam uma pilha vertical contínua. Use um painel para preservar a aparência.',
        );
      y += n.h;
    }
    controls.sort((a, b) => Object.values(a)[0].offset[1] - Object.values(b)[0].offset[1]);
    controls.forEach(e => (Object.values(e)[0].offset = [0, 0]));
  }
  const next = list.filter((_, i) => !indices.includes(i));
  next.splice(Math.min(...indices), 0, {
    [id]: {
      type: stack ? 'stack_panel' : 'panel',
      anchor_from: 'top_left',
      anchor_to: 'top_left',
      offset: [bounds.x - parent.x, bounds.y - parent.y],
      size: [bounds.w, bounds.h],
      controls,
    },
  });
  return [{ path: arrayPath, value: next }];
}
export function prepareUngroup(document, node, scene, { allowFlow = false } = {}) {
  const path = node.path,
    arrayPath = path.slice(0, -2),
    list = get(document.data, arrayPath),
    raw = get(document.data, path);
  if (!Array.isArray(list) || arrayPath.at(-1) !== 'controls' || !Array.isArray(raw?.controls))
    throw Error('Selecione um grupo real com filhos.');
  const flow = ['stack_panel', 'grid'].includes(node.parent.value?.type);
  if (flow && !allowFlow) throw Error('Desagrupar neste stack/grid mudaria o fluxo dos irmãos.');
  assertFixedGeometry(node.kids);
  const existing = new Set(
      list.filter((_, i) => i !== path.at(-2)).flatMap(e => Object.keys(e).map(k => k.split('@')[0])),
    ),
    entries = [];
  for (const child of node.kids) {
    const value = get(document.data, child.path);
    if (!value) throw Error('Filho herdado ou gerado: edite sua definição antes de desagrupar.');
    const id = child.path.at(-1);
    if (existing.has(id.split('@')[0])) throw Error('Há identificadores duplicados no destino: ' + id);
    existing.add(id.split('@')[0]);
    entries.push({
      [id]: {
        ...structuredClone(value),
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: flow ? [0, 0] : [child.x - node.parent.x, child.y - node.parent.y],
        size: [child.w, child.h],
      },
    });
  }
  const next = structuredClone(list);
  next.splice(path.at(-2), 1, ...entries);
  const patches = [{ path: arrayPath, value: next }];
  if (flow && node.parent.value.type === 'stack_panel')
    for (const entry of entries) delete Object.values(entry)[0].grid_position;
  if (flow && node.parent.value.type === 'grid') {
    const dimensions = get(document.data, node.parent.path)?.grid_dimensions;
    if (
      !Array.isArray(dimensions) ||
      dimensions.length !== 2 ||
      !dimensions.every(n => Number.isInteger(n) && n > 0)
    )
      throw Error(
        'O grid usa dimensões dinâmicas ou herdadas. Edite a definição ou use um painel intermediário antes de desagrupar.',
      );
    next.forEach((entry, index) => {
      Object.values(entry)[0].grid_position = [index % dimensions[0], Math.floor(index / dimensions[0])];
    });
    const rows = Math.max(dimensions[1], Math.ceil(next.length / dimensions[0]));
    if (rows !== dimensions[1])
      patches.push({ path: [...node.parent.path, 'grid_dimensions'], value: [dimensions[0], rows] });
  }
  return patches;
}
export function copyControl(document, path) {
  const value = get(document.data, path);
  if (!value || typeof value !== 'object') throw Error('Selecione um controle real.');
  return { namespace: document.data.namespace, name: path.at(-1), value: structuredClone(value) };
}
export function preparePaste(document, path, payload) {
  const parent = get(document.data, path);
  if (!parent || !payload) throw Error('Copie um controle e selecione um contêiner de destino.');
  const list = structuredClone(parent.controls || []),
    names = new Set(list.flatMap(e => Object.keys(e).map(k => k.split('@')[0]))),
    name = uniqueName(payload.name, names),
    value = structuredClone(payload.value);
  function qualify(v) {
    if (Array.isArray(v)) return v.map(qualify);
    if (v && typeof v === 'object')
      return Object.fromEntries(
        Object.entries(v).map(([k, x]) => [
          k.includes('@') ? k.replace(/@([\w]+)$/, '@' + payload.namespace + '.$1') : k,
          qualify(x),
        ]),
      );
    if (typeof v === 'string' && /^@[\w]+$/.test(v) && payload.namespace)
      return '@' + payload.namespace + '.' + v.slice(1);
    return v;
  }
  const qualified =
    name.includes('@') && !name.split('@')[1].includes('.') && payload.namespace
      ? name.replace('@', '@' + payload.namespace + '.')
      : name;
  list.push({ [qualified]: qualify(value) });
  return [{ path: [...path, 'controls'], value: list }];
}
