import catalog from './wiki-ui-catalog.json' with { type: 'json' };
export { catalog as wikiCatalog };
const nested = new Set([
  'data-binding-array-object',
  'button-mapping-array-object',
  'focus-container-custom-array-object',
  'sound-array-object',
  'property-bag',
]);
export const wikiContexts = {
  bindings: 'data-binding-array-object',
  button_mappings: 'button-mapping-array-object',
  focus_container_custom: 'focus-container-custom-array-object',
  sound_names: 'sound-array-object',
  property_bag: 'property-bag',
};
export function wikiProperty(name) {
  return catalog.properties[name]?.find(row => !row.legacy) || catalog.properties[name]?.[0];
}
export function wikiAllowed(name, type, context, renderer) {
  const rows = catalog.properties[name];
  if (!rows) return null;
  return rows.some(row => {
    if (context) {
      if (row.context !== context) return false;
      if (
        row.constraints?.some(
          ([key, value]) =>
            (key === 'type' && type && value !== type) ||
            (key === 'renderer' && renderer && value !== renderer),
        )
      )
        return false;
      return true;
    }
    if (row.context === 'custom-specific')
      return type === 'custom' && (!renderer || !row.renderers?.length || row.renderers.includes(renderer));
    if (nested.has(row.context)) return false;
    if (row.legacy && !['tab', 'carousel_label', 'grid_item', 'scrollbar'].includes(type)) return false;
    if (!type) return true;
    if (row.group === 'animations') return type === 'animation';
    return (
      row.group === 'tts' ||
      catalog.typeSections[type]?.includes(row.group) ||
      (row.group === 'hardcoded-toggles' && ['toggle', 'dropdown'].includes(type))
    );
  });
}
export function wikiContextKeys(context) {
  return Object.keys(catalog.properties).filter(name =>
    catalog.properties[name].some(row => row.context === context),
  );
}
export function documentedSymbols(group, prefix = '') {
  const seen = new Set();
  return catalog.symbols
    .filter(
      row => row.group === group && row.name.startsWith(prefix) && !seen.has(row.name) && seen.add(row.name),
    )
    .map(row => ({
      label: row.name,
      type: 'constant',
      detail:
        'Bedrock Wiki · ' +
        (row.scope || row.section || row.group) +
        ' · confirme screen e versão; não comprova fonte disponível no contexto',
    }));
}
