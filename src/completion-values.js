import { propertyMetadata } from './ui-schema.js';
const vectors = new Set([
  'size',
  'offset',
  'min_size',
  'max_size',
  'uv',
  'uv_size',
  'base_size',
  'grid_dimensions',
  'grid_position',
  'initial_uv',
]);
const arrays = new Set([
  'controls',
  'bindings',
  'variables',
  'modifications',
  'anims',
  'button_mappings',
  'ui_defs',
]);
const objects = new Set(['property_bag', 'factory', 'control_ids']);
export function valueCompletions(property, { inString = false } = {}) {
  const metadata = propertyMetadata(property);
  const rows = [],
    literal = (label, snippet, detail) =>
      rows.push({ label, apply: snippet, type: 'enum', snippet: true, detail, wholeString: true });
  if (vectors.has(property) || (metadata?.kind === 'vector' && property !== 'color')) {
    const count = metadata?.components?.length || 2,
      defaults = Array.from({ length: count }, () => (metadata?.components?.includes('r') ? 1 : 0));
    literal(
      JSON.stringify(defaults).replaceAll(',', ', '),
      '[' + defaults.map((v, i) => '${' + (i + 1) + ':' + v + '}').join(', ') + ']',
      'Vetor numérico · edite os componentes',
    );
    if (['size', 'offset', 'min_size', 'max_size'].includes(property))
      literal(
        '["", ""]',
        '["${1:' +
          (property === 'size' ? '100%' : '0%') +
          '}", "${2:' +
          (property === 'size' ? '100%' : '0%') +
          '}"]',
        'Dimensões relativas ou expressões',
      );
  } else if (property === 'color') {
    literal('[1, 1, 1]', '[${1:1}, ${2:1}, ${3:1}]', 'Cor RGB · componentes de 0 a 1');
    literal('[1, 1, 1, 1]', '[${1:1}, ${2:1}, ${3:1}, ${4:1}]', 'Cor RGBA · componentes de 0 a 1');
  } else if (property === 'nineslice_size') {
    literal('0', '${1:0}', 'Borda uniforme');
    literal('[0, 0, 0, 0]', '[${1:0}, ${2:0}, ${3:0}, ${4:0}]', 'Bordas individuais');
  } else if (arrays.has(property) || metadata?.kind === 'array') literal('[]', '[\n\t$0\n]', 'Lista JSON');
  else if (objects.has(property) || metadata?.kind === 'object') literal('{}', '{\n\t$0\n}', 'Objeto JSON');
  else if (propertyMetadata(property)?.kind === 'boolean') {
    literal('true', 'true', 'Booleano');
    literal('false', 'false', 'Booleano');
  } else if (propertyMetadata(property)?.kind === 'number') literal('0', '${1:0}', 'Número');
  else if (propertyMetadata(property)?.kind === 'string' && !inString) literal('""', '"${1:text}"', 'Texto');
  if (
    ![
      'play_event',
      'reset_event',
      'end_event',
      'from_button_id',
      'to_button_id',
      'next',
      'grid_item_template',
      'anims',
      'namespace',
      'type',
      'anim_type',
      'binding_type',
      'binding_condition',
      'mapping_type',
      'controls',
      'bindings',
      'variables',
      'modifications',
      'factory',
      'control_ids',
      'ui_defs',
    ].includes(property)
  ) {
    rows.push({
      label: '"$"',
      apply: inString ? '\\$${1:variable}' : '"\\$${1:variable}"',
      type: 'variable',
      snippet: true,
      detail: 'Referência de variável · confirme o tipo do valor',
    });
    rows.push({
      label: '"#"',
      apply: inString ? '#${1:binding}' : '"#${1:binding}"',
      type: 'variable',
      snippet: true,
      detail: 'Referência de binding · exige fonte e propriedade compatíveis',
    });
  }
  return rows;
}
