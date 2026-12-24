import { reparentGeometry } from './reparent-geometry.js';
import { localPropertiesPatch } from './local-property.js';
import { editableControls, materializedControlProperties } from './dependency-tools.js';
import { hasControlOperations } from './override-plan.js';
import { contains, resolvePreviewSelectionTarget } from './geometry.js';
import { uniqueName } from './operations.js';
const detachedOrigins = new WeakMap();
const flow = n => ['grid', 'stack_panel'].includes(n?.value?.type);
export function flowContext(node) {
  let child = node;
  for (let p = node?.parent; p?.value; child = p, p = p.parent)
    if (flow(p))
      return {
        container: p,
        child,
        generated: child.path.some(p => p === '$factory' || p === '$preview') || !!p.value.collection_name,
        kind: p.value.type,
      };
  return null;
}
export function previewLayoutTarget(node) {
  return resolvePreviewSelectionTarget(node)?.selectionTarget || node;
}
export function gridCell(container, point, clamp = false) {
  const dims = container.value.grid_dimensions || [1, 1],
    cols = Math.max(1, Number(dims[0]) || 1),
    rows = Math.max(1, Number(dims[1]) || 1),
    w = container.autoCellSize?.[0] || container.w / cols,
    h = container.autoCellSize?.[1] || container.h / rows;
  if (!clamp && !contains(container, point)) return null;
  return {
    x: Math.max(0, Math.min(cols - 1, Math.floor((point.x - container.x) / w))),
    y: Math.max(0, Math.min(rows - 1, Math.floor((point.y - container.y) / h))),
    w,
    h,
  };
}
const listOf = editableControls;
function indexOf(list, node) {
  const index = node.path.at(-2);
  if (
    typeof index === 'number' &&
    list[index] &&
    Object.keys(list[index]).some(k => k.split('@')[0] === node.name.split('@')[0])
  )
    return index;
  return list.findIndex(e => Object.keys(e).some(k => k.split('@')[0] === node.name.split('@')[0]));
}
function assertStatic(context) {
  if (!context) throw Error('O controle não pertence a um layout automático.');
  if (context.generated)
    throw Error(
      'Controle gerado por coleção/factory: reorganize os dados da coleção; a operação não criará um slot estático.',
    );
}
export function flowDrop(context, point, clamp = false) {
  const { container: c } = context;
  if (!clamp && !contains(c, point)) return null;
  if (context.kind === 'grid') {
    const cell = gridCell(c, point, clamp);
    return { ...cell, rect: { x: c.x + cell.x * cell.w, y: c.y + cell.y * cell.h, w: cell.w, h: cell.h } };
  }
  const horizontal = c.value.orientation === 'horizontal',
    coordinate = horizontal ? point.x : point.y;
  const index = c.kids.filter(n => coordinate > (horizontal ? n.x + n.w / 2 : n.y + n.h / 2)).length,
    anchor = c.kids[index];
  return {
    index,
    rect: horizontal
      ? { x: anchor?.x ?? c.x + c.w, y: c.y, w: 1, h: c.h }
      : { x: c.x, y: anchor?.y ?? c.y + c.h, w: c.w, h: 1 },
  };
}
/**
 * Nova lista de filhos do contêiner depois de soltar o filho em `point`, como propriedades
 * para gravar (`{ controls }`). Serve para conferir antes onde a gravação cai, como a pergunta
 * da D31 para definição usada em vários lugares (DES-26).
 *
 * Exemplo: reorderFlowProperties(context, { x: 90, y: 10 }) devolve { controls: [b, a, c] }.
 * Exemplo: localPropertiesPatch(doc, context.container, reorderFlowProperties(context, ponto)).
 * Aviso: lança erro com destino fora do layout ou filho gerado por coleção.
 */
export function reorderFlowProperties(context, point, clamp = false) {
  assertStatic(context);
  const { container, child, kind } = context,
    drop = flowDrop(context, point, clamp);
  if (!drop) throw Error('Destino fora do layout. Escolha reorganizar, desanexar ou mover o contêiner.');
  const list = listOf(container),
    index = indexOf(list, child);
  if (index < 0) throw Error('Origem do filho não foi encontrada.');
  if (kind === 'grid') {
    const dimensions = container.value.grid_dimensions || [1, 1],
      cols = Number(dimensions[0]) || 1,
      from = child.value.grid_position || [index % cols, Math.floor(index / cols)],
      target = list.findIndex((entry, i) => {
        const node = container.kids.find(n => indexOf(list, n) === i),
          p = node?.value.grid_position || [i % cols, Math.floor(i / cols)];
        return i !== index && p[0] === drop.x && p[1] === drop.y;
      });
    Object.values(list[index])[0].grid_position = [drop.x, drop.y];
    if (target >= 0) Object.values(list[target])[0].grid_position = [...from];
  } else {
    const target = Math.min(list.length, drop.index),
      [entry] = list.splice(index, 1);
    list.splice(Math.max(0, target - (target > index ? 1 : 0)), 0, entry);
  }
  return { controls: list };
}
export function reorderFlowPatch(document, context, point, clamp = false) {
  return localPropertiesPatch(document, context.container, reorderFlowProperties(context, point, clamp));
}
// A lista de uma cópia já traz o resultado das operações dela. Quando a declaração é do
// próprio arquivo, fundir as duas apagaria as `modifications`, e isso a edição não faz.
function foldOperations(entry, node) {
  if (!hasControlOperations(entry)) return;
  if (node.editable)
    throw Error(
      'A lista deste contêiner é montada com modifications. Mover o filho daqui apagaria essas operações. Edite-as no código.',
    );
  Object.assign(entry, materializedControlProperties(entry, entry.controls));
}
// Expand only the inheritance chain required for editing; keep the source templates intact.
function childrenThrough(destination, container) {
  const list = listOf(destination),
    chain = [];
  for (let n = container; n && n !== destination; n = n.parent) chain.unshift(n);
  let controls = list,
    owner;
  for (const node of chain) {
    const index = indexOf(controls, node);
    if (index < 0) throw Error('Caminho do contêiner herdado não foi encontrado.');
    owner = Object.values(controls[index])[0];
    owner.controls = listOf(node);
    foldOperations(owner, node);
    controls = owner.controls;
  }
  return { list, controls, owner };
}
export function detachFlowPatch(document, context, position) {
  assertStatic(context);
  const { container, child } = context;
  let destination = container.parent;
  while (destination?.value && !['panel', 'screen', 'input_panel'].includes(destination.value.type))
    destination = destination.parent;
  if (!['panel', 'screen', 'input_panel'].includes(destination?.value?.type))
    throw Error('Nenhum painel de posicionamento livre foi encontrado.');
  const materialized = childrenThrough(destination, container),
    index = indexOf(materialized.controls, child);
  if (index < 0) throw Error('Origem do filho indisponível.');
  const entry = materialized.controls[index],
    [oldName, raw] = Object.entries(entry)[0],
    names = new Set(materialized.list.flatMap(e => Object.keys(e).map(k => k.split('@')[0]))),
    name = uniqueName(oldName, names),
    variables = Object.fromEntries(
      (JSON.stringify(child.raw).match(/\$[\w.]+/g) || [])
        .filter(k => Object.hasOwn(child.vars, k) && !k.includes('|'))
        .map(k => [k, child.vars[k]]),
    );
  const detached = {
    ...variables,
    ...raw,
    ...reparentGeometry(child, destination, position),
    layer:
      Math.max(
        child.layer,
        ...(function () {
          const values = [],
            pending = [container],
            seen = new Set();
          while (pending.length) {
            const n = pending.pop();
            if (seen.has(n)) continue;
            seen.add(n);
            values.push(Number(n.layer) || 0);
            pending.push(...(n.kids || []));
          }
          return values;
        })(),
      ) +
      1 -
      destination.layer,
  };
  delete detached.grid_position;
  if (child.collectionName) {
    detached.collection_name = child.collectionName;
    detached.collection_index = child.vars['#collection_index'] || 0;
  }
  materialized.controls.splice(index, 1);
  materialized.list.push({ [name]: detached });
  if (!detachedOrigins.has(document)) detachedOrigins.set(document, new Map());
  detachedOrigins.get(document).set(name, { raw: structuredClone(raw) });
  return {
    patches: localPropertiesPatch(document, destination, { controls: materialized.list }),
    name,
    destination,
    original: raw,
  };
}
export function detachFlowSelectionPatch(document, contexts) {
  if (!Array.isArray(contexts) || contexts.length < 1) throw Error('Selecione filhos do layout.');
  const container = contexts[0].container;
  if (contexts.some(c => c.container !== container)) throw Error('Desanexe um Grid ou Stack Panel por vez.');
  for (const context of contexts) assertStatic(context);
  let destination = container.parent;
  while (destination?.value && !['panel', 'screen', 'input_panel'].includes(destination.value.type))
    destination = destination.parent;
  if (!['panel', 'screen', 'input_panel'].includes(destination?.value?.type))
    throw Error('Nenhum painel de posicionamento livre foi encontrado.');
  const materialized = childrenThrough(destination, container),
    rows = contexts.map(context => {
      const child = context.child,
        index = indexOf(materialized.controls, child);
      if (index < 0) throw Error('Um dos filhos selecionados não foi encontrado na estrutura atual.');
      return {
        child,
        index,
        entry: materialized.controls[index],
        raw: Object.values(materialized.controls[index])[0],
        oldName: Object.keys(materialized.controls[index])[0],
      };
    });
  if (new Set(rows.map(r => r.index)).size !== rows.length)
    throw Error('A seleção contém um filho repetido.');
  const names = new Set(materialized.list.flatMap(e => Object.keys(e).map(k => k.split('@')[0]))),
    pending = [container],
    seen = new Set(),
    layers = [];
  while (pending.length) {
    const n = pending.pop();
    if (seen.has(n)) continue;
    seen.add(n);
    layers.push(Number(n.layer) || 0);
    pending.push(...(n.kids || []));
  }
  const detached = [];
  for (const row of rows) {
    const { child, raw, oldName } = row,
      name = uniqueName(oldName, names),
      variables = Object.fromEntries(
        (JSON.stringify(child.raw).match(/\$[\w.]+/g) || [])
          .filter(k => Object.hasOwn(child.vars, k) && !k.includes('|'))
          .map(k => [k, child.vars[k]]),
      ),
      value = {
        ...variables,
        ...raw,
        ...reparentGeometry(child, destination, child),
        layer: Math.max(child.layer, ...layers) + 1 - destination.layer,
      };
    delete value.grid_position;
    if (child.collectionName) {
      value.collection_name = child.collectionName;
      value.collection_index = child.vars['#collection_index'] || 0;
    }
    detached.push({ name, child, raw, value });
  }
  for (const row of [...rows].sort((a, b) => b.index - a.index)) materialized.controls.splice(row.index, 1);
  for (const row of detached) materialized.list.push({ [row.name]: row.value });
  if (!detachedOrigins.has(document)) detachedOrigins.set(document, new Map());
  for (const row of detached) detachedOrigins.get(document).set(row.name, { raw: structuredClone(row.raw) });
  return {
    patches: localPropertiesPatch(document, destination, { controls: materialized.list }),
    destination,
    items: detached,
  };
}
export function detachNestedControlPatch(document, node) {
  const container = node.parent;
  if (!container?.key) throw Error('O controle não tem um pai editável.');
  return detachFlowPatch(
    document,
    {
      container,
      child: node,
      kind: container.value.type,
      generated:
        node.path.some(p => p === '$factory' || p === '$preview') || !!container.value.collection_name,
    },
    node,
  );
}
export function reattachFlowPatch(document, node, container, point) {
  if (resolvePreviewSelectionTarget(node)?.layoutContext)
    throw Error('Desanexe primeiro o controle do layout atual.');
  if (container.value.collection_name || node.path.some(p => p === '$factory' || p === '$preview'))
    throw Error('Instâncias geradas não podem ser reanexadas como controles estáticos.');
  const destination = node.parent;
  if (!destination?.value || container.parent !== destination)
    throw Error('Para reanexar, o controle e o layout precisam ser irmãos no mesmo painel.');
  const list = listOf(destination),
    index = indexOf(list, node),
    flowIndex = indexOf(list, container);
  if (index < 0 || flowIndex < 0) throw Error('Origem indisponível.');
  const entry = list[index],
    raw = Object.values(entry)[0],
    children = listOf(container),
    drop = flowDrop({ container, kind: container.value.type }, point, true);
  const original = detachedOrigins.get(document)?.get(node.name)?.raw;
  raw.anchor_from = original?.anchor_from || 'top_left';
  raw.anchor_to = original?.anchor_to || 'top_left';
  raw.offset = original?.offset || [0, 0];
  if (container.value.type === 'grid') {
    if (
      children.some((e, i) => {
        const [name] = Object.keys(e);
        const p = Object.values(e)[0].grid_position || [
          i % (container.value.grid_dimensions?.[0] || 1),
          Math.floor(i / (container.value.grid_dimensions?.[0] || 1)),
        ];
        return p[0] === drop.x && p[1] === drop.y && !name.startsWith('espaco_');
      })
    )
      throw Error('Célula ocupada. Escolha uma célula livre.');
    raw.grid_position = [drop.x, drop.y];
    const spacer = children.findIndex(e => {
      const [key, value] = Object.entries(e)[0];
      return (
        key.startsWith('espaco_') &&
        value.grid_position?.[0] === drop.x &&
        value.grid_position?.[1] === drop.y
      );
    });
    if (spacer >= 0) children.splice(spacer, 1, entry);
    else children.push(entry);
  } else {
    delete raw.grid_position;
    const placeholder = children[drop.index] && Object.keys(children[drop.index])[0].startsWith('espaco_');
    children.splice(drop.index, placeholder ? 1 : 0, entry);
  }
  const value = Object.values(list[flowIndex])[0];
  value.controls = children;
  foldOperations(value, container);
  list.splice(index, 1);
  return localPropertiesPatch(document, destination, { controls: list });
}
const generatedNode = node => node.path.some(p => p === '$factory' || p === '$preview');
/**
 * Stacks e grids que podem receber o controle pela ação "Anexar": irmãos dele no mesmo pai,
 * estáticos (sem coleção nem factory). Vazio quando o controle já está num layout automático.
 *
 * Exemplo: reattachTargets(solto).map(n => n.runtimeName); // ['pilha']
 * Exemplo: reattachTargets(filhoDaPilha); // [] (desanexe antes)
 */
export function reattachTargets(node) {
  if (!node?.parent?.value || generatedNode(node) || resolvePreviewSelectionTarget(node)?.layoutContext)
    return [];
  return (node.parent.kids || []).filter(
    kid => kid !== node && flow(kid) && !kid.value.collection_name && !generatedNode(kid),
  );
}
/**
 * Anexa o controle a um stack ou grid irmão sem pedir um ponto: no stack, entra na ordem
 * pela posição atual do centro; no grid, na célula sob o centro ou, se ela estiver ocupada,
 * na primeira célula livre, linha por linha.
 *
 * Aviso: a posição passa a ser decidida pelo layout; anchor e offset voltam aos de antes do
 * desanexar, ou a top_left e [0, 0]. Grid sem célula livre é recusado com explicação.
 */
export function reattachToContainerPatch(document, node, container) {
  const center = { x: node.x + node.w / 2, y: node.y + node.h / 2 };
  if (container.value.type !== 'grid') return reattachFlowPatch(document, node, container, center);
  const dims = container.value.grid_dimensions || [1, 1],
    cols = Math.max(1, Number(dims[0]) || 1),
    rows = Math.max(1, Number(dims[1]) || 1),
    w = container.autoCellSize?.[0] || container.w / cols,
    h = container.autoCellSize?.[1] || container.h / rows,
    points = [center];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      points.push({ x: container.x + (x + 0.5) * w, y: container.y + (y + 0.5) * h });
  for (const point of points)
    try {
      return reattachFlowPatch(document, node, container, point);
    } catch (error) {
      if (!/Célula ocupada/.test(error.message)) throw error;
    }
  throw Error(
    'O grid não tem célula livre. Aumente grid_dimensions ou tire um filho do grid antes de anexar.',
  );
}
