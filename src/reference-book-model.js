import { practicalRecipes } from './reference-recipes.js';
import { recipeEnglish } from './reference-recipes-en.js';
import { referenceDescriptions } from './reference-book-descriptions.js';
import { propertyHelp, controlProperties, propertyMetadata, propertyAllowedForType } from './ui-schema.js';
import { controlKinds, animationKinds, easingNames, vocabularySource } from './ui-constants.js';
import {
  sampleOnlyControlKinds,
  sampleOnlyTypeDescription,
  sampleOnlyValues,
  samplesSource,
} from './samples-ui-vocabulary.js';
import { wikiCatalog } from './wiki-ui-catalog.js';
import { defaultPoints, compileTimeline, animationProperty } from './timeline.js';
export const referenceTexture = 'textures/__studio_reference/checker';
export const referenceSections = [
  ['property', 'Propriedades'],
  ['control', 'Controles'],
  ['binding', 'Bindings'],
  ['animation', 'Animações'],
  ['recipe', 'Exemplos práticos'],
  ['symbol', 'Nomes do jogo'],
  ['observed', 'Chaves observadas'],
  ['renderer', 'Renderers observados'],
  ['variable', 'Variáveis observadas'],
];
export function referenceSection(entry) {
  return entry.section || (entry.category === 'easing' ? 'animation' : entry.category);
}
export function referenceSubsection(entry) {
  return entry.category === 'binding'
    ? 'Propriedades de runtime'
    : entry.category === 'animation'
      ? 'Tipos de animação'
      : entry.category === 'easing'
        ? 'Curvas de interpolação'
        : entry.category === 'symbol'
          ? symbolGroups[entry.group]?.[0] || null
          : entry.category === 'property' && entry.section === 'animation'
            ? 'Propriedades de animação'
            : entry.category === 'property' && entry.section === 'binding'
              ? 'Propriedades de binding'
              : null;
}
// wiki group: [subsection, description]
const symbolGroups = {
  'Hardcoded Button IDs': [
    'IDs de botão',
    'ID de botão que o jogo trata, segundo a lista da wiki. Confirme a tela e a versão.',
  ],
  'Hardcoded Collection Names': [
    'Nomes de coleção',
    'Nome de coleção que o jogo preenche, segundo a lista da wiki. Confirme a tela e a versão.',
  ],
  'Hardcoded Binding Names': [
    'Nomes de binding',
    'Nome de binding que o jogo fornece, segundo a lista da wiki. Confirme a tela e a versão.',
  ],
  Renderers: [
    'Renderers',
    'Renderer que o jogo desenha num controle custom (propriedade renderer), segundo a lista da wiki. O que aparece depende da tela; confirme no jogo.',
  ],
  Settings: [
    'Configurações',
    'Nome de configuração do jogo, segundo a lista da wiki. Confirme a tela e a versão.',
  ],
  'Hardcoded Hyperlinks': [
    'Links',
    'Link tratado pelo jogo, segundo a lista da wiki. Confirme a tela e a versão.',
  ],
};
const normalize = value =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_./-]/g, ' ');
const aliases = {
  panel: 'painel container',
  image: 'imagem textura sprite',
  label: 'texto rotulo text',
  size: 'tamanho dimensoes largura altura dimensions width height',
  offset: 'deslocamento posicao position',
  alpha: 'opacidade transparencia opacity alfa',
  anchor_from: 'ancora pai parent anchor',
  anchor_to: 'ancora elemento control anchor',
  bindings: 'ligacoes dados data binding',
  color: 'cor cores colour',
  button: 'botao pressionar press',
  toggle: 'alternador interruptor marcar checkbox',
  grid: 'grade celulas slots',
  stack_panel: 'pilha empilhar horizontal vertical',
  nineslice_size: 'bordas moldura nove fatias nine slice',
  flip_book: 'flipbook spritesheet quadros animacao frames',
  aseprite_flip_book: 'aseprite spritesheet quadros',
  orientation: 'orientacao direcao direction',
  text: 'texto',
  texture: 'textura imagem',
  visible: 'visivel mostrar esconder ocultar',
  layer: 'camada ordem frente',
  font_size: 'fonte letra',
  clips_children: 'recortar cortar',
  scroll_view: 'rolagem rolar',
  propagate_alpha: 'opacidade filhos',
  uv: 'regiao recorte',
  uv_size: 'regiao recorte tamanho',
};
function typo(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = next;
  }
  return previous[b.length] <= 1;
}
export function referenceSearch(entries, query = '', category = 'all', favorites) {
  const tokens = normalize(query).trim().split(/\s+/).filter(Boolean);
  // With no term (empty or only spaces) there is nothing to rank: the list keeps the book order.
  if (!tokens.length)
    return entries.filter(
      entry =>
        (category === 'all' || entry.category === category || referenceSection(entry) === category) &&
        (!favorites || favorites.has(entry.id)),
    );
  // On a tie the shorter name leads, because the query covers more of it ("scroll" brings
  // scroll_view before allow_scroll_even_when_content_fits).
  return entries
    .map(entry => {
      if (
        (category !== 'all' && entry.category !== category && referenceSection(entry) !== category) ||
        (favorites && !favorites.has(entry.id))
      )
        return null;
      const name = normalize(entry.name).trim(),
        nameWords = name.split(/\s+/),
        compact = name.replace(/\s+/g, ''),
        aliasWords = normalize(aliases[entry.name] || '').split(/\s+/),
        words = normalize(
          [
            entry.name,
            entry.description,
            entry.englishName || '',
            entry.englishDescription || '',
            aliases[entry.name] || '',
            entry.category,
            entry.group || '',
          ].join(' '),
        ),
        parts = words.split(/\s+/);
      // A name word or an alias counts most, then a name prefix and a whole word; a word that only
      // contains the term ("ancora" for "cor") counts least.
      // A one-letter term only matches the start of a name word: almost every description has it.
      let score = 0;
      for (const token of tokens) {
        if (nameWords.includes(token) || compact === token || aliasWords.includes(token)) score += 40;
        else if (compact.startsWith(token) || nameWords.some(word => word.startsWith(token))) score += 20;
        else if (token.length < 2) return null;
        else if (parts.includes(token)) score += 10;
        else if (parts.some(word => word.startsWith(token))) score += 6;
        else if (words.includes(token)) score += 3;
        else if (token.length > 3 && parts.some(word => typo(token, word))) score++;
        else return null;
      }
      if (normalize(entry.name) === normalize(query)) score += 30;
      // Names of the game rank after the vocabulary that matches as well.
      if (entry.category === 'symbol') score /= 2;
      return { entry, score, length: compact.length };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.length - b.length || a.entry.name.localeCompare(b.entry.name))
    .map(row => row.entry);
}
// Descrição da curva a partir do nome: direção (in, out, in_out) e família. É o formato padrão das
// curvas com esses nomes, o mesmo que a prévia do aplicativo desenha; o traçado exato só o jogo confirma.
const easingFamilies = {
  quad: ['potência 2, suave', 'power of 2, gentle'],
  cubic: ['potência 3', 'power of 3'],
  quart: ['potência 4, mais acentuada', 'power of 4, steeper'],
  quint: ['potência 5, muito acentuada', 'power of 5, very steep'],
  sine: ['senoide, a mais suave', 'sine, the gentlest'],
  expo: ['exponencial, quase parada numa ponta', 'exponential, nearly still at one end'],
  circ: [
    'arco de círculo, virada brusca no fim do trecho lento',
    'circular arc, sharp turn at the end of the slow part',
  ],
  back: ['passa um pouco do intervalo e volta', 'goes slightly past the range and comes back'],
  bounce: ['quica algumas vezes, como uma bola', 'bounces a few times, like a ball'],
  elastic: ['oscila como uma mola', 'oscillates like a spring'],
};
const easingDirections = {
  in: ['Começa devagar e acelera até o fim', 'Starts slow and speeds up to the end'],
  out: ['Começa rápido e desacelera até parar', 'Starts fast and slows down to a stop'],
  in_out: ['Começa e termina devagar, mais rápida no meio', 'Starts and ends slow, fastest in the middle'],
};
export function easingDescription(name) {
  if (name === 'linear')
    return {
      description: 'Velocidade constante do início ao fim.',
      englishDescription: 'Constant speed from start to end.',
    };
  if (name === 'spring')
    return {
      description:
        'Curva spring listada na wiki. A prévia do aplicativo ainda a desenha como linear; o formato real só o jogo confirma.',
      englishDescription:
        'Spring curve listed on the wiki. The app preview still draws it as linear; only the game confirms its real shape.',
    };
  const match = /^(in_out|in|out)_(\w+)$/.exec(name),
    direction = match && easingDirections[match[1]],
    family = match && easingFamilies[match[2]];
  if (!direction || !family) return { description: 'Curva de interpolação ' + name + '.' };
  return {
    description: direction[0] + ' (' + family[0] + '). Formato padrão de easing; confirme no jogo.',
    englishDescription: direction[1] + ' (' + family[1] + '). Standard easing shape; confirm in game.',
  };
}
export function referenceCatalog() {
  const guides = [
    {
      id: 'guide:animations',
      name: 'Animações',
      section: 'animation',
      description:
        'Uma definição anim_type descreve uma mudança ao longo do tempo. O controle de destino a referencia; play_event pode aguardar um evento emitido por botão ou pela tela. Os tipos e as curvas estão agrupados abaixo. Reproduzir no laboratório não comprova execução no Minecraft.',
      steps: [
        'Escolha um tipo abaixo para comparar sua propriedade animada.',
        'Arraste o tempo e compare início e fim. As curvas alteram a interpolação.',
        'Uma ação por botão liga o mesmo evento do botão ao play_event da animação e ao controle de destino.',
      ],
    },
    {
      id: 'guide:common-problems',
      name: 'Problemas comuns',
      section: 'recipe',
      description: 'Os erros que mais travam uma tela. Cada item diz onde conferir no aplicativo.',
      steps: [
        'Referência não resolvida: o nome depois de @ precisa existir no namespace citado (namespace.controle) ou no próprio arquivo. Problemas e Diagnósticos mostra a linha.',
        'Arquivo inválido: uma vírgula ou chave faltando invalida o arquivo inteiro. O editor de código marca o ponto exato.',
        'Textura não aparece: o caminho vai sem extensão, a partir da raiz do resource pack (por exemplo textures/ui/white).',
        'Controle não aparece: confira visible, alpha, size com zero e se um pai recorta os filhos (clips_children).',
        'Arquivo novo ignorado pelo jogo: ele precisa estar listado em ui/_ui_defs.json.',
        'Propriedade sem efeito: veja se a Biblioteca a marca como Legado ou se ela pertence a outro tipo de controle.',
      ],
    },
    {
      id: 'guide:preview-vs-game',
      name: 'Prévia e jogo',
      section: 'recipe',
      description:
        'A prévia é uma aproximação feita pelo aplicativo. O que depende do jogo aparece com valores de exemplo, e só o jogo confirma o resultado final.',
      steps: [
        'Bindings com # usam os valores da Simulação, não os do jogo.',
        'Coleções e factories mostram itens de exemplo; a quantidade real vem do jogo.',
        'Fontes e o tamanho do texto podem diferir um pouco do jogo.',
        'Renderers de controles custom e efeitos próprios do jogo podem não ter equivalente na prévia.',
        'Curvas que o aplicativo ainda não implementa, como spring, aparecem lineares e com aviso.',
        'Use Verificar fidelidade e teste no jogo antes de publicar.',
      ],
    },
    {
      id: 'guide:bindings',
      name: 'Bindings',
      section: 'binding',
      description:
        'Bindings transportam valores entre a tela, coleções e controles. Propriedades com # podem vir do jogo, de outro controle ou de um property_bag declarado. Cada contexto disponibiliza fontes diferentes; um nome no catálogo não comprova suporte universal.',
    },
  ].map(row => ({
    ...row,
    category: 'overview',
    source: vocabularySource,
    provenance: 'src/reference-book-model.js',
    compatibility: 'unknown',
  }));
  const rows = [
    ...guides,
    ...practicalRecipes.map(recipe => ({
      id: 'recipe:' + recipe.id,
      name: recipe.name,
      category: 'recipe',
      description: recipe.description,
      englishName: recipe.english,
      englishDescription: recipeEnglish[recipe.id]?.description || recipe.english,
      steps: recipe.steps,
      englishSteps: recipeEnglish[recipe.id]?.steps,
      inputs: recipe.inputs,
      openable: recipe.openable,
      provenance: 'src/reference-recipes.js',
      compatibility: 'unknown',
    })),
  ];
  for (const name of new Set([...Object.keys(propertyHelp), ...Object.keys(controlProperties)])) {
    const metadata = propertyMetadata(name);
    rows.push({
      id: 'property:' + name,
      name,
      category: name.startsWith('#') ? 'binding' : 'property',
      section: metadata.section,
      description: metadata.description,
      metadata,
      group: controlProperties[name]?.group,
      source: metadata.source,
      provenance: metadata.uncertain ? metadata.evidence : 'src/ui-schema.js',
      ...(metadata.uncertain ? { uncertain: true } : {}),
      compatibility: 'unknown',
    });
  }
  for (const name of controlKinds)
    rows.push({
      id: 'control:' + name,
      name,
      category: 'control',
      description: referenceDescriptions[name]?.[0] || name,
      englishDescription: referenceDescriptions[name]?.[1],
      source: vocabularySource + '#element-types',
      provenance: 'src/ui-constants.js',
      compatibility: 'unknown',
    });
  for (const [name, evidence] of Object.entries(sampleOnlyControlKinds))
    rows.push({
      id: 'control:' + name,
      name,
      category: 'control',
      description: sampleOnlyTypeDescription,
      source: samplesSource,
      provenance: evidence,
      uncertain: true,
      compatibility: 'unknown',
    });
  for (const name of animationKinds)
    rows.push({
      id: 'animation:' + name,
      name,
      category: 'animation',
      description: referenceDescriptions[name]?.[0] || name,
      englishDescription: referenceDescriptions[name]?.[1],
      source: vocabularySource + '#animations',
      provenance: 'src/ui-constants.js; src/timeline.js',
      compatibility: 'unknown',
    });
  // Names the game handles itself, from the wiki lists. A # name already
  // described as a property keeps only that entry.
  const listed = new Set(rows.map(row => row.name));
  for (const symbol of wikiCatalog.symbols) {
    if (listed.has(symbol.name) || !symbolGroups[symbol.group]) continue;
    listed.add(symbol.name);
    rows.push({
      id: 'symbol:' + symbol.name,
      name: symbol.name,
      category: 'symbol',
      group: symbol.group,
      description: symbolGroups[symbol.group][1],
      source: wikiCatalog.source,
      provenance: 'src/wiki-ui-catalog.json',
      compatibility: 'unknown',
    });
  }
  // Renderers da wiki e os que só aparecem nos samples oficiais, com a marca de incerteza.
  for (const [name, origin] of [
    ...wikiCatalog.renderers.map(name => [name, null]),
    ...Object.entries(sampleOnlyValues.renderer || {}),
  ]) {
    if (listed.has(name)) continue;
    listed.add(name);
    rows.push({
      id: 'renderer:' + name,
      name,
      category: 'symbol',
      group: 'Renderers',
      description: origin
        ? 'Renderer encontrado só nos samples oficiais (' +
          origin +
          '). Não está na lista da wiki; confirme no jogo.'
        : symbolGroups.Renderers[1],
      source: origin ? samplesSource : wikiCatalog.source,
      provenance: origin ? 'src/samples-ui-vocabulary.js' : 'src/wiki-ui-catalog.json',
      ...(origin ? { uncertain: true } : {}),
      compatibility: 'unknown',
    });
  }
  for (const name of easingNames)
    rows.push({
      id: 'easing:' + name,
      name,
      category: 'easing',
      ...easingDescription(name),
      source: vocabularySource + '#animations',
      provenance: 'src/animations.js; src/ui-constants.js',
      compatibility: 'unknown',
    });
  const ids = new Set(rows.map(row => row.id));
  for (const row of rows) {
    const related = relatedIds(row).filter(id => id !== row.id && ids.has(id));
    if (related.length) row.related = [...new Set(related)].slice(0, 10);
    if (row.source?.startsWith(wikiCatalog.source)) row.retrievedOn = wikiCatalog.retrievedOn;
  }
  return rows;
}
// Grupos de propriedades que se usam juntas. Servem só para "Relacionados" na Biblioteca.
const relatedGroups = [
  ['anchor_from', 'anchor_to', 'offset'],
  ['size', 'min_size', 'max_size', 'offset'],
  ['texture', 'uv', 'uv_size', 'nineslice_size', 'keep_ratio', 'tiled'],
  ['alpha', 'propagate_alpha', 'color'],
  ['text', 'localize', 'font_size', 'font_type', 'text_alignment', 'color'],
  [
    'bindings',
    'binding_name',
    'binding_name_override',
    'binding_type',
    'binding_condition',
    'binding_collection_name',
  ],
  ['binding_type', 'source_control_name', 'source_property_name', 'target_property_name'],
  ['anims', 'anim_type', 'from', 'to', 'duration', 'easing', 'next', 'play_event'],
  ['frame_count', 'frame_step', 'fps', 'initial_uv', 'looping'],
  ['factory', 'control_ids', 'collection_name'],
  ['collection_name', 'collection_index', 'grid_dimensions', 'grid_item_template'],
  ['grid_dimensions', 'grid_position', 'grid_item_template', 'grid_dimension_binding'],
  ['button_mappings', 'from_button_id', 'to_button_id', 'mapping_type'],
  ['default_control', 'hover_control', 'pressed_control', 'locked_control'],
  ['checked_control', 'unchecked_control', 'toggle_name', 'radio_toggle_group', 'toggle_default_state'],
  ['orientation', 'controls'],
  ['variables', 'requires'],
  ['visible', 'enabled', 'ignored', 'layer', 'clips_children'],
];
const symbolRelated = {
  'Hardcoded Button IDs': ['button_mappings', 'from_button_id', 'to_button_id'],
  'Hardcoded Collection Names': ['collection_name', 'factory'],
  'Hardcoded Binding Names': ['bindings', 'binding_name'],
  Settings: ['bindings', 'binding_name'],
  'Hardcoded Hyperlinks': ['text'],
  Renderers: ['renderer'],
};
function relatedIds(row) {
  const property = name => 'property:' + name;
  if (row.category === 'property' || row.category === 'binding') {
    const ids = relatedGroups
        .filter(group => group.includes(row.name))
        .flat()
        .map(property),
      group = wikiCatalog.properties[row.name]?.find(item => !item.legacy)?.group;
    // Tipos de controle que aceitam a propriedade, pela tabela da wiki.
    if (group)
      for (const [type, sections] of Object.entries(wikiCatalog.typeSections))
        if (sections.includes(group) && ids.length < 12) ids.push('control:' + type);
    return ids;
  }
  if (row.category === 'control')
    return [
      'property:type',
      ...Object.keys(controlProperties)
        .filter(
          name => controlProperties[name].types?.includes(row.name) || propertyAllowedForType(name, row.name),
        )
        .slice(0, 9)
        .map(property),
    ];
  if (row.category === 'animation')
    return ['anim_type', 'from', 'to', 'duration', 'easing', 'play_event', 'next'].map(property);
  if (row.category === 'easing') return [property('easing'), 'easing:linear', 'guide:animations'];
  if (row.category === 'symbol')
    return [
      ...(symbolRelated[row.group] || []).map(property),
      ...(row.group === 'Renderers' ? ['control:custom'] : []),
    ];
  if (row.id === 'guide:common-problems')
    return ['guide:preview-vs-game', 'property:visible', 'property:texture'];
  if (row.id === 'guide:preview-vs-game') return ['guide:common-problems', 'guide:bindings', 'easing:spring'];
  return [];
}
const image = () => ({
  type: 'image',
  texture: referenceTexture,
  size: [100, 60],
  keep_ratio: false,
  color: [0.5, 1, 0.65],
});
const documentFor = control => ({
  namespace: 'reference_lab',
  main: { type: 'panel', size: [320, 180], controls: [{ example: control }] },
});
// Valor simulado de um binding pelo que o nome indica: cor, textura, texto, verdadeiro/falso ou
// número. É só dado de demonstração; o tipo real vem do jogo.
export function simulatedBindingValue(name) {
  if (/color/.test(name)) return [1, 0.8, 0.3];
  if (/texture|image_name/.test(name)) return referenceTexture;
  if (/^#text$|_text$|title|body|label|name|hyperlink|field|prompt|uuid|_id$|_id_/.test(name))
    return 'Texto simulado';
  if (
    /visible|enabled|state|selected|focus|^#is_|^#has_|^#open$|^#should_|^#force_|^#include_|^#remove_|^#use_|^#look_at|^#start_/.test(
      name,
    )
  )
    return true;
  if (/steps|count|idx|index/.test(name)) return 3;
  if (/amount|value|time|delta|rot|padding|offset|size_binding|multiplier/.test(name)) return 0.5;
  return 'Texto simulado';
}
// Exemplo ao lado de uma cópia sem a propriedade, para propriedades que só se notam em
// comparação (visible, ignored, layer, keep_ratio, bilinear). Com overlap, as duas se sobrepõem.
function compared(control, name, overlap = false) {
  const reference = structuredClone(control);
  delete reference[name];
  reference.color = [0.95, 0.65, 0.35];
  if (name === 'layer') reference.layer = 1;
  return {
    namespace: 'reference_lab',
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [
        { example: { ...control, offset: overlap ? [-25, -12] : [-70, 0] } },
        { reference: { ...reference, offset: overlap ? [25, 12] : [70, 0] } },
      ],
    },
  };
}
// Factory e coleção repetem um template do namespace. A quantidade (3) é dado de exemplo: no jogo
// ela vem da coleção. Factory segue o exemplo da wiki em que #collection_length conta as cópias;
// collection_panel segue store_common.json, com a grade criando uma célula por item.
function repeatedExample(type) {
  const item = { ...image(), size: [40, 24] },
    control =
      type === 'factory'
        ? {
            type: 'stack_panel',
            orientation: 'horizontal',
            size: ['100%c', '100%cm'],
            factory: { name: 'reference_items_factory', control_name: 'reference_lab.reference_item' },
            bindings: [
              {
                binding_type: 'view',
                source_property_name: '(3)',
                target_property_name: '#collection_length',
              },
            ],
          }
        : {
            type: 'collection_panel',
            collection_name: 'reference_items',
            size: [160, 40],
            controls: [
              {
                items: {
                  type: 'grid',
                  grid_dimensions: [3, 1],
                  grid_item_template: 'reference_lab.reference_item',
                  size: [150, 30],
                },
              },
            ],
          };
  return { ...documentFor(control), reference_item: item };
}
export function referenceExample(entry) {
  if (entry.category === 'overview' && entry.sections) return null;
  if (entry.category === 'overview')
    return entry.section === 'animation'
      ? referenceExample({ category: 'animation', name: 'offset' })
      : referenceExample({ category: 'binding', name: '#example' });
  if (entry.category === 'recipe')
    return practicalRecipes.find(recipe => 'recipe:' + recipe.id === entry.id)?.make() || null;
  if (entry.category === 'animation' || entry.category === 'easing') {
    const type = entry.category === 'easing' ? 'offset' : entry.name;
    if (['wait', 'aseprite_flip_book'].includes(type)) return null;
    const control = image(),
      data = documentFor(control),
      model = { namespace: data.namespace, name: 'example_motion', type, points: defaultPoints(type) };
    if (type === 'offset') model.points[1].value = [60, 0];
    if (entry.category === 'easing') model.points[1].easing = entry.name;
    if (type === 'flip_book') {
      model.flipbook = { initial_uv: [0, 0], frame_count: 4, fps: 4, frame_step: 16 };
      control.uv_size = [16, 16];
    }
    const compiled = compileTimeline(model);
    Object.assign(data, compiled.definitions);
    // D18: vínculo novo vai em anims e a propriedade fica com o valor base; uv de flip_book
    // continua na propriedade, que só aceita uma referência.
    if (animationProperty(type) === 'uv') control.uv = compiled.reference;
    else control.anims = [compiled.reference];
    return data;
  }
  if (entry.category === 'control') {
    const type = entry.name;
    if (type === 'factory' || type === 'collection_panel') return repeatedExample(type);
    if (['custom', 'screen', 'selection_wheel'].includes(type)) return null;
    const control = { type, size: [150, 70] };
    if (type === 'label') Object.assign(control, { text: 'JSON UI', color: [0.6, 1, 0.7] });
    else if (type === 'image') Object.assign(control, image());
    else if (['grid', 'stack_panel', 'panel', 'input_panel', 'scroll_view'].includes(type)) {
      if (type === 'grid') control.grid_dimensions = [2, 2];
      if (type === 'stack_panel') control.orientation = 'vertical';
      control.controls = Array.from({ length: type === 'grid' ? 4 : 3 }, (_, i) => ({
        ['child_' + i]: {
          ...image(),
          size: type === 'grid' ? [50, 25] : ['100%', 20],
          offset: type === 'panel' ? [0, i * 23 - 23] : [0, 0],
          color: [0.3 + i * 0.2, 0.8, 0.4],
        },
      }));
    } else control.controls = [{ caption: { type: 'label', text: type, size: ['100%', '100%'] } }];
    return documentFor(control);
  }
  if (entry.category === 'binding') {
    const value = simulatedBindingValue(entry.name);
    // #visible é a própria propriedade visible: o controle ligado com false some ao lado da cópia.
    if (entry.name === '#visible')
      return compared(
        {
          ...image(),
          property_bag: { '#visible': false },
          bindings: [
            { binding_type: 'view', source_property_name: '#visible', target_property_name: '#visible' },
          ],
        },
        'bindings',
      );
    return documentFor({
      type: 'label',
      text: entry.name,
      size: [280, 30],
      property_bag: { [entry.name]: value },
      bindings: [{ binding_type: 'view', source_property_name: entry.name, target_property_name: '#text' }],
    });
  }
  if (entry.category !== 'property') return null;
  const name = entry.name,
    values = {
      type: 'image',
      size: [160, 70],
      offset: [25, 15],
      alpha: 0.55,
      color: [0.4, 1, 0.6],
      layer: 2,
      visible: false,
      ignored: true,
      enabled: false,
      anchor_from: 'top_right',
      anchor_to: 'top_right',
      texture: referenceTexture,
      uv: [16, 0],
      uv_size: [16, 16],
      keep_ratio: false,
      bilinear: true,
      tiled: true,
      nineslice_size: 4,
      clips_children: true,
      clip_ratio: 0.3,
      text: 'JSON UI',
      localize: false,
      font_size: 'large',
      font_scale_factor: 1.5,
      text_alignment: 'right',
      shadow: true,
      orientation: 'horizontal',
      grid_dimensions: [2, 2],
      controls: [{ child: { type: 'label', text: 'Child', size: [60, 20] } }],
    };
  if (!Object.hasOwn(values, name)) return null;
  let control = image();
  if (['text', 'localize', 'font_size', 'font_scale_factor', 'text_alignment', 'shadow'].includes(name))
    control = { type: 'label', text: 'JSON UI', size: [180, 60] };
  if (name === 'orientation')
    control = referenceExample({ category: 'control', name: 'stack_panel' }).main.controls[0].example;
  if (name === 'grid_dimensions')
    control = referenceExample({ category: 'control', name: 'grid' }).main.controls[0].example;
  if (name === 'controls') control = { type: 'panel', size: [150, 70] };
  // O recorte só aparece com um filho maior que o contêiner.
  if (name === 'clips_children')
    control = {
      type: 'panel',
      size: [120, 60],
      controls: [{ child: { ...image(), size: [200, 30], color: [0.4, 0.8, 1] } }],
    };
  // enabled: false só se vê nos filhos: um label passa a usar locked_color (wiki, label).
  if (name === 'enabled')
    control = {
      type: 'panel',
      size: [120, 50],
      controls: [
        {
          caption: {
            type: 'label',
            text: 'JSON UI',
            color: [1, 1, 1],
            locked_color: [0.45, 0.45, 0.45],
            size: ['100%', '100%'],
          },
        },
      ],
    };
  // localize só muda o desenho com uma chave do arquivo de idioma: gui.done existe no en_US.lang
  // dos samples. Sem idioma carregado, as duas cópias mostram a chave.
  if (name === 'localize') control.text = 'gui.done';
  control[name] = structuredClone(values[name]);
  if (['visible', 'ignored', 'keep_ratio', 'bilinear', 'enabled', 'localize'].includes(name))
    return compared(control, name);
  if (name === 'layer') return compared(control, name, true);
  if (name === 'alpha') control.alpha = values.alpha;
  if (name === 'anchor_from' || name === 'anchor_to') {
    control.size = [44, 30];
    control.anchor_from = 'center';
    control.anchor_to = 'center';
    control[name] = values[name];
  }
  if (name === 'anchor_from' || name === 'anchor_to')
    return {
      namespace: 'reference_lab',
      main: {
        type: 'panel',
        size: [320, 180],
        controls: [{ container: { type: 'panel', size: [240, 120], controls: [{ example: control }] } }],
      },
    };
  return documentFor(control);
}
// Index already parsed immutable workspace objects, in cancellable batches. A
// literal observed key is evidence of use, not proof of native engine support.
export class ReferenceObservationIndex {
  constructor() {
    this.cache = new WeakMap();
  }
  async collect(
    documents,
    source,
    {
      cancelled = () => false,
      yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)),
      limit = 100000,
    } = {},
  ) {
    const rows = new Map();
    let inspected = 0,
      files = 0,
      truncated = false,
      lastYield = 0;
    for (const data of documents) {
      if (cancelled()) return { cancelled: true, rows: [], inspected, files };
      let records = this.cache.get(data);
      if (!records) {
        records = [];
        const pending = [{ value: data, path: [] }],
          seen = new WeakSet();
        while (pending.length) {
          const { value, path } = pending.pop();
          if (!value || typeof value !== 'object' || seen.has(value)) continue;
          seen.add(value);
          for (const [key, child] of Object.entries(value)) {
            if (++inspected > limit) {
              truncated = true;
              break;
            }
            if (inspected - lastYield >= 1000) {
              lastYield = inspected;
              await yieldTask();
              if (cancelled()) return { cancelled: true, rows: [], inspected, files };
            }
            const at = [...path, Array.isArray(value) ? Number(key) : key];
            if (!Array.isArray(value)) {
              const category =
                key === 'renderer' && typeof child === 'string'
                  ? 'renderer'
                  : key.startsWith('$')
                    ? 'variable'
                    : key.startsWith('#')
                      ? 'binding'
                      : 'observed';
              const name = category === 'renderer' ? child : key;
              records.push({
                name,
                category,
                path: at,
                value: child,
                ...(category === 'binding'
                  ? { sourceKind: path.includes('property_bag') ? 'property_bag' : 'observed' }
                  : {}),
              });
            }
            if (child && typeof child === 'object') pending.push({ value: child, path: at });
          }
          if (truncated) break;
          if (inspected % 2500 === 0) {
            await yieldTask();
            if (cancelled()) return { cancelled: true, rows: [], inspected, files };
          }
        }
        if (!truncated) this.cache.set(data, records);
      } else inspected += records.length;
      const origin = source(data) || {};
      for (const record of records) {
        const id = record.category + ':' + record.name;
        let entry = rows.get(id);
        if (!entry) {
          entry = {
            id,
            name: record.name,
            category: record.category,
            description: 'Ocorrência literal no workspace / workspace occurrence',
            compatibility: 'unknown',
            occurrences: 0,
            samples: [],
          };
          rows.set(id, entry);
        }
        entry.occurrences++;
        if (entry.samples.length < 3)
          entry.samples.push({
            data,
            path: record.path,
            value: record.value,
            sourceKind: record.sourceKind,
            namespace: data.namespace,
            origin,
          });
      }
      files++;
      if (truncated || inspected >= limit) {
        truncated = true;
        break;
      }
      await yieldTask();
    }
    return { rows: [...rows.values()], files, inspected, truncated, cancelled: false };
  }
}

export function referenceSnippet(value) {
  let remaining = 120;
  function visit(current, depth) {
    if (--remaining < 0 || depth > 5) return '…';
    if (Array.isArray(current))
      return current
        .slice(0, 8)
        .map(item => visit(item, depth + 1))
        .concat(current.length > 8 ? ['…'] : []);
    if (current && typeof current === 'object') {
      const entries = Object.entries(current)
        .slice(0, 12)
        .map(([key, value]) => [key, visit(value, depth + 1)]);
      if (Object.keys(current).length > 12) entries.push(['…', '…']);
      return Object.fromEntries(entries);
    }
    return typeof current === 'string' ? current.slice(0, 700) : current;
  }
  return JSON.stringify(visit(value, 0), null, 2);
}
