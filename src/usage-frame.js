import { walk, get } from './model.js';
import { layout } from './layout.js';
// Controles de cada arquivo que podem usar outra definição, por nome da definição usada
// (`nome@ns.def` ou `$child_control`), na ordem de walk. O app chama usageFrame a cada edição, e
// varrer todos os arquivos do índice custava de 20 a 60 ms com a base vanilla. Cada arquivo é
// varrido uma vez: editar reanalisa o texto e troca o objeto do documento, a mesma premissa do
// DefinitionReferenceIndex (src/referenced-editing.js).
const usesByFile = new WeakMap();
function usesIn(source) {
  let index = usesByFile.get(source);
  if (index) return index;
  index = new Map();
  for (const node of walk(source))
    for (const used of new Set([node.name.split('@')[1], node.value?.$child_control])) {
      if (typeof used !== 'string') continue;
      if (!index.has(used)) index.set(used, []);
      index.get(used).push(node);
    }
  usesByFile.set(source, index);
  return index;
}
// Measure an unambiguous existing containing definition. Distinct actual usage
// sizes require choosing a composition; registry order must not resize a UI.
// This is preview framing, never a source patch.
export function usageFrame(data, root, registry, globals = {}, options = {}) {
  const raw = data?.[root] && registry.resolve(root, data[root], data).value;
  if (
    !['panel', 'stack_panel'].includes(raw?.type) ||
    !Array.isArray(raw.size) ||
    !raw.size.some(x => x === '100%')
  )
    return null;
  let frame;
  const reference = data.namespace + '.' + root.split('@')[0];
  for (const source of registry.documents) {
    for (const node of usesIn(source).get(reference) || []) {
      for (let length = node.path.length; length >= 1; length -= 3) {
        const path = node.path.slice(0, length),
          parent = get(source, path);
        if (!Array.isArray(parent?.size) || !parent.size.every(x => typeof x === 'number' && x > 0)) continue;
        const name = path.at(-1),
          context = { namespace: source.namespace, [name]: parent },
          scene = layout(context, name, registry, parent.size[0], parent.size[1], globals, {
            ...options,
            rootSize: undefined,
            includeHidden: true,
          });
        const item = scene.items.find(n => n.name.split('@')[1] === reference || n.raw === data[root]);
        if (item?.w > 0 && item?.h > 0) {
          const candidate = {
            size: [item.w, item.h],
            namespace: source.namespace,
            path: node.path,
            reference,
          };
          if (frame && candidate.size.some((value, axis) => Math.abs(value - frame.size[axis]) > 0.01))
            return null;
          frame ??= candidate;
          break;
        }
      }
    }
  }
  return frame || null;
}
