// Original local explanations. These describe the app vocabulary, not a
// claim that every target game version implements every property identically.
export const referenceDescriptions = {
  panel: [
    'Agrupa controles filhos. O posicionamento dos filhos usa suas âncoras, tamanhos e offsets.',
    'Groups child controls. Children use their own anchors, sizes and offsets.',
  ],
  stack_panel: [
    'Distribui os filhos em sequência horizontal ou vertical. Alterar o tamanho de um filho pode deslocar seus irmãos.',
    'Places children in a horizontal or vertical sequence. Resizing a child can move its siblings.',
  ],
  collection_panel: [
    'Relaciona uma composição a dados de coleção. As entradas e o contexto precisam existir no runtime ou no cenário de simulação.',
    'Connects a composition to collection data. Entries and context must exist at runtime or in a simulation scenario.',
  ],
  grid: [
    'Organiza células por dimensões e posição na grade. Templates e coleções podem fornecer as células dinamicamente.',
    'Organizes cells by grid dimensions and positions. Templates and collections can provide cells dynamically.',
  ],
  label: [
    'Desenha texto. O valor pode ser literal, chave LANG ou dado resolvido por variável ou binding.',
    'Draws text. Its value can be a literal, LANG key or data resolved from a variable or binding.',
  ],
  image: [
    'Desenha uma região de textura. UV, proporção, repetição e nine-slice afetam como a imagem ocupa o retângulo.',
    'Draws a texture region. UV, aspect ratio, tiling and nine-slice affect how it fills the rectangle.',
  ],
  input_panel: [
    'Agrupa controles que participam de entrada e foco. O contexto da tela determina os eventos disponíveis.',
    'Groups controls participating in input and focus. The screen context determines available events.',
  ],
  button: [
    'Recebe entrada e apresenta estados visuais. Mapeamentos encaminham eventos; uma aparência de botão não cria uma ação do jogo automaticamente.',
    'Receives input and presents visual states. Mappings forward events; button appearance alone does not create a game action.',
  ],
  toggle: [
    'Representa um estado ligado ou desligado. Seus controles de estado e eventos precisam de contexto compatível.',
    'Represents an on or off state. State controls and events require a compatible context.',
  ],
  dropdown: [
    'Compõe uma escolha expansível. As opções, o foco e os eventos dependem da definição e dos dados disponíveis.',
    'Composes an expandable choice. Options, focus and events depend on its definition and available data.',
  ],
  slider: [
    'Representa um valor ajustável por arraste ou entrada. Os limites e os bindings devem ser fornecidos pela composição.',
    'Represents a value adjusted by dragging or input. Limits and bindings must be supplied by the composition.',
  ],
  slider_box: [
    'Combina a seleção de um valor com controles associados ao slider. Confira sua definição de origem e os vínculos.',
    'Combines value selection with controls associated with the slider. Inspect its source definition and bindings.',
  ],
  edit_box: [
    'Recebe texto digitado. Texto, foco e estado de entrada são separados da estrutura do documento no simulador.',
    'Receives typed text. Text, focus and input state are separate from document structure in the simulator.',
  ],
  scroll_view: [
    'Mostra uma região rolável de conteúdo. Recorte, viewport e filhos influenciam o espaço que pode ser percorrido.',
    'Shows a scrollable content region. Clipping, viewport and children influence its scrollable extent.',
  ],
  scrollbar_track: [
    'Define a trilha de uma barra de rolagem. Precisa ser ligada à composição rolável correspondente. A wiki lista este tipo, mas os samples oficiais declaram scroll_track; confirme no jogo.',
    'Defines a scrollbar track. It must be connected to the corresponding scrollable composition. The wiki lists this type, but the official samples declare scroll_track; check it in the game.',
  ],
  carousel_label: [
    'Tipo listado pela wiki e declarado em ui_common.json dos samples oficiais. A prévia ainda não o desenha.',
    'Type listed by the wiki and declared in ui_common.json of the official samples. The preview does not draw it yet.',
  ],
  scrollbar_box: [
    'Representa o controle móvel da barra de rolagem. Seu tamanho e posição dependem do conteúdo associado.',
    'Represents the movable scrollbar control. Its size and position depend on the associated content.',
  ],
  factory: [
    'Instancia definições a partir de identificadores e dados de contexto. Não basta desenhar um retângulo para reproduzir sua população dinâmica.',
    'Instantiates definitions from identifiers and context data. Drawing a rectangle alone cannot reproduce its dynamic population.',
  ],
  screen: [
    'Define uma tela e seu contexto de entrada. Compor conteúdo dentro dela não permite abrir arbitrariamente outra tela do jogo.',
    'Defines a screen and its input context. Composing content inside it does not allow arbitrary game screens to be opened.',
  ],
  custom: [
    'Solicita um renderer específico. O nome do renderer e os dados de runtime determinam o comportamento; uma ocorrência não comprova fidelidade no aplicativo.',
    'Requests a specific renderer. Its name and runtime data determine behavior; an occurrence does not prove fidelity in the app.',
  ],
  selection_wheel: [
    'Declara uma seleção organizada como roda. O contexto, os controles e os eventos precisam ser investigados na definição real.',
    'Declares a wheel-based selection. Context, controls and events must be investigated in the actual definition.',
  ],
  alpha: [
    'Interpola opacidade. O alpha herdado e a propagação para filhos também influenciam o resultado exibido.',
    'Interpolates opacity. Inherited alpha and propagation to children also affect the displayed result.',
  ],
  offset: [
    'Interpola deslocamento relativo às âncoras. Medidas percentuais e ajustes em pixels precisam do tamanho do pai para ser resolvidos.',
    'Interpolates displacement relative to anchors. Percent dimensions and pixel adjustments need the parent size to resolve.',
  ],
  size: [
    'Interpola dimensões. As âncoras e os layouts automáticos podem deslocar o elemento ou seus irmãos durante a animação.',
    'Interpolates dimensions. Anchors and automatic layouts may move the element or its siblings during animation.',
  ],
  color: [
    'Interpola componentes de cor. A textura original, a opacidade e os limites de componentes afetam a cor final.',
    'Interpolates color components. Original texture, opacity and component bounds affect the final color.',
  ],
  uv: [
    'Interpola a origem da região de textura. O tamanho UV e as dimensões reais da textura determinam o recorte visível.',
    'Interpolates the texture region origin. UV size and actual texture dimensions determine the visible crop.',
  ],
  clip: [
    'Interpola a fração de recorte clip_ratio. O sentido visual do recorte depende da composição de imagem.',
    'Interpolates the clip_ratio clipping fraction. Visual clipping direction depends on the image composition.',
  ],
  wait: [
    'Insere tempo em uma cadeia sem alterar uma propriedade visual por si só. Confira next e os eventos preservados na cadeia.',
    'Adds time to a chain without changing a visual property by itself. Inspect next and the events retained by the chain.',
  ],
  flip_book: [
    'Avança quadros por origem, passo UV, quantidade e FPS. O exemplo local usa uma spritesheet gerada pelo laboratório.',
    'Advances frames using UV origin, step, count and FPS. The local example uses a lab-generated sprite sheet.',
  ],
  aseprite_flip_book: [
    'Usa a descrição de quadros exportada pelo Aseprite. A imagem e os metadados precisam corresponder; não executa o aplicativo Aseprite.',
    'Uses an Aseprite-exported frame description. Image and metadata must match; it does not execute the Aseprite application.',
  ],
};
