import { get } from './model.js';
import { evaluate } from './expression.js';
import { localPropertiesPatch, protectedTargetError, provedPropertiesPatch } from './local-property.js';
import { addressOf, overrideAddress, overrideEntryKey, propertyOverridePatches } from './override-plan.js';
import { uniqueName } from './operations.js';
import { editableControls } from './dependency-tools.js';

export const generatedControl = node =>
  (node?.path || []).some(part => part === '$factory' || part === '$preview');
export function controlDefinition(node, registry, property) {
  if (!node) return null;
  const origin = property && node.origins?.[property];
  if (origin?.data && get(origin.data, origin.path.slice(0, -1)))
    return {
      data: origin.data,
      path: origin.path.slice(0, -1),
      property: origin.path.at(-1),
      kind: 'property',
    };
  const path = node.originPath || node.path;
  if (get(node.context, path)) return { data: node.context, path, kind: 'declaration' };
  const reference = evaluate(node.name?.split('@')[1], node.vars || {}),
    definition = typeof reference === 'string' && registry.lookup(reference.replace(/^@/, ''), node.context);
  return definition ? { ...definition, kind: 'template' } : null;
}
export function templateDefinition(node, registry) {
  const reference = evaluate(node?.name?.split('@')[1], node?.vars || {});
  return (
    (typeof reference === 'string' && registry.lookup(reference.replace(/^@/, ''), node.context)) ||
    controlDefinition(node, registry)
  );
}
function parameterDeclaration(node, key) {
  const origin = node.origins?.[key],
    exact = !key.includes('|');
  if (origin)
    return {
      data: origin.data,
      path: origin.path.slice(0, -1),
      property: key,
      kind: 'parameter',
      node,
      exact,
    };
  if (get(node.context, node.originPath || node.path))
    return {
      data: node.context,
      path: node.originPath || node.path,
      property: key,
      kind: 'parameter',
      node,
      exact,
    };
  return null;
}
// `$x` escrito vale até dentro de quem só tem `$x|default`. Então manda a declaração exata
// mais próxima e, sem nenhuma, o default mais externo: um valor gravado nele alcança todos
// os controles de dentro, como os estados de um botão. Repassar "$x": "$x" não declara nada.
export function parameterDefinition(node, parameter) {
  let outermost = null;
  for (let current = node; current?.key; current = current.parent) {
    const raw = current.raw || {},
      keys = Object.keys(raw).filter(name => name.split('|')[0] === parameter),
      exact = keys.find(name => name === parameter && raw[name] !== parameter),
      key = exact ?? keys.find(name => name !== parameter),
      found = key && parameterDeclaration(current, key);
    if (!found) continue;
    if (exact) return found;
    outermost = found;
  }
  return outermost;
}
export function editableTemplateScope(node, registry, editable = data => false) {
  for (let current = node; current?.key; current = current.parent) {
    if (!current.name.includes('@')) continue;
    const reference = evaluate(current.name.split('@')[1], current.vars || {}),
      definition =
        typeof reference === 'string' && registry.lookup(reference.replace(/^@/, ''), current.context);
    if (definition && editable(definition.data)) return { root: current, definition };
  }
  return null;
}
export function templateScopedNode(scope, node, document) {
  const chain = [];
  for (let current = node; current?.key; current = current.parent) {
    chain.unshift(current);
    if (current.key === scope.root.key) break;
  }
  if (chain[0]?.key !== scope.root.key) throw Error('O controle saiu do template selecionado.');
  let parent;
  for (const current of chain) {
    const path = [...scope.definition.path, ...current.path.slice(scope.root.path.length)],
      copy = { ...current, path, parent, editable: current === scope.root || !!get(document.data, path) };
    parent = copy;
  }
  return parent;
}
export function planTemplateEdit(document, scope, node, properties) {
  const target = templateScopedNode(scope, node, document);
  return {
    document,
    path: target.path,
    scope: 'template',
    patches: localPropertiesPatch(document, target, properties),
  };
}
// Definição compartilhada em referência protegida: a mudança entra no pack como override.
function planProtectedDefinition(node, source, properties, writable) {
  const address = addressOf(source.document.data, source.path),
    target = address && writable?.(address);
  if (!target) throw protectedTargetError(source.document, address?.namespace);
  if (Array.isArray(properties.controls)) {
    const proved = provedPropertiesPatch(target, { ...node, editable: false }, properties, {
      shared: () => false,
    });
    if (!proved)
      throw Error(
        'A lista de filhos desta definição não pode ser escrita como operação no pack. Edite pelo código.',
      );
    return { document: target, ...proved };
  }
  const key = overrideEntryKey(target, null, address);
  return {
    document: target,
    patches: propertyOverridePatches(target, address.key, key, properties),
    scope: 'override',
    key: key ?? address.key,
    created: key === undefined,
  };
}
// Toda gravação visual passa por aqui. `writable` acha o arquivo editável do pack para um
// namespace, porque um controle pode ter outro namespace que não o da aba aberta.
export function planControlEdit(
  owner,
  node,
  properties,
  { mode = 'instance', source, writable, shared } = {},
) {
  if (mode === 'definition') {
    if (!source?.document || !source.path || !get(source.document.data, source.path))
      throw Error(
        'A definição de origem não está disponível. Abra a origem ou escolha uma instância válida.',
      );
    if (source.document.readOnly) return planProtectedDefinition(node, source, properties, writable);
    return {
      document: source.document,
      patches: Object.entries(properties).map(([property, value]) => ({
        path: [...source.path, property],
        value,
      })),
      scope: 'definition',
    };
  }
  if (generatedControl(node))
    throw Object.assign(
      Error(
        'Esta célula é gerada pelo runtime. Edite o template compartilhado ou os dados da coleção; um override por índice não existe nesta estrutura JSON UI.',
      ),
      { code: 'generated-instance', definition: node.name },
    );
  const address = overrideAddress(node);
  if (!owner.readOnly) {
    const proved = provedPropertiesPatch(owner, node, properties, { shared });
    if (proved) return { document: owner, ...proved };
  }
  const other = address && writable?.(address);
  if (other && other !== owner) {
    const proved = provedPropertiesPatch(other, { ...node, editable: false }, properties, { shared });
    if (proved) return { document: other, ...proved };
  }
  if (owner.readOnly) throw protectedTargetError(owner, address?.namespace);
  return {
    document: owner,
    patches: localPropertiesPatch(owner, node, properties, { shared }),
    scope: 'instance',
  };
}
export function editChildList(parent, child, operation) {
  if (!Array.isArray(parent.raw.controls))
    throw Error(
      'A lista é dinâmica. Edite seu parâmetro/template ou os dados da coleção; as instâncias não serão convertidas em filhos estáticos.',
    );
  const list = editableControls(parent),
    index = child.path.at(-2);
  if (
    typeof index !== 'number' ||
    !list[index] ||
    !Object.keys(list[index]).some(key => key.split('@')[0] === child.name.split('@')[0])
  )
    throw Error('O filho não pertence à lista real deste controle.');
  if (operation === 'remove') list.splice(index, 1);
  else if (operation === 'duplicate') {
    const [name, value] = Object.entries(list[index])[0],
      id = uniqueName(name, new Set(list.flatMap(entry => Object.keys(entry).map(key => key.split('@')[0])))),
      copy = structuredClone(value);
    if (parent.value.type === 'grid') {
      const [cols, rows] = parent.value.grid_dimensions || [1, 1],
        used = new Set(
          list.map((entry, i) =>
            JSON.stringify(Object.values(entry)[0].grid_position || [i % cols, Math.floor(i / cols)]),
          ),
        );
      let cell;
      for (let i = 0; i < cols * rows; i++) {
        const position = [i % cols, Math.floor(i / cols)];
        if (!used.has(JSON.stringify(position))) {
          cell = position;
          break;
        }
      }
      if (!cell) throw Error('Grid sem célula vazia. Aumente grid_dimensions antes de duplicar.');
      copy.grid_position = cell;
    }
    list.splice(index + 1, 0, { [id]: copy });
  } else {
    const destination = index + (operation === 'up' ? -1 : 1);
    if (destination < 0 || destination >= list.length) return list;
    if (parent.value.type === 'grid') {
      const cols = parent.value.grid_dimensions?.[0] || 1,
        a = Object.values(list[index])[0],
        b = Object.values(list[destination])[0],
        first = a.grid_position || [index % cols, Math.floor(index / cols)],
        second = b.grid_position || [destination % cols, Math.floor(destination / cols)];
      a.grid_position = second;
      b.grid_position = first;
    } else [list[index], list[destination]] = [list[destination], list[index]];
  }
  return list;
}

// Source objects are immutable between edits. Reuse each file's scan and rebuild
// only the inverted map when the registry's active set changes.
export class DefinitionReferenceIndex {
  constructor() {
    this.files = new WeakMap();
    this.revision = -1;
    this.scans = 0;
  }
  scan(data) {
    let records = this.files.get(data);
    if (records) return records;
    records = [];
    const visit = (value, path = [], property = '') => {
      if (typeof value === 'string') {
        const direct =
          [
            'next',
            'grid_item_template',
            'control_name',
            'default_control',
            'hover_control',
            'pressed_control',
            'locked_control',
          ].includes(property) ||
          property === 'anims' ||
          path.includes('control_ids') ||
          property.startsWith('$');
        if (direct && /^(?:@)?[\w]+(?:\.[\w]+)+$/.test(value))
          records.push({
            data,
            path,
            reference: value.replace(/^@/, ''),
            kind: property.startsWith('$') ? 'parameter' : property,
          });
        return;
      }
      if (value && typeof value === 'object')
        for (const [key, child] of Object.entries(value)) {
          const part = Array.isArray(value) ? Number(key) : key,
            next = [...path, part];
          if (typeof key === 'string' && key.includes('@') && !key.startsWith('$'))
            records.push({
              data,
              path: next,
              reference: key.split('@').slice(1).join('@'),
              kind: 'inheritance',
            });
          visit(child, next, Array.isArray(value) ? property : key);
        }
    };
    visit(data);
    this.files.set(data, records);
    this.scans++;
    return records;
  }
  update(registry) {
    if (this.revision === registry.revision) return;
    this.byDefinition = new Map();
    this.pending = [];
    for (const data of registry.documents)
      for (const row of this.scan(data)) {
        const definition = registry.lookup(row.reference, data);
        if (!definition) {
          this.pending.push(row);
          continue;
        }
        const key = definition.data.namespace + '.' + definition.name.split('@')[0];
        if (!this.byDefinition.has(key)) this.byDefinition.set(key, []);
        this.byDefinition.get(key).push({ ...row, definition });
      }
    this.revision = registry.revision;
  }
  uses(definition, registry) {
    this.update(registry);
    return this.byDefinition.get(definition.data.namespace + '.' + definition.name.split('@')[0]) || [];
  }
}
