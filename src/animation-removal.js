import { concreteValue } from './animation-binding.js';
import { localChainSegments, unreferencedDefinitions } from './animation-chain.js';
export function animationReferences(data, reference) {
  const references = [],
    ambiguous = [];
  const visit = (value, path = [], property = '') => {
    if (Array.isArray(value)) {
      if (property === 'anims') {
        const found = value.filter(v => v === reference).length;
        if (found)
          references.push({ path, value: value.filter(v => v !== reference), kind: 'anims', count: found });
      }
      for (const [index, child] of value.entries()) visit(child, [...path, index], property);
      return;
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) visit(child, [...path, key], key);
      return;
    }
    if (value !== reference) return;
    if (property === 'next') references.push({ path, value: undefined, kind: 'next' });
    else if (['offset', 'size', 'alpha', 'color', 'uv', 'clip_ratio'].includes(property))
      references.push({ path, kind: 'property' });
    else if (property.startsWith('$')) ambiguous.push({ path, value });
  };
  visit(data);
  return { references, ambiguous };
}
// Chaves `filho@ns.nome` (em qualquer nível) que herdam de uma das referências: a base continua em uso
// enquanto elas existirem (ANIM-45, D92).
export function inheritingKeys(data, references) {
  const keys = [];
  const visit = value => {
    if (Array.isArray(value)) for (const item of value) visit(item);
    else if (value && typeof value === 'object')
      for (const [key, child] of Object.entries(value)) {
        const at = key.indexOf('@');
        if (at >= 0 && references.has('@' + key.slice(at + 1))) keys.push(key);
        visit(child);
      }
  };
  visit(data);
  return keys;
}
// `value` entra onde a referência ocupava a propriedade. Sem ele a propriedade sai, porque
// o arquivo não guarda o que havia antes e o `from` da animação não é esse valor.
export function animationRemoval(document, reference, registry, { source = () => null, value } = {}) {
  const id = reference.replace(/^@/, ''),
    dot = id.indexOf('.'),
    namespace = id.slice(0, dot),
    name = id.slice(dot + 1),
    entry = Object.entries(document.data).find(([key]) => key.split('@')[0] === name),
    local = namespace === document.data.namespace && entry;
  const current = animationReferences(document.data, reference),
    external = [],
    inheritors = [];
  for (const data of registry.documents) {
    if (data === document.data) continue;
    const origin = source(data);
    if (origin?.path && origin.path === document.path) continue;
    const uses = animationReferences(data, reference),
      inheritors = inheritingKeys(data, new Set(['@' + id]));
    if (uses.references.length || uses.ambiguous.length || inheritors.length)
      external.push({
        namespace: data.namespace,
        source: origin,
        references: uses.references,
        ambiguous: uses.ambiguous,
        inheritors,
      });
  }
  const patches = current.references.map(row => ({
    path: row.path,
    value: row.kind === 'property' ? value : row.value,
  }));
  if (local) {
    patches.push({ path: [entry[0]], value: undefined });
    // Os segmentos seguintes da cadeia saem junto, salvo os que outro controle ou arquivo ainda usa.
    const after = structuredClone(document.data);
    for (const patch of patches) {
      const parent = patch.path.slice(0, -1).reduce((value, key) => value?.[key], after);
      if (!parent) continue;
      if (patch.value === undefined) delete parent[patch.path.at(-1)];
      else parent[patch.path.at(-1)] = patch.value;
    }
    const segments = unreferencedDefinitions({
      data: { ...after, [entry[0]]: document.data[entry[0]] },
      candidates: localChainSegments(document.data, name),
      replaced: { [entry[0]]: undefined },
      documents: registry.documents.filter(
        data => data !== document.data && !(source(data)?.path && source(data).path === document.path),
      ),
    });
    for (const key of segments) patches.push({ path: [key], value: undefined });
    // Definição que herda desta (e não sai junto com a cadeia) ficaria sem base: a exclusão espera.
    const leaving = new Set(patches.filter(patch => patch.path.length === 1).map(patch => patch.path[0]));
    inheritors.push(
      ...inheritingKeys(document.data, new Set(['@' + id, '@' + name])).filter(key => !leaving.has(key)),
    );
  }
  return {
    local: !!local,
    external,
    ambiguous: current.ambiguous,
    references: current.references,
    inheritors,
    patches,
    canDelete: !!local && !external.length && !current.ambiguous.length && !inheritors.length,
  };
}
// O que pode ficar no lugar da referência escrita na propriedade. A primeira opção é a padrão.
export function removalChoices(points = []) {
  const endpoints = [
    ['from', 'Manter o valor inicial', points[0]?.value],
    ['to', 'Manter o valor final', points.at(-1)?.value],
  ];
  return [
    { id: 'remove', label: 'Remover a propriedade' },
    ...endpoints
      .filter(([, , value]) => concreteValue(value))
      .map(([id, label, value]) => ({ id, label: label + ' · ' + JSON.stringify(value), value })),
  ];
}
