import { collectionName } from './collection-name.js';
import { identifier } from './expression.js';
export function scenarioSchema(scene) {
  const collections = new Map(),
    features = new Set();
  const get = name => {
    if (!collections.has(name))
      collections.set(name, {
        name,
        fields: new Map(),
        dimensions: new Set(),
        dimensionLayouts: new Map(),
        controls: [],
      });
    return collections.get(name);
  };
  for (const node of scene?.items || []) {
    const vars = node.vars || {},
      bindings = Array.isArray(node.raw.bindings) ? node.raw.bindings : [],
      collection =
        collectionName(node.raw.collection_name, vars) || collectionName(node.collectionName, vars);
    if (typeof collection === 'string' && /^[\w.]+$/.test(collection)) {
      const row = get(collection);
      row.controls.push(node.runtimeName);
      const key = identifier(node.raw.grid_dimension_binding, vars);
      if (typeof key === 'string' && key.startsWith('#')) {
        row.dimensions.add(key);
        row.dimensionLayouts.set(key, { direction: node.value.grid_fill_direction });
      }
    }
    for (const binding of bindings) {
      const source = identifier(binding.binding_name, vars),
        name = collectionName(binding.binding_collection_name, vars),
        target = identifier(
          binding.binding_name_override || binding.target_property_name || binding.binding_name,
          vars,
        );
      if (typeof source === 'string' && source.startsWith('#')) features.add(source);
      if (
        !['collection', 'collection_details'].includes(identifier(binding.binding_type, vars)) ||
        typeof name !== 'string' ||
        !/^[\w.]+$/.test(name) ||
        typeof source !== 'string' ||
        !/^#[\w.]+$/.test(source)
      )
        continue;
      const kind =
        target === '#text' || (node.value.type === 'label' && identifier(node.raw.text, vars) === source)
          ? 'text'
          : target === '#texture'
            ? 'texture'
            : /visible|enabled|state/.test(target)
              ? 'boolean'
              : /color/.test(target)
                ? 'color'
                : /size|dimensions|uv|offset/.test(target)
                  ? 'vector'
                  : /alpha|ratio|progress|count|amount/.test(target)
                    ? 'number'
                    : 'unknown';
      get(name).fields.set(source, { key: source, target, kind });
    }
  }
  return { collections, features };
}
export function schemaRows(schema, count, seed = 1) {
  let state = Number(seed) || 1;
  return Array.from({ length: Math.max(0, Math.min(500, Number(count) || 0)) }, (_, index) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Object.fromEntries(
      [...schema.fields.values()].map(({ key, kind }) => [
        key,
        kind === 'text'
          ? 'Entrada ' + (index + 1)
          : kind === 'texture'
            ? ''
            : kind === 'boolean'
              ? true
              : kind === 'color'
                ? [1, 1, 1]
                : kind === 'vector'
                  ? [16, 16]
                  : kind === 'number'
                    ? (state % 100) / 100
                    : '',
      ]),
    );
  });
}
// Texto de uma entrada: os campos de formulário conhecidos e, depois, o primeiro campo de
// texto descoberto na coleção. Devolve '' quando a entrada não tem texto.
export function scenarioRowText(row, schema) {
  if (!row || typeof row !== 'object') return '';
  const texts = [
    '#form_button_text',
    '#custom_text',
    ...[...(schema?.fields?.values() || [])].filter(field => field.kind === 'text').map(field => field.key),
  ];
  for (const key of texts) if (typeof row[key] === 'string' && row[key]) return row[key];
  return '';
}
// Rótulo da entrada na lista do editor. Nunca devolve undefined.
export function scenarioRowLabel(row, schema) {
  return scenarioRowText(row, schema) || (typeof row?.type === 'string' && row.type) || '(sem texto)';
}
