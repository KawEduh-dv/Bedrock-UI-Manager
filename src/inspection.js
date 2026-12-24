import { drawingRect, resolvePreviewSelectionTarget } from './geometry.js';
import { shiftedDimension } from './drag.js';
import { gestureLockMessage, gestureLocks } from './gesture-edit.js';
export function sizingReference(n) {
  const parent = n.parent || {},
    grid = parent.value?.type === 'grid',
    cols = Math.max(1, Number(parent.value?.grid_dimensions?.[0]) || 1),
    rows = Math.max(1, Number(parent.value?.grid_dimensions?.[1]) || 1);
  return {
    declarado: n.sizeSpec || n.value.size || ['default', 'default'],
    referência: parent.runtimeName || parent.name || 'viewport',
    dimensõesPai: [parent.w, parent.h],
    basePercentual: grid ? parent.autoCellSize || [parent.w / cols, parent.h / rows] : [parent.w, parent.h],
    dimensõesCalculadas: [n.w, n.h],
    mínimo: n.value.min_size,
    máximo: n.value.max_size,
    regra: grid
      ? 'Percentuais referem-se à alocação da célula do Grid.'
      : 'Percentuais referem-se ao tamanho lógico do pai; %x/%y usam o eixo cruzado do próprio controle. Restrições min/max se aplicam após o cálculo.',
  };
}
export function describeControl(n, source = {}) {
  const chain = [];
  for (let p = n; p?.key; p = p.parent)
    chain.unshift((p.runtimeName || p.name) + ' [' + (p.value?.type || 'tipo não resolvido') + ']');
  const owner = resolvePreviewSelectionTarget(n)?.layoutOwner,
    layoutOwner = owner
      ? { id: owner.key, nome: owner.runtimeName || owner.name, tipo: owner.value.type }
      : null;
  const parent = n.parent?.key ? n.parent : null,
    flow = ['stack_panel', 'grid'].includes(parent?.value?.type);
  return {
    identificador: n.runtimeName || n.name,
    instanceId: n.key,
    parentId: n.parent?.key || null,
    layoutOwnerId: layoutOwner?.id || null,
    proprietárioLayout: layoutOwner,
    tipo: n.value.type,
    arquivo: source.document?.name || 'Fonte indexada',
    namespace: n.context?.namespace,
    caminhoJSON: source.path || n.originPath || n.path,
    hierarquia: chain,
    pai: parent?.runtimeName || parent?.name || 'viewport',
    layoutPai: parent?.value?.type || 'viewport',
    posição: [n.x, n.y],
    posiçãoLayout: n.layoutPosition,
    posiçãoLocal: n.localPosition,
    offsetAplicado: n.ownOffset,
    posiçãoGlobal: n.globalPosition,
    retânguloVisual: drawingRect(n),
    retânguloInteração: n.clip ? { visual: drawingRect(n), recorte: n.clip } : drawingRect(n),
    dimensões: [n.w, n.h],
    cálculoTamanho: sizingReference(n),
    anchor_from: n.value.anchor_from || 'center',
    anchor_to: n.value.anchor_to || 'center',
    offset: n.value.offset || [0, 0],
    size: n.value.size || ['default', 'default'],
    visível: !n.hidden && !n.stateHidden && n.alpha > 0,
    alpha: n.alpha,
    papel: ['panel', 'stack_panel', 'grid', 'input_panel'].includes(n.value.type)
      ? 'estrutural'
      : n.value.type === 'factory'
        ? 'dados'
        : 'visual',
    bindings: n.raw.bindings || [],
    variáveis: Object.fromEntries(
      Object.entries(n.vars).filter(([k]) => k.startsWith('$') && JSON.stringify(n.raw).includes(k)),
    ),
    diagnóstico: flow
      ? `Posição-base calculada pelo ${parent.value.type} ${parent.runtimeName || parent.name}. Offset desloca o filho sem reorganizar irmãos. Reordene os filhos ou edite o pai para mudar o fluxo.`
      : 'Posição determinada por âncoras e offset.',
    limitação:
      n.value.type === 'custom' ? 'Renderer nativo: representação local pode ser parcial.' : undefined,
  };
}
export function positionPatch(n, raw, axis, value) {
  if (!Number.isFinite(value)) throw Error('Informe uma coordenada finita.');
  const lock = gestureLocks(n).offset[axis];
  if (lock) throw Error(gestureLockMessage('offset', lock));
  const declared = n.raw?.offset ?? n.value.offset,
    next = Array.isArray(declared) ? [...declared] : [0, 0];
  next[axis] = shiftedDimension(next[axis], value - (axis ? n.y : n.x));
  return { ...raw, offset: next };
}
export function reorderPatch(parent, child, direction) {
  const list = structuredClone(parent.controls || []),
    i = list.findIndex(e =>
      Object.keys(e).some(k => k.split('@')[0] === (child.runtimeName || child.name.split('@')[0])),
    ),
    j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) throw Error('Não há irmão nessa direção na definição do pai.');
  [list[i], list[j]] = [list[j], list[i]];
  return list;
}
