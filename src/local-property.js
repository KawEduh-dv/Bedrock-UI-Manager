import { localOverrideCopy, materializedControlProperties, qualifyNodeControls } from './dependency-tools.js';
import { get, protectedTargetError } from './model.js';
import {
  addressOf,
  definitionUses,
  entryPropertyChanges,
  hasControlOperations,
  hasSubtree,
  insertionCanLeave,
  listChanges,
  modificationPatches,
  operationsEntry,
  overrideAddress,
  overrideEntryKey,
  propertyOverridePatches,
} from './override-plan.js';

// Copiar a árvore herdada para o arquivo só acontece com o sim da pessoa. Quem pede a
// cópia recebe este erro, mostra o que muda e repete a operação dentro de withCopyConsent.
let copyConsent = 0;
export function withCopyConsent(run) {
  copyConsent++;
  try {
    return run();
  } finally {
    copyConsent--;
  }
}
export function copyConsentError(document, node, reason, shared = false, properties) {
  return Object.assign(
    Error(
      'Este controle vem de outra definição e não há como gravar só a alteração. Confirme a cópia para continuar.',
    ),
    { code: 'copy-consent', document, node, reason, shared, properties },
  );
}
export { protectedTargetError };
// Onde o próprio controle está escrito neste arquivo, se estiver.
const declarationPath = (document, node) =>
  node.editable
    ? node.path
    : node.context === document.data && node.originPath && get(document.data, node.originPath)
      ? node.originPath
      : null;
function sharedByDefault(document, node) {
  const definition = (node.originPath || node.path)[0];
  return (
    definitionUses(document.data, definition) +
      (node.context && node.context !== document.data ? definitionUses(node.context, definition) : 0) >
    1
  );
}
// Valor que já vem de uma chave pai/filho do arquivo: só nela a edição tem efeito.
function directPatches(document, node, path, properties) {
  return Object.entries(properties).map(([property, value]) => {
    const origin = node.origins?.[property];
    return origin?.data === document.data &&
      String(origin.path?.[0]).includes('/') &&
      get(document.data, origin.path) !== undefined
      ? { path: origin.path, value }
      : { path: [...path, property], value };
  });
}
function ownedEntry(document, node, index) {
  const location = node.controlOrigins?.[index];
  return location?.data === document.data && location.path.includes('modifications') ? location.path : null;
}
function removableEntry(document, location, name) {
  const at = location.lastIndexOf('modifications');
  return insertionCanLeave(get(document.data, location.slice(0, at + 1)), location[at + 1], name);
}
// Tirar um item que o próprio arquivo inseriu mexe só no `value` daquela modificação.
function ownedEntryRemoval(document, path) {
  if (typeof path.at(-1) !== 'number') return path.slice(0, -1);
  const list = get(document.data, path.slice(0, -1));
  return Array.isArray(list) && list.length > 1 ? path : path.slice(0, -2);
}
function comparePaths(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++)
    if (a[i] !== b[i])
      return typeof a[i] === 'number' ? b[i] - a[i] : String(a[i]).localeCompare(String(b[i]));
  return b.length - a.length;
}
// Quem recebe as operações de lista: a declaração que já usa `modifications` ou a
// camada de baixo do mesmo namespace, que é o caso que a wiki comprova.
function operationsOwner(document, node, path, shared) {
  if (path && hasControlOperations(get(document.data, path))) return { path };
  const written = !path && operationsEntry(document, node);
  if (written) return written;
  const origin = node.origins?.controls;
  if (!origin?.data || origin.data === document.data || origin.data.namespace !== document.data.namespace)
    return null;
  const address = addressOf(origin.data, origin.path.slice(0, -1));
  if (!address) return null;
  // Elemento com outro nome herda a lista: a operação cairia na definição base, que é de todos.
  if (path && !(path.length === 1 && path[0].split('@')[0] === address.key)) return null;
  // Mudar a lista de uma definição usada em vários lugares não é mudar só o que está selecionado.
  if (!path && shared(document, { context: origin.data, originPath: address.path })) return null;
  const entry = overrideEntryKey(document, null, address);
  return { key: address.key, path: entry === undefined ? null : [entry] };
}
function listOperationPatches(document, node, owner, list) {
  const before = qualifyNodeControls(node) || [],
    originals = Array.isArray(node.raw?.controls) ? node.raw.controls : before,
    change = listChanges(before, list, originals);
  if (!change) return null;
  const patches = [],
    operations = [...change.operations],
    dropped = [];
  for (const name of change.removed) {
    const index = before.findIndex(entry => Object.keys(entry)[0].split('@')[0] === name),
      location = ownedEntry(document, node, index);
    if (!location || !removableEntry(document, location, name)) continue;
    dropped.push(ownedEntryRemoval(document, location));
    operations.splice(
      operations.findIndex(row => row.operation === 'remove' && row.control_name === name),
      1,
    );
  }
  for (const row of change.changed) {
    const location = ownedEntry(document, node, row.index);
    if (location) {
      patches.push({ path: location, value: row.after });
      continue;
    }
    const properties = owner.key && entryPropertyChanges(row.before, row.after);
    if (properties) {
      const key = owner.key + '/' + row.name;
      patches.push(
        ...propertyOverridePatches(
          document,
          key,
          Object.keys(document.data).find(name => name.split('@')[0] === key),
          properties,
        ),
      );
      continue;
    }
    if (hasSubtree(row.after) && !copyConsent)
      throw copyConsentError(document, node, 'O filho ' + row.name + ' seria copiado para este arquivo.');
    operations.push({
      array_name: 'controls',
      operation: 'replace',
      control_name: row.name,
      value: [row.after],
    });
  }
  if (operations.length) patches.push(...modificationPatches(document, owner.path, owner.key, operations));
  return [...patches, ...dropped.sort(comparePaths).map(path => ({ path, value: undefined }))];
}
function controlsPatches(document, node, list, path, shared) {
  const declared = path ? get(document.data, path) : null;
  if (Array.isArray(declared?.controls) && !hasControlOperations(declared))
    return [{ path: [...path, 'controls'], value: list }];
  const owner = operationsOwner(document, node, path, shared);
  return owner ? listOperationPatches(document, node, owner, list) : null;
}
// Gravação que o formato comprova. Sem resposta significa que só a cópia resolveria.
export function provedPropertiesPatch(document, node, properties, options) {
  try {
    return provedPlan(document, node, properties, options);
  } catch (error) {
    if (error.code === 'copy-consent') error.properties ??= properties;
    throw error;
  }
}
function provedPlan(document, node, properties, { shared = sharedByDefault } = {}) {
  const { controls, ...plain } = properties,
    list = Array.isArray(controls),
    current = list ? qualifyNodeControls(node) : null,
    inherited = Array.isArray(current) && current.length > 0,
    path = declarationPath(document, node);
  if (path) {
    if (!node.editable && shared(document, node)) return null;
    const items = list ? controlsPatches(document, node, controls, path, shared) : null;
    if (list && !items && inherited) return null;
    return {
      patches: [...directPatches(document, node, path, items ? plain : properties), ...(items || [])],
      scope: node.editable ? 'instance' : 'declaration',
    };
  }
  const address = overrideAddress(node);
  if (!address || address.namespace !== document.data.namespace) return null;
  const items = list ? controlsPatches(document, node, controls, null, shared) : null;
  if (list && !items && inherited) return null;
  const key = overrideEntryKey(document, node, address),
    values = items ? plain : properties;
  return {
    patches: [
      ...(Object.keys(values).length ? propertyOverridePatches(document, address.key, key, values) : []),
      ...(items || []),
    ],
    scope: 'override',
    key: key ?? address.key,
    created: key === undefined,
  };
}
// Edição local: primeiro a forma que o formato comprova, nunca o template compartilhado
// por engano. A cópia da cadeia herdada fica por último e depende de confirmação.
export function localPropertyPatch(document, node, property, value) {
  return localPropertiesPatch(document, node, { [property]: value });
}
export function localPropertiesPatch(document, node, properties, options) {
  if (node.path.some(part => part === '$factory' || part === '$preview'))
    throw Error('Este controle é gerado. Escolha um template ou uma variante de contexto antes de gravar.');
  if (document.readOnly) throw protectedTargetError(document);
  const proved = provedPropertiesPatch(document, node, properties, options);
  if (proved) return proved.patches;
  // Declaração do próprio arquivo que só herda a lista: a cópia fica nela, sem subir para o pai.
  const own = declarationPath(document, node);
  if (own && (node.editable || !(options?.shared ?? sharedByDefault)(document, node))) {
    if (hasControlOperations(get(document.data, own)))
      throw Error(
        'Esta lista é montada com modifications e tem nomes repetidos, então a mudança não pode ser escrita como operação. Edite pelo código.',
      );
    if (!copyConsent)
      throw copyConsentError(
        document,
        node,
        (node.runtimeName || node.name) + ' herda a lista de filhos de outra definição.',
        false,
        properties,
      );
    return directPatches(document, node, own, properties);
  }
  // Antes de perguntar: quem não tem onde gravar recebe a explicação, não uma confirmação.
  const copy = localOverrideCopy(document, node);
  if (!copyConsent)
    throw copyConsentError(
      document,
      node,
      (node.runtimeName || node.name) +
        ' vem da definição ' +
        (node.context?.namespace || '') +
        ' e não está escrito neste arquivo.',
      !!declarationPath(document, node) || overrideAddress(node)?.namespace === document.data.namespace,
      properties,
    );
  if (Array.isArray(properties.controls))
    Object.assign(copy.target, materializedControlProperties(copy.target, properties.controls));
  Object.assign(copy.target, properties);
  return copy.patches();
}
