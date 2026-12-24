import { get, object } from './model.js';
import { declaredChain, declaredKey } from './modifications.js';

// Como uma edição em controle herdado entra no pack sem copiar a árvore.
//
// A Bedrock Wiki (JSON UI, Best Practices) comprova duas formas, e as duas ficam no
// arquivo de mesmo namespace da definição:
//   "definição/filho/neto": { só o que mudou }   muda uma propriedade de um filho
//   "definição": { "modifications": [ ... ] }    muda a lista de filhos
// O exemplo da wiki percorre filhos declarados na árvore da própria definição. Ela
// não mostra um caminho que entre em filho vindo só da referência @, então o endereço
// sempre parte da definição que declara o controle e nunca atravessa herança.

const controlOperations = new Set([
  'insert_front',
  'insert_back',
  'insert_before',
  'insert_after',
  'move_front',
  'move_back',
  'move_before',
  'move_after',
  'replace',
  'remove',
]);
// Operação que a prévia aplica na lista de filhos. `swap` não entra: a wiki só o mostra em bindings.
export const appliedControlOperation = m =>
  (m?.array_name ?? (m?.control_name === undefined ? undefined : 'controls')) === 'controls' &&
  controlOperations.has(m.operation);
export const hasControlOperations = declaration =>
  Array.isArray(declaration?.modifications) && declaration.modifications.some(appliedControlOperation);
const localName = name => name.split('@')[0];
const usesControl = (row, name) =>
  row?.control_name === name ||
  (String(row?.operation).startsWith('move_') &&
    [row.value].flat().some(entry => Object.keys(entry || {}).some(key => localName(key) === name)));
// Só uma inserção pode sair do arquivo. Tirar um `replace` devolveria o item que ele substituiu,
// e quem usa o controle como alvo ficaria sem referência.
export const insertionCanLeave = (modifications, index, name) =>
  String(modifications[index]?.operation).startsWith('insert_') &&
  !modifications.some((row, i) => i !== index && usesControl(row, name));
const literal = name => !/[$#(]/.test(localName(name));
// Dois irmãos com o mesmo nome deixam a chave ambígua: não dá para dizer qual o jogo pegaria.
function repeatedName(data, path) {
  for (let i = 1; i < path.length - 1; i++) {
    const list = typeof path[i] === 'number' ? get(data, path.slice(0, i)) : null,
      name = typeof path[i + 1] === 'string' ? localName(path[i + 1]) : null;
    if (
      Array.isArray(list) &&
      name &&
      list.filter(entry => Object.keys(entry || {}).some(key => localName(key) === name)).length > 1
    )
      return true;
  }
  return false;
}
// Endereço do controle declarado em `path` dentro de `data`, ou null se a chave
// pai/filho não consegue apontar para ele.
export function addressOf(data, path) {
  const chain = declaredChain(path);
  if (!chain || !data?.namespace || !get(data, path)) return null;
  if (![chain.definition, ...chain.names].every(literal) || repeatedName(data, path)) return null;
  return { data, path, namespace: data.namespace, key: declaredKey(chain), chain };
}
export function overrideAddress(node) {
  const path = node?.originPath || node?.path;
  if (!path || path.some(part => part === '$factory' || part === '$preview')) return null;
  return addressOf(node.context, path);
}
// Entrada do arquivo que já vale para o controle. Vem das origens do próprio controle,
// o que também acha uma chave escrita à mão, e depois da chave calculada.
export function overrideEntryKey(document, node, address) {
  for (const origin of Object.values(node?.origins || {}))
    if (
      origin?.data === document.data &&
      origin.path?.length === 2 &&
      String(origin.path[0]).includes('/') &&
      object(document.data[origin.path[0]])
    )
      return origin.path[0];
  return Object.keys(document.data).find(key => localName(key) === address.key);
}
// Chave do arquivo que já monta a lista deste controle com operações.
export function operationsEntry(document, node) {
  const address = overrideAddress(node);
  if (address?.namespace !== document.data.namespace) return null;
  const key = overrideEntryKey(document, node, address);
  return key !== undefined && hasControlOperations(document.data[key])
    ? { key: address.key, path: [key] }
    : null;
}
export function propertyOverridePatches(document, key, entryKey, properties) {
  const names = Object.keys(properties),
    written = names.filter(name => properties[name] !== undefined);
  if (entryKey === undefined) {
    if (!written.length)
      throw Error(
        'Este valor vem de uma referência protegida e não há override dele neste arquivo para remover. Defina outro valor.',
      );
    return [{ path: [key], value: Object.fromEntries(written.map(name => [name, properties[name]])) }];
  }
  const entry = document.data[entryKey],
    remaining = Object.keys(entry).filter(name => !Object.hasOwn(properties, name));
  // Sem propriedade nenhuma a entrada não diz mais nada: ela sai junto.
  if (!written.length && !remaining.length) return [{ path: [entryKey], value: undefined }];
  return names.map(name => ({ path: [entryKey, name], value: properties[name] }));
}
export function modificationPatches(document, path, key, operations) {
  const declaration = path ? get(document.data, path) : undefined;
  if (!declaration) return [{ path: [key], value: { modifications: operations } }];
  if (!Array.isArray(declaration.modifications))
    return [{ path: [...path, 'modifications'], value: operations }];
  return operations.map((value, index) => ({
    path: [...path, 'modifications', declaration.modifications.length + index],
    value,
    isArrayInsertion: true,
  }));
}
export function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (object(value))
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(key => JSON.stringify(key) + ':' + stable(value[key]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
const entryKey = entry => Object.keys(entry)[0];
const entryName = entry => localName(entryKey(entry));
// Posições do novo arranjo que já estão em ordem e não precisam se mover.
function fixedPositions(order) {
  const best = order.map(() => 1),
    previous = order.map(() => -1);
  let last = -1;
  order.forEach((value, i) => {
    for (let j = 0; j < i; j++)
      if (order[j] < value && best[j] + 1 > best[i]) {
        best[i] = best[j] + 1;
        previous[i] = j;
      }
    if (last < 0 || best[i] > best[last]) last = i;
  });
  const fixed = new Set();
  for (let i = last; i >= 0; i = previous[i]) fixed.add(i);
  return fixed;
}
// Diferença entre duas listas de `controls` como operações de `modifications`.
// `originals` é a lista como foi escrita, sem qualificar namespaces.
export function listChanges(before, after, originals = before) {
  const single = list =>
    list.every(entry => object(entry) && Object.keys(entry).length === 1) &&
    new Set(list.map(entryName)).size === list.length;
  if (!single(before) || !single(after)) return null;
  const from = before.map(entryName),
    to = after.map(entryName),
    kept = to.filter(name => from.includes(name)),
    operations = [],
    removed = from.filter(name => !to.includes(name));
  for (const name of removed)
    operations.push({ array_name: 'controls', operation: 'remove', control_name: name });
  const fixed = fixedPositions(kept.map(name => from.indexOf(name)));
  kept.forEach((name, index) => {
    if (fixed.has(index)) return;
    const value = [{ [entryKey(after[to.indexOf(name)])]: {} }];
    operations.push(
      index
        ? { array_name: 'controls', operation: 'move_after', control_name: kept[index - 1], value }
        : { array_name: 'controls', operation: 'move_front', value },
    );
  });
  for (let start = 0; start < to.length; start++) {
    if (from.includes(to[start])) continue;
    let end = start;
    while (end + 1 < to.length && !from.includes(to[end + 1])) end++;
    const value = after.slice(start, end + 1);
    operations.push(
      end === to.length - 1
        ? { array_name: 'controls', operation: 'insert_back', value }
        : start === 0
          ? { array_name: 'controls', operation: 'insert_front', value }
          : { array_name: 'controls', operation: 'insert_after', control_name: to[start - 1], value },
    );
    start = end;
  }
  const changed = kept.filter(name => {
    const index = from.indexOf(name),
      next = stable(after[to.indexOf(name)]);
    return next !== stable(before[index]) && next !== stable(originals[index] ?? before[index]);
  });
  return {
    operations,
    removed,
    changed: changed.map(name => ({
      name,
      index: from.indexOf(name),
      before: before[from.indexOf(name)],
      after: after[to.indexOf(name)],
    })),
  };
}
// Propriedades que mudaram num filho. Sem resposta quando a chave de herança muda, uma
// propriedade some ou a lista de filhos dele muda: nenhum desses cabe numa chave pai/filho.
export function entryPropertyChanges(before, after) {
  if (entryKey(before) !== entryKey(after)) return null;
  const from = Object.values(before)[0],
    to = Object.values(after)[0];
  if (!object(from) || !object(to) || Object.keys(from).some(key => !Object.hasOwn(to, key))) return null;
  const properties = Object.fromEntries(
    Object.entries(to).filter(([key, value]) => stable(value) !== stable(from[key])),
  );
  return Object.hasOwn(properties, 'controls') || Object.hasOwn(properties, 'modifications')
    ? null
    : properties;
}
export const hasSubtree = value => {
  if (Array.isArray(value)) return value.some(hasSubtree);
  if (!object(value)) return false;
  return (
    (Array.isArray(value.controls) && value.controls.length > 0) || Object.values(value).some(hasSubtree)
  );
};
// Conta quem aponta para a definição dentro de um arquivo. A definição em si não conta.
export function definitionUses(data, definition) {
  const name = localName(definition),
    qualified = data.namespace + '.' + name;
  let uses = 0;
  const reference = text => text === name || text === qualified,
    visit = value => {
      if (typeof value === 'string') {
        // Texto solto só conta qualificado: "type": "label" não aponta para a definição label.
        if (value === qualified || (value.startsWith('@') && reference(value.slice(1)))) uses++;
      } else if (value && typeof value === 'object')
        for (const [key, child] of Object.entries(value)) {
          if (!Array.isArray(value) && key.includes('@') && !key.startsWith('$'))
            if (reference(key.split('@').slice(1).join('@'))) uses++;
          visit(child);
        }
    };
  visit(data);
  return uses;
}
