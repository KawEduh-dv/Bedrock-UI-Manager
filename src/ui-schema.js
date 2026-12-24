import { wikiCatalog, wikiProperty, wikiAllowed } from './wiki-ui-catalog.js';
import {
  anchors,
  controlKinds,
  animationKinds,
  easingNames,
  vocabularySource,
  targetCompatibility,
} from './ui-constants.js';
import { documentationURL } from '../documentation.mjs';
import { supplementalProperties, supplementalAllowed } from './supplemental-ui-catalog.js';
import { sampleOnlyControlKinds, sampleOnlyValues, sampleNamedValues } from './samples-ui-vocabulary.js';
export const propertyHelp = {
  type: 'Tipo do controle Bedrock',
  controls: 'Lista ordenada de controles filhos',
  size: 'Dimensões em pixels ou expressões',
  offset: 'Deslocamento em relação às âncoras',
  anchor_from: 'Âncora no pai',
  anchor_to: 'Âncora no controle',
  text: 'Texto, tradução, variável ou binding',
  texture: 'Caminho da textura sem extensão',
  color: 'RGB ou RGBA de 0 a 1',
  alpha: 'Opacidade entre 0 e 1',
  propagate_alpha: 'Aplica a opacidade também aos controles filhos',
  layer: 'Ordem de desenho',
  visible: 'Visibilidade',
  ignored: 'Exclui o controle',
  enabled: 'Interação habilitada',
  namespace: 'Namespace das definições',
  bindings: 'Mapeamentos de dados do jogo',
  variables: 'Ramos condicionais de variáveis',
  property_bag: 'Propriedades locais de binding',
  modifications: 'Alterações na herança',
  factory: 'Factory de controles',
  control_ids: 'Definições instanciadas pela factory',
  collection_name: 'Coleção de dados',
  collection_index: 'Índice na coleção',
  grid_dimensions: 'Colunas e linhas',
  grid_position: 'Posição na grade',
  grid_item_template: 'Definição de célula',
  grid_dimension_binding: 'Binding das dimensões',
  orientation: 'horizontal ou vertical',
  min_size: 'Dimensões mínimas',
  max_size: 'Dimensões máximas',
  font_type: 'Fonte do texto',
  line_padding: 'Espaço extra entre as linhas do texto',
  use_child_anchors: 'Usa as âncoras dos filhos no layout do stack',
  propagate_alpha: 'Passa o alpha deste controle para os filhos',
  clips_children: 'Recorta os controles filhos',
  text_alignment: 'Alinhamento horizontal do texto',
  font_size: 'Tamanho da fonte',
  font_scale_factor: 'Escala da fonte',
  shadow: 'Sombra do texto',
  localize: 'Traduzir o texto com LANG',
  keep_ratio: 'Preserva a proporção da imagem',
  bilinear: 'Filtragem bilinear da textura',
  uv: 'Região inicial da textura',
  uv_size: 'Dimensões da região UV',
  tiled: 'Repetir textura',
  nineslice_size: 'Bordas preservadas no redimensionamento',
  base_size: 'Dimensões de referência da textura',
  anims: 'Referências de animações',
  anim_type: 'Propriedade animada',
  from: 'Valor inicial',
  to: 'Valor final',
  duration: 'Duração em segundos',
  easing: 'Curva de interpolação',
  next: 'Próxima animação',
  play_event: 'Evento que inicia a animação',
  reset_event: 'Evento de reinício',
  end_event: 'Evento final',
  reversible: 'Reproduzir de volta',
  fps: 'Quadros por segundo',
  frame_count: 'Número de quadros',
  frame_step: 'Passo UV',
  initial_uv: 'UV inicial',
  binding_name: 'Nome de origem do binding',
  binding_name_override: 'Propriedade de destino',
  binding_type: 'Tipo de binding',
  binding_collection_name: 'Coleção consultada',
  binding_condition: 'Quando atualizar',
  source_control_name: 'Controle de origem',
  source_property_name: 'Propriedade/expressão de origem',
  target_property_name: 'Propriedade de destino',
  default_control: 'Estado normal',
  hover_control: 'Estado com mouse sobre',
  pressed_control: 'Estado pressionado',
  locked_control: 'Estado desabilitado',
  checked_control: 'Toggle ligado',
  unchecked_control: 'Toggle desligado',
  toggle_default_state: 'Estado inicial do toggle',
  radio_toggle_group: 'Grupo exclusivo',
  toggle_name: 'Nome do toggle',
  button_mappings: 'Mapeamentos de eventos',
  from_button_id: 'Evento de entrada',
  to_button_id: 'Evento produzido',
  mapping_type: 'Condição do mapeamento',
};
export const propertyEnums = {
  type: [...controlKinds, ...Object.keys(sampleOnlyControlKinds)],
  anchor_from: anchors,
  orientation: ['vertical', 'horizontal'],
  anim_type: animationKinds,
  binding_type: ['global', 'view', 'collection', 'collection_details', 'none'],
  binding_condition: ['always', 'once', 'visible', 'always_when_visible', 'none'],
  text_alignment: ['left', 'center', 'right'],
  font_size: ['small', 'normal', 'large', 'extra_large'],
  mapping_type: ['pressed', 'focused', 'global', 'double_pressed'],
};
propertyEnums.anchor_to = propertyEnums.anchor_from;
propertyEnums.easing = easingNames;

export const controlProperties = {
  size: { group: 'Transformação', kind: 'vector', value: [100, 30] },
  offset: { group: 'Transformação', kind: 'vector', value: [0, 0] },
  anchor_from: { group: 'Transformação', kind: 'enum', value: 'center' },
  anchor_to: { group: 'Transformação', kind: 'enum', value: 'center' },
  // Os valores iniciais abaixo são sugestões do app, tiradas das formas mais comuns nos samples.
  min_size: { group: 'Transformação', kind: 'vector', value: [0, 0] },
  max_size: { group: 'Transformação', kind: 'vector', value: ['100%', '100%'] },
  clip_ratio: { group: 'Aparência', kind: 'number', min: 0, max: 1, step: 0.01, value: 0 },
  layer: { group: 'Aparência', kind: 'number', value: 0 },
  alpha: { group: 'Aparência', kind: 'number', min: 0, max: 1, step: 0.01, value: 1 },
  propagate_alpha: { group: 'Aparência', kind: 'boolean', value: true },
  visible: { group: 'Aparência', kind: 'boolean', value: true },
  ignored: { group: 'Aparência', kind: 'boolean', value: false },
  propagate_alpha: { group: 'Aparência', kind: 'boolean', value: true },
  enabled: { group: 'Aparência', kind: 'boolean', value: true },
  color: { group: 'Aparência', kind: 'json', value: [1, 1, 1] },
  texture: { group: 'Aparência', kind: 'string', types: ['image'], value: '' },
  keep_ratio: { group: 'Aparência', kind: 'boolean', types: ['image'], value: true },
  bilinear: { group: 'Aparência', kind: 'boolean', types: ['image'], value: false },
  uv: { group: 'Aparência', kind: 'vector', types: ['image'], value: [0, 0] },
  uv_size: { group: 'Aparência', kind: 'vector', types: ['image'], value: [16, 16] },
  nineslice_size: { group: 'Aparência', kind: 'json', types: ['image'], value: 0 },
  // The samples write tiled as true (both axes), "x" or "y".
  tiled: { group: 'Aparência', kind: 'boolean', alsoAccepts: ['x', 'y'], types: ['image'], value: false },
  clips_children: { group: 'Aparência', kind: 'boolean', value: false },
  text: { group: 'Texto', kind: 'string', types: ['label', 'edit_box', 'text_edit'], value: '' },
  localize: { group: 'Texto', kind: 'boolean', types: ['label'], value: true },
  font_size: { group: 'Texto', kind: 'enum', types: ['label'], value: 'normal' },
  font_scale_factor: { group: 'Texto', kind: 'number', types: ['label'], min: 0, step: 0.1, value: 1 },
  font_type: { group: 'Texto', kind: 'enum', types: ['label'], value: 'smooth' },
  line_padding: { group: 'Texto', kind: 'number', types: ['label'], step: 0.5, value: 1 },
  text_alignment: { group: 'Texto', kind: 'enum', types: ['label'], value: 'center' },
  shadow: { group: 'Texto', kind: 'boolean', types: ['label'], value: false },
  orientation: {
    group: 'Layout e controles internos',
    kind: 'enum',
    types: ['stack_panel'],
    value: 'vertical',
  },
  grid_dimensions: { group: 'Layout e controles internos', kind: 'vector', types: ['grid'], value: [1, 1] },
  use_child_anchors: { group: 'Layout e controles internos', kind: 'boolean', value: true },
  grid_position: { group: 'Layout e controles internos', kind: 'vector', value: [0, 0] },
  controls: { group: 'Layout e controles internos', kind: 'controls', value: [] },
  anims: { group: 'Animações', kind: 'animations', value: [] },
  bindings: { group: 'Bindings e variáveis', kind: 'json', value: [] },
  variables: { group: 'Bindings e variáveis', kind: 'json', value: [] },
  property_bag: { group: 'Bindings e variáveis', kind: 'json', value: {} },
};

const exclusiveProperties = {
  label: ['text', 'text_alignment', 'font_size', 'font_scale_factor', 'shadow', 'localize'],
  image: ['texture', 'uv', 'uv_size', 'tiled', 'nineslice_size', 'base_size', 'keep_ratio', 'bilinear'],
  grid: ['grid_dimensions', 'grid_item_template', 'grid_dimension_binding'],
  stack_panel: ['orientation'],
  toggle: [
    'checked_control',
    'unchecked_control',
    'toggle_default_state',
    'radio_toggle_group',
    'toggle_name',
  ],
  button: ['default_control', 'hover_control', 'pressed_control', 'locked_control'],
};

const valueKinds = {};
for (const [kind, names] of Object.entries({
  string: [
    'namespace',
    'texture',
    'text',
    'collection_name',
    'grid_item_template',
    'grid_dimension_binding',
    'binding_name',
    'binding_name_override',
    'binding_collection_name',
    'source_control_name',
    'source_property_name',
    'target_property_name',
    'default_control',
    'hover_control',
    'pressed_control',
    'locked_control',
    'checked_control',
    'unchecked_control',
    'toggle_name',
    'from_button_id',
    'to_button_id',
    'next',
    'play_event',
    'reset_event',
    'end_event',
  ],
  boolean: [
    'ignored',
    'visible',
    'enabled',
    'clips_children',
    'shadow',
    'localize',
    'tiled',
    'keep_ratio',
    'bilinear',
    'toggle_default_state',
    'radio_toggle_group',
    'reversible',
  ],
  number: [
    'layer',
    'alpha',
    'collection_index',
    'font_scale_factor',
    'duration',
    'fps',
    'frame_count',
    'frame_step',
  ],
  vector: [
    'size',
    'offset',
    'min_size',
    'max_size',
    'uv',
    'uv_size',
    'grid_dimensions',
    'grid_position',
    'initial_uv',
  ],
  object: ['factory', 'control_ids', 'property_bag'],
  array: ['controls', 'bindings', 'variables', 'modifications', 'button_mappings', 'anims', 'ui_defs'],
}))
  for (const name of names) valueKinds[name] = kind;
for (const [name, rows] of Object.entries(wikiCatalog.properties)) {
  const row = wikiProperty(name);
  propertyHelp[name] ??= 'Propriedade ' + name + ' · ' + row.group + ' · catálogo Bedrock Wiki';
  const values = [...new Set(rows.flatMap(r => r.values || []))];
  if (values.length) {
    const merged = [...new Set([...(propertyEnums[name] || []), ...values])];
    if (!propertyEnums[name] || merged.length !== propertyEnums[name].length) propertyEnums[name] = merged;
  }
}
for (const [name, values] of Object.entries(sampleOnlyValues))
  propertyEnums[name] = [...new Set([...(propertyEnums[name] || []), ...Object.keys(values)])];
const documentedDefaults = {
  visible: true,
  enabled: true,
  layer: 0,
  alpha: 1,
  clips_children: false,
  orientation: 'vertical',
  ignored: false,
};
for (const [name, row] of Object.entries(supplementalProperties)) {
  propertyHelp[name] = row.description;
  valueKinds[name] = row.kind;
}
propertyHelp.clip_ratio = 'Fração recortada pelo canal de animação clip';
propertyHelp.ui_defs = 'Caminhos registrados dos arquivos JSON UI';

// These values initialize new properties in the app. They are authoring
// suggestions, never a claim about the engine's implicit defaults.
for (const [name, spec] of Object.entries(controlProperties)) {
  if (propertyEnums[name]) spec.choices = propertyEnums[name];
  else if (spec.alsoAccepts) spec.choices = ['true', 'false', ...spec.alsoAccepts];
  spec.description = propertyHelp[name] || name;
  spec.source = vocabularySource;
  spec.valueRole = 'authoring-default';
  spec.verifiedTargets = Object.freeze([]);
}
export function propertyAllowedForType(property, type) {
  const supplemental = supplementalAllowed(property, { type });
  if (supplemental !== null) return supplemental;
  if (!type) return wikiAllowed(property, null) !== false; // Keep unresolved inherited types broad, but nested objects have their own context.
  const documented = wikiAllowed(property, type);
  if (documented !== null && !Object.hasOwn(controlProperties, property)) return documented;
  const spec = controlProperties[property];
  if (spec?.types) return spec.types.includes(type);
  return Object.entries(exclusiveProperties).every(
    ([kind, properties]) =>
      !properties.includes(property) ||
      kind === type ||
      (kind === 'button' && ['toggle', 'dropdown', 'slider_box', 'edit_box', 'text_edit'].includes(type)) ||
      (kind === 'toggle' && type === 'dropdown'),
  );
}
const kindNames = {
  boolean: 'verdadeiro ou falso (true/false)',
  number: 'número',
  string: 'texto',
  enum: 'um valor da lista',
  object: 'objeto JSON',
  array: 'lista JSON',
  contextual: 'depende do contexto (veja a fonte)',
};
/**
 * Tipo da propriedade em palavras, para a ajuda e a Biblioteca.
 *
 * Exemplos:
 *   readableKind('vector', ['r', 'g', 'b']) // 'lista [r, g, b]'
 *   readableKind('boolean')                 // 'verdadeiro ou falso (true/false)'
 *
 * Avisos:
 *   - Só descreve o formato; o valor aceito em cada tela continua dependendo do jogo.
 *   - Tipo desconhecido volta como veio, para não esconder informação.
 * @param {string} kind tipo do catálogo ou do aplicativo
 * @param {string[]} [components] nomes das posições de um vetor
 * @returns {string}
 */
export function readableKind(kind, components) {
  if (kind === 'vector')
    return components?.length ? 'lista [' + components.join(', ') + ']' : 'lista de valores';
  return kindNames[kind] || kind;
}
export function propertyMetadata(property, target) {
  if (!Object.hasOwn(propertyHelp, property) && !Object.hasOwn(controlProperties, property)) return null;
  const spec = controlProperties[property],
    documented = wikiProperty(property),
    rows = wikiCatalog.properties[property] || [],
    // "json" é o editor genérico do aplicativo; para explicar o formato vale o tipo da wiki.
    shownKind = propertyEnums[property]
      ? 'enum'
      : valueKinds[property] || (spec?.kind === 'json' ? documented?.kind : spec?.kind) || documented?.kind;
  return {
    name: property,
    description: propertyHelp[property] || property,
    source: documented
      ? 'https://wiki.bedrock.dev/json-ui/json-ui-documentation#' + documented.group
      : supplementalProperties[property]
        ? supplementalProperties[property].source
        : documentationURL(property),
    kind: propertyEnums[property]
      ? 'enum'
      : valueKinds[property] || spec?.kind || documented?.kind || 'valor dependente do contexto',
    // Library section from the wiki table the property belongs to.
    section: { animations: 'animation', 'data-binding-array-object': 'binding' }[documented?.context],
    ...(supplementalProperties[property]
      ? {
          source: supplementalProperties[property].source,
          evidence: supplementalProperties[property].evidence,
          uncertain: supplementalProperties[property].uncertain,
          section: supplementalProperties[property].animTypes ? 'animation' : undefined,
        }
      : {}),
    components: documented?.components,
    authoringDefault: spec?.value,
    documentedDefault: documentedDefaults[property] ?? documented?.default,
    kindLabel: shownKind ? readableKind(shownKind, documented?.components) : 'valor dependente do contexto',
    // A wiki põe estas propriedades na tabela de legado: deixaram de funcionar no jogo.
    ...(rows.length && rows.every(row => row.legacy) && !supplementalProperties[property]
      ? { legacy: true }
      : {}),
    ...(sampleNamedValues[property] ? { namedValues: Object.keys(sampleNamedValues[property]) } : {}),
    choices: propertyEnums[property] || spec?.choices,
    compatibility: targetCompatibility(target, spec?.verifiedTargets),
  };
}
