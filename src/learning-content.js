// Native identifiers and JSON examples deliberately stay identical in both locales.
const lesson = (id, level, target, title, pt, en, extra = {}) => ({
  id,
  level,
  target,
  title,
  pt,
  en,
  ...extra,
});
export const lessons = [
  lesson(
    'action-animation',
    'basic',
    '#inspector',
    ['Botão que toca uma animação', 'Button playing an animation'],
    [
      'Um botão emite um evento; uma animação ligada ao destino usa o mesmo play_event.',
      'A ação fica gravada em anims e preserva a posição base e as definições compartilhadas.',
      'Prepare o exercício temporário. Selecione botao_abrir na Hierarquia, abra Interações e dados no Inspector e clique no ícone Adicionar ação (+). Escolha Tocar animação, destino painel_menu e Nova animação · Mover painel. Ajuste a duração. A animação nova mantém o offset do Design nos dois extremos: use Aplicar ação e editar na timeline para definir o deslocamento desejado nos keyframes. No mesmo Inspector, use Ativar controle na simulação (play), espere terminar e ative novamente. Depois use Salvar ou Exportar cópia e Arquivo → Exportar UI e dependências para pasta. A integração numa Screen e o teste no Minecraft continuam necessários.',
      'botao_abrir → evento compartilhado → animação em anims de painel_menu. Sem screen.enter automático.',
    ],
    [
      'A button emits an event; an animation attached to the target uses the same play_event.',
      'The action persists in anims and preserves base layout and shared definitions.',
      'Prepare the temporary exercise. Select botao_abrir in Hierarchy, expand Interactions and data in Inspector and click Add action (+). Choose Play animation, target painel_menu and New animation · Move panel. Set duration. New movement animations retain the Design offset at both endpoints: use Apply action and edit in timeline to set the desired keyframe movement. Use Activate control in simulation in the Inspector, wait and activate again. Use Save or Export copy and export UI and dependencies to a folder. Screen integration and a Minecraft test are still required.',
      'botao_abrir → shared event → animation in painel_menu anims. No automatic screen.enter.',
    ],
    { exercise: 'action-animation' },
  ),
  lesson(
    'action-keyframes',
    'basic',
    '#inspector',
    ['Criar keyframes e conectar um botão', 'Create keyframes and connect a button'],
    [
      'Crie a animação pelo elemento que vai mudar, usando o losango Animar ao lado de offset no Inspector.',
      'A agulha escolhe o tempo editado. Auto-key cria o ponto ao alterar a propriedade; os valores do Design ficam preservados.',
      'Prepare o exercício temporário. Selecione painel_menu na Hierarquia e clique no losango Animar offset. No tempo 1 s, altere offset X para 110. Leve a agulha a 0,5 s e altere X para 80 com Auto-key ligado. Clique com o botão direito no keyframe final e escolha Curvas de interpolação → out_quad (o nome aparece ao passar o mouse). Clique com o botão direito na linha offset X → Reproduzir por evento. Escolha botao_abrir e conecte. Volte a Design e ative botao_abrir duas vezes pelo ícone Ativar controle na simulação do Inspector.',
      'As etapas abaixo conferem keyframes, curva, conexão e dois disparos reais do simulador no documento temporário. Salve/exporte com dependências e teste no Minecraft; concluir esta aula não comprova execução nativa.',
    ],
    [
      'Create animation from its target using the Animate diamond beside offset in Inspector.',
      'The playhead selects the edited time. Auto-key adds a point when you change a property, preserving Design values.',
      'Prepare the temporary exercise. Select painel_menu in Hierarchy and click Animate offset. At 1 s, set offset X to 110. Move the playhead to 0.5 s and set X to 80 with Auto-key enabled. Right-click the final keyframe and choose Interpolation curves → out_quad (hover to see names). Right-click the offset X row → Play by event. Choose botao_abrir and connect. Return to Design and activate botao_abrir twice using Activate control in simulation in Inspector.',
      'The checklist checks keyframes, easing, event connection and two actual simulator events in the temporary document. Save/export dependencies and test in Minecraft; completing this lesson does not prove native execution.',
    ],
    { exercise: 'action-keyframes' },
  ),
  lesson(
    'action-toggle',
    'basic',
    '#inspector',
    ['Toggle que mostra e oculta painel', 'Toggle showing and hiding a panel'],
    [
      'O estado #toggle_state pode alimentar #visible de outro controle por um binding de view.',
      'A ligação é exportada no JSON; valores de simulação não substituem a ligação.',
      'Prepare o exercício temporário. Selecione toggle_menu na Hierarquia. No Inspector, expanda Interações e dados → Adicionar ação (+). Escolha Mostrar ou ocultar outro elemento e destino painel_menu. Aplique. Use Ativar controle na simulação duas vezes: o painel aparece e desaparece. Use Salvar ou Exportar cópia, exporte com dependências e teste o contexto no Minecraft.',
      'toggle_menu.#toggle_state → painel_menu.#visible. O nome de view deve existir e ser único no contexto.',
    ],
    [
      'The #toggle_state state can feed another control #visible through a view binding.',
      'The connection is exported in JSON; simulated values do not replace it.',
      'Prepare the temporary exercise. Select toggle_menu in Hierarchy. Expand Interactions and data → Add action (+) in Inspector. Choose Show or hide another element and target painel_menu. Apply. Use Activate control in simulation twice: the panel appears and disappears. Use Save or Export copy, export dependencies and test the Minecraft context.',
      'toggle_menu.#toggle_state → painel_menu.#visible. The view name must exist and be unique.',
    ],
    { exercise: 'action-toggle' },
  ),
  lesson(
    'action-transitions',
    'intermediate',
    '#inspector',
    ['Ativar e desativar com efeitos', 'Activation and deactivation effects'],
    [
      'Um booleano de toggle não comprova dois eventos nativos de animação.',
      'É preciso distinguir visibilidade por binding de eventos emitidos na transição.',
      'Em Adicionar ação, o toggle oferece Tocar animação → Quando executar. As opções são identificadas como dependentes de contexto e ainda sem validação nativa. Não use a simulação como prova. A alternativa documentada é Mostrar ou ocultar outro elemento. Para animações por evento já documentado, use dois botões separados e conecte cada um à sua animação de entrada ou saída. Teste e exporte as duas ligações.',
      'Prepare o exercício temporário. Em botao_abrir, use Adicionar ação → Tocar animação → painel_menu → entrada. Repita em botao_fechar escolhendo saida. Simule Abrir, Fechar, Abrir e Fechar. As definições não ficam ligadas antes de você aplicar as ações. Entrada e saída no mesmo destino permanecem como referências separadas em anims. Eventos iguais animando a mesma propriedade são recusados como conflito.',
    ],
    [
      'A toggle boolean does not prove two native animation events.',
      'Visibility bindings differ from transition events.',
      'A toggle Add action offers Play animation → When to run. These options are explicitly context dependent and not natively validated. Use Show or hide another element as the documented alternative. For documented button events, use two separate buttons connected to entrance and exit animations. Test and export both connections.',
      'Prepare the temporary exercise. On botao_abrir choose Add action → Play animation → painel_menu → entrada. Repeat on botao_fechar with saida. Simulate Open, Close, Open and Close. Definitions are not linked until you apply the actions. Entrance and exit retain separate anims references. Same-event animations competing for a property are rejected.',
    ],
    { exercise: 'action-transitions' },
  ),
  lesson(
    'action-advanced',
    'advanced',
    '#inspector',
    ['Ações: conflitos e diagnóstico', 'Actions: conflicts and diagnostics'],
    [
      'Um evento pode iniciar canais diferentes no mesmo destino.',
      'Preservar os mapeamentos existentes evita quebrar a entrada do controle. O exercício também combina um binding real e a inspeção dos receptores.',
      'Prepare o exercício. Em botao_abrir, use Adicionar ação → Tocar animação → painel_menu → deslizar. Aplique outra ação no mesmo botão e destino usando Nova animação · Fade-in. O evento existente deve permanecer. Em toggle_menu, use Mostrar ou ocultar outro elemento → painel_menu; desative e reative para testar os dois estados visuais. Ative botao_abrir duas vezes. Depois clique no ícone Ver conexões e eventos no Inspector e confira as duas animações receptoras. Encontrar referências e Abrir definição permitem investigar cada vínculo. Para testar conflito, tente adicionar conflito_offset ao mesmo botão/painel: a operação deve ser recusada sem alterar as ligações.',
      'Offset e alpha compartilham um evento sem formar uma sequência. O toggle controla visibilidade por binding e seus estados Marcado/Desmarcado podem ser inspecionados em Texturas por estado. Undo/Redo e salvar/exportar preservam as relações. Isso é treino no aplicativo, não prova de eventos de uma Screen no Minecraft.',
    ],
    [
      'One event can start different animation channels on the same target.',
      'Retaining existing mappings preserves control input. The exercise also combines a real view binding and receiver inspection.',
      'Prepare the exercise. On botao_abrir use Add action → Play animation → painel_menu → deslizar. Apply another action to the same button and target with New animation · Fade-in. Retain the existing event. On toggle_menu choose Show or hide another element → painel_menu; deactivate and reactivate it to inspect both visual states. Activate botao_abrir twice. Then click View connections and events in Inspector and inspect both animation receivers. Find references and Open definition help investigate each connection. To test a conflict, try adding conflito_offset to the same button and panel: it must be rejected without changing the connections.',
      'Offset and alpha share an event without becoming a sequence. The toggle uses a visibility binding; inspect Checked/Unchecked under State textures. Undo/Redo and save/export retain these relations. This is training in the app, not proof of a Minecraft screen event.',
    ],
    { exercise: 'action-advanced' },
  ),

  lesson(
    'composed-tabs',
    'intermediate',
    '#vanilla-elements',
    ['Menu com abas sem código', 'Tabbed menu without code'],
    [
      'Um menu com abas associa toggles exclusivos a páginas de controles independentes.',
      'Isso troca o conteúdo da tela atual; não solicita ao Minecraft abrir outra screen.',
      'Selecione um painel. Abra Presets vanilla → Menu com abas. Escreva Nome | conteúdo, uma página por linha, e escolha a opção inicial. Adicione e confirme a operação. Ative In Game e clique nas abas. Saia da simulação e selecione a página na Hierarquia para desenhar seus controles. Salve, exporte e reabra; teste na versão de Minecraft escolhida.',
      'A página usa um view binding: source_control_name = nome da aba; source_property_name = #toggle_state; target_property_name = #visible. As outras páginas ficam ocultas.',
    ],
    [
      'A tabbed menu connects exclusive toggles to independent pages of controls.',
      'It changes content inside the current screen; it does not ask Minecraft to open another screen.',
      'Select a panel. Open Vanilla presets → Tabbed menu. Enter Name | content, one page per line, and choose the initial option. Add and confirm the operation. Enable In Game and click the tabs. Leave simulation and select the page in Hierarchy to draw its controls. Save, export and reopen; test in the chosen Minecraft version.',
      'The page uses a view binding: source_control_name = tab name; source_property_name = #toggle_state; target_property_name = #visible. Other pages stay hidden.',
    ],
  ),
  lesson(
    'composed-dropdown',
    'intermediate',
    '#vanilla-elements',
    ['Dropdown com opções sem código', 'Dropdown options without code'],
    [
      'O dropdown reúne um cabeçalho e uma lista de opções com seleção exclusiva.',
      'A lista contém controles reais editáveis, com estado inicial e viewport de rolagem.',
      'Selecione um painel e abra Presets vanilla → Dropdown com opções. Defina título, opções e seleção inicial. Adicione e confirme. No In Game, abra a lista e selecione uma opção. Configure ações no Inspector conforme os handlers disponíveis na tela. Teste abertura, escolha, fechamento e teclado no Minecraft antes de distribuir.',
      'Os estados e view bindings são exportados em JSON UI. Nenhum script de add-on é executado pelo assistente.',
    ],
    [
      'A dropdown combines a header and a list of mutually exclusive options.',
      'Its list contains real editable controls, an initial state and a scrolling viewport.',
      'Select a panel and open Vanilla presets → Dropdown with options. Set the title, options and initial selection. Add and confirm. In In Game, open the list and choose an option. Configure actions in Inspector using handlers available on the screen. Test opening, selection, closing and keyboard in Minecraft before distribution.',
      'States and view bindings export as JSON UI. The assistant executes no add-on scripts.',
    ],
  ),
  lesson(
    'overview',
    'basic',
    '#viewport',
    ['JSON UI e o Manager', 'JSON UI and the Manager'],
    [
      'Uma tela é uma composição de controles descrita em JSON UI.',
      'O aplicativo ajuda a examinar e editar essa composição e simula dados de prévia.',
      'Escolha uma raiz, selecione os controles e consulte a origem no Inspector. O preview não executa scripts do addon.',
      '{"namespace":"treino","main":{"type":"panel","controls":[{"titulo":{"type":"label","text":"Olá"}}]}}',
    ],
    [
      'A screen is a composition of controls described in JSON UI.',
      'The app helps inspect and edit that composition and supplies preview data.',
      'Choose a root, select controls and inspect their source. The preview does not execute add-on scripts.',
      '{"namespace":"training","main":{"type":"panel","controls":[{"title":{"type":"label","text":"Hello"}}]}}',
    ],
  ),
  lesson(
    'vanilla',
    'basic',
    '#resources',
    ['Base vanilla e dependências', 'Vanilla base and dependencies'],
    [
      'A biblioteca vanilla fornece os templates, fontes, texturas e traduções padrão.',
      'Ela resolve heranças que um JSON isolado não contém.',
      'Abra Recursos e a Biblioteca vanilla. Instale a fonte oficial ou importe uma pasta/ZIP da versão correspondente. Confira a origem e não edite a referência protegida.',
      '"botao@common_buttons.light_text_button": { "$button_text": "Abrir" }',
    ],
    [
      'The vanilla library supplies standard templates, fonts, textures and translations.',
      'It resolves inheritance absent from a standalone JSON file.',
      'Open Resources and the vanilla library. Install the official source or import the matching version folder/ZIP. Inspect the origin and keep the reference protected.',
      '"button@common_buttons.light_text_button": { "$button_text": "Open" }',
    ],
  ),
  lesson(
    'packs',
    'basic',
    '#folder',
    ['Abrir JSON, pack e MCPACK', 'Open JSON, pack and MCPACK'],
    [
      'Um pack organiza definições UI e seus recursos em caminhos relativos.',
      'Abrir o pack disponibiliza dependências que faltam ao abrir só um arquivo.',
      'Use Abrir pack para uma pasta; Abrir ZIP aceita ZIP/MCPACK. Abrir JSON mantém o arquivo com sua origem. Confira ui/_ui_defs.json para arquivos novos.',
      'ui/server_form.json → poke_ui/main_pokedex.json → textures/ui/...',
    ],
    [
      'A pack organizes UI definitions and their resources using relative paths.',
      'Opening a pack supplies dependencies missing from a single file.',
      'Use Open pack for a folder; Open ZIP accepts ZIP/MCPACK. Open JSON retains the file origin. Inspect ui/_ui_defs.json for new files.',
      'ui/server_form.json → poke_ui/main_pokedex.json → textures/ui/...',
    ],
  ),
  lesson(
    'explorer',
    'basic',
    '#files',
    ['Explorer, raízes e hierarquia', 'Explorer, roots and hierarchy'],
    [
      'O Explorer lista arquivos; a hierarquia mostra controles; Raiz escolhe a composição.',
      'Eles permitem localizar a definição e distinguir um template de uma tela completa.',
      'Busque o arquivo, abra-o e escolha a raiz. Clique na árvore para selecionar um controle. Ctrl+clique numa referência do código abre sua origem.',
      '"titulo@crafting.crafting_label": {}',
    ],
    [
      'Explorer lists files; the hierarchy shows controls; Root selects the composition.',
      'They help distinguish a reusable template from a complete screen.',
      'Search and open a file, then choose a root. Click the tree to select a control. Ctrl+click a code reference opens its origin.',
      '"title@crafting.crafting_label": {}',
    ],
  ),
  lesson(
    'selection',
    'basic',
    '#canvas',
    ['Selecionar, mover e redimensionar', 'Select, move and resize'],
    [
      'Seleção liga o preview, a árvore, o código e o Inspector.',
      'Ela define a instância editada; uma instância herdada pode ter origem em outro arquivo.',
      'Clique num elemento e arraste ou use suas alças. Em Grid/Stack, o contêiner pai controla a posição. Duplo clique entra na edição dos filhos para reorganizar células ou a ordem da pilha. Desagrupar é uma ação explícita separada.',
      'offset: [10, 5] desloca o controle em relação às âncoras.',
    ],
    [
      'Selection connects preview, tree, code and Inspector.',
      'It identifies the edited instance; inherited instances may originate in another file.',
      'Select and drag a control or use its handles. In Grid/Stack the parent container controls position. Double-click enters child editing to rearrange cells or stack order. Detaching is a separate explicit action.',
      'offset: [10, 5] moves a control relative to its anchors.',
    ],
  ),
  lesson(
    'inspector',
    'basic',
    '.right',
    ['Inspector e origem das propriedades', 'Inspector and property origins'],
    [
      'O Inspector reúne propriedades do controle e sua cadeia de origem.',
      'É onde você edita a instância ou abre a definição compartilhada.',
      'Confira o arquivo em edição antes de mudar um valor. Para labels, edite text; se for uma chave de tradução, abra Editar tradução.',
      '"text": "menu.title" → texts/pt_BR.lang',
    ],
    [
      'Inspector collects control properties and their source chain.',
      'Use it to edit an instance or open its shared definition.',
      'Check the edited file before changing a value. Edit text for labels; when it is a translation key, open Edit translation.',
      '"text": "menu.title" → texts/en_US.lang',
    ],
  ),
  lesson(
    'button-exercise',
    'basic',
    '#templates',
    ['Exercício: botão interativo', 'Exercise: interactive button'],
    [
      'Um botão recebe entradas e pode produzir eventos nativos por button_mappings.',
      'Seu visual e seu evento de saída são configurados separadamente.',
      'Prepare o treino. Insira um button pela ferramenta Desenhar botão, na barra à esquerda da prévia, ou por Ferramentas › Inserção rápida. Selecione-o, mude tamanho e texto, e configure um evento em Interações e dados, no Inspector.',
      '{"from_button_id":"button.menu_select","to_button_id":"button.training","mapping_type":"pressed"}',
    ],
    [
      'A button receives input and may produce native events through button_mappings.',
      'Its appearance and output event are configured separately.',
      'Prepare the exercise. Insert a button with the Draw button tool, on the bar left of the preview, or from Tools › Quick insert. Select it, change size and caption, then add an event in Interactions and data, in Inspector.',
      '{"from_button_id":"button.menu_select","to_button_id":"button.training","mapping_type":"pressed"}',
    ],
    { exercise: 'button' },
  ),
  lesson(
    'images',
    'basic',
    '#templates',
    ['Imagens e nine-slice', 'Images and nine-slice'],
    [
      'image desenha uma textura; nine-slice preserva as bordas no redimensionamento.',
      'Use imagem comum para esticar livremente; nine-slice para molduras e botões.',
      'Selecione uma imagem e abra Escolher textura. Confira UV, uv_size e os metadados JSON ao lado da textura. O zoom do editor não altera size.',
      '{"type":"image","texture":"textures/ui/white","size":[80,24]}',
    ],
    [
      'image draws a texture; nine-slice preserves edges while resizing.',
      'Use a regular image for free stretching and nine-slice for frames and buttons.',
      'Select an image and open Choose texture. Inspect UV, uv_size and the texture sidecar JSON. Editor zoom does not change size.',
      '{"type":"image","texture":"textures/ui/white","size":[80,24]}',
    ],
  ),
  lesson(
    'syntax-comma',
    'basic',
    '#editor',
    ['Exercício: vírgula ausente', 'Exercise: missing comma'],
    [
      'JSON separa propriedades e elementos por vírgulas.',
      'Um erro de sintaxe impede atualizações seguras; a última prévia válida é mantida.',
      'Prepare o treino e procure o marcador vermelho. Corrija manualmente ou abra Problemas, revise a correção e aplique. Desfazer restaura o texto anterior.',
      '{"namespace":"treino" "main":{"type":"panel"}}',
    ],
    [
      'JSON separates properties and array entries with commas.',
      'A syntax error prevents safe updates; the last valid preview is kept.',
      'Prepare the exercise and find the red marker. Fix it manually or open Problems, preview a quick fix and apply it. Undo restores the previous text.',
      '{"namespace":"training" "main":{"type":"panel"}}',
    ],
    { exercise: 'comma', mode: 'split' },
  ),
  lesson(
    'saving',
    'basic',
    '#save',
    ['Salvar, exportar e testar', 'Save, export and test'],
    [
      'Salvar mantém o projeto; exportar cria uma cópia para revisão ou teste.',
      'O resumo de compatibilidade separa erros confirmados, avisos e contexto de runtime.',
      'Salve sua edição e revise dependências antes de exportar. Reabra a cópia no aplicativo e compare no Minecraft da mesma versão. Avisos de suporte não são certeza de erro do jogo.',
      'Salvar → reabrir → comparar geometria → testar no Minecraft.',
    ],
    [
      'Saving keeps the project; exporting creates a copy for review or testing.',
      'The compatibility summary separates confirmed errors, warnings and runtime context.',
      'Save your work and review dependencies before export. Reopen the copy and compare in the matching Minecraft version. A support warning does not prove the game rejects it.',
      'Save → reopen → compare geometry → test in Minecraft.',
    ],
  ),
  lesson(
    'pack-to-game',
    'basic',
    '#files',
    ['Do pack novo até o jogo', 'From a new pack to the game'],
    [
      'Um pack reúne manifest.json, ui/_ui_defs.json, as UIs e as texturas. Novo pack, na tela Início, cria tudo isso.',
      'Registrar a UI não basta: para ela aparecer no jogo, uma tela precisa abrir essa UI.',
      'Crie o pack, desenhe a UI e salve. No menu Arquivo, use Ligar a uma tela do jogo: o assistente grava no pack um arquivo com o nome da tela, só com o trecho modifications. Depois exporte o pack e importe no Minecraft.',
      'Novo pack → desenhar → salvar → ligar à tela → exportar → conferir no Minecraft. A ligação segue a forma da wiki e ainda não foi validada no jogo pelo aplicativo.',
    ],
    [
      'A pack holds manifest.json, ui/_ui_defs.json, the UIs and the textures. New pack, on the Home screen, creates all of that.',
      'Registering the UI is not enough: for it to appear in the game, a screen has to open it.',
      'Create the pack, draw the UI and save. In the File menu, use Link to a game screen: the assistant writes a file named after the screen into the pack, with only the modifications section. Then export the pack and import it in Minecraft.',
      'New pack → draw → save → link to the screen → export → check in Minecraft. The link follows the wiki form and has not been validated in the game by the app yet.',
    ],
  ),
  lesson(
    'layout',
    'intermediate',
    '#workspace-menu',
    ['Organizar a área de trabalho', 'Organize the workspace'],
    [
      'Os painéis do aplicativo são independentes da resolução lógica da UI.',
      'Recolher e redimensionar libera espaço sem reescrever seu JSON.',
      'Use as setas nas bordas, arraste as divisórias ou escolha Exibir. Ctrl+Shift+F amplia a área. Restaurar layout padrão recupera uma organização utilizável.',
      'Explorer → Inspector → Problemas → maximizar timeline → restaurar.',
    ],
  ),
  lesson(
    'controls',
    'intermediate',
    '#templates',
    ['Tipos de controles e presets', 'Control types and presets'],
    [
      'panel agrupa, label escreve, image desenha; button, toggle, slider e edit_box recebem dados e interação.',
      'Escolher o tipo correto evita transformar o elemento apenas para imitar outro controle.',
      'Presets inserem uma composição no elemento selecionado, com layer acima dos irmãos. Templates de runtime ainda precisam do contexto indicado no contrato.',
      'panel → controls → image + label + button',
    ],
    [
      'panel groups, label writes, image draws; button, toggle, slider and edit_box handle interaction and data.',
      'Choosing the right type avoids reshaping an unrelated control to imitate another.',
      'Presets insert a composition into the selected control with a higher sibling layer. Runtime templates still need the context shown by their contract.',
      'panel → controls → image + label + button',
    ],
  ),
  lesson(
    'anchors',
    'intermediate',
    '#canvas',
    ['Âncoras: nove posições', 'Anchors: nine positions'],
    [
      'anchor_from escolhe o ponto de referência no pai; anchor_to escolhe o ponto no próprio controle.',
      'Elas mantêm alinhamento quando pai e viewport mudam de tamanho.',
      'Use o mapa 3×3 abaixo e abra Âncoras no Inspector para editar a seleção. Um centro com offset zero coincide com o centro do pai.',
      '{"anchor_from":"bottom_right","anchor_to":"bottom_right","offset":[-8,-8]}',
    ],
    [
      'anchor_from selects the parent reference point; anchor_to selects a point on the control.',
      'They maintain alignment as parent and viewport sizes change.',
      'Use the 3×3 demo below and open Anchors in Inspector to edit a selection. Center with zero offset matches the parent center.',
      '{"anchor_from":"bottom_right","anchor_to":"bottom_right","offset":[-8,-8]}',
    ],
    { demo: 'anchors' },
  ),
  lesson(
    'dimensions',
    'intermediate',
    '#width',
    ['Offset, percentuais e referência', 'Offset, percentages and reference'],
    [
      '100% depende da dimensão de referência do controle; zoom só amplia sua apresentação.',
      'Uma UI responsiva usa âncoras, tamanhos relativos e restrições explícitas.',
      'Confira Largura calculada e Altura calculada em Hierarquia e posição calculada, no Inspector. Em Grid o filho usa a célula; num painel usa o pai. Redimensione a viewport para testar sem alterar o JSON.',
      '"size": ["100% - 16px", "50%"]',
    ],
    [
      '100% depends on the control reference dimension; zoom only magnifies its display.',
      'Responsive UI uses anchors, relative dimensions and explicit constraints.',
      'Check Calculated width and Calculated height under Hierarchy and calculated position in Inspector. A Grid child uses its cell; a panel child uses its parent. Resize the viewport to test without editing JSON.',
      '"size": ["100% - 16px", "50%"]',
    ],
  ),
  lesson(
    'flow',
    'intermediate',
    '#tree',
    ['Grid, Stack e desagrupar', 'Grid, Stack and detachment'],
    [
      'Grid distribui células; Stack Panel organiza uma sequência horizontal ou vertical.',
      'O contêiner determina a posição dos filhos e move o conjunto.',
      'Edite o pai para mover o layout. Desanexar remove o filho da lista real, preserva sua geometria e o adiciona ao ancestral. Instâncias de coleções não viram cópias estáticas.',
      'Stack [a,b,c,d] → desanexar b → Stack [a,c,d] + b independente.',
    ],
    [
      'Grid distributes cells; Stack Panel arranges a horizontal or vertical sequence.',
      'The container determines child placement and moves the group.',
      'Edit the parent to move the layout. Detachment removes the child from the real list, keeps its geometry and adds it to the ancestor. Collection instances do not become static copies.',
      'Stack [a,b,c,d] → detach b → Stack [a,c,d] + independent b.',
    ],
  ),
  lesson(
    'multiselect',
    'intermediate',
    '#canvas',
    ['Seleção por área e Smart Guides', 'Marquee selection and Smart Guides'],
    [
      'A seleção por área reúne controles; guias ajudam a alinhar e manter espaçamentos.',
      'Mover um grupo conserva distâncias sem editar cada filho de um Grid.',
      'Ctrl+arraste: esquerda→direita contém; sentido inverso intersecta. Depois de começar o arraste, segure Ctrl para suspender o snap; Shift na alça mantém a proporção. Para separar filhos automáticos, use a operação estrutural de desanexação.',
      'Guia verde → alinhamento; distância em pixels → espaçamento.',
    ],
    [
      'Marquee selects several controls; guides help align and space them.',
      'Moving a group keeps distances without editing every Grid child.',
      'Ctrl+drag left→right contains; the reverse direction intersects. After the drag starts, hold Ctrl to bypass snapping; Shift on a handle keeps the proportion. Use structural detachment to separate automatic children.',
      'Green guide → alignment; pixel distance → spacing.',
    ],
  ),
  lesson(
    'transfer',
    'intermediate',
    '#canvas',
    ['Copiar entre UIs e packs', 'Copy between UIs and packs'],
    [
      'Copiar captura controles e suas referências transitivas.',
      'Colar pode incluir definições locais ou manter vínculos externos, sem sobrescrever recursos diferentes.',
      'Use Ctrl+C/Ctrl+V fora de campos de texto. Escolha o destino e revise referências, conflitos e geometria na janela Colar controles. A operação usa um único Undo.',
      'UI A → controle + template + animação → UI B',
    ],
    [
      'Copy captures controls and their transitive references.',
      'Paste may include local definitions or retain external links without overwriting different resources.',
      'Use Ctrl+C/Ctrl+V outside text fields. Select a destination and review references, conflicts and geometry in Paste controls. The operation uses one Undo.',
      'UI A → control + template + animation → UI B',
    ],
  ),
  lesson(
    'lang',
    'intermediate',
    '#localization',
    ['Textos e arquivos LANG', 'Text and LANG files'],
    [
      'Uma chave LANG liga text a uma tradução por idioma.',
      'Ela permite traduzir sem duplicar a estrutura de controles.',
      'Abra Localização / LANG, busque a chave e confira categoria, usos, origem e fallback. Edite a tradução e salve LANG; fontes vanilla podem virar overrides no pack.',
      'menu.title=Meu menu',
    ],
    [
      'A LANG key connects text to a per-language translation.',
      'It allows translation without duplicating control structure.',
      'Open Localization / LANG, search a key and inspect category, usages, origin and fallback. Edit and save LANG; vanilla entries may become pack overrides.',
      'menu.title=My menu',
    ],
  ),
  lesson(
    'bindings',
    'intermediate',
    '#simulation-tab',
    ['Bindings, parâmetros e runtime', 'Bindings, parameters and runtime'],
    [
      '$ identifica parâmetros de template; # identifica propriedades de binding.',
      'Bindings conectam dados de jogo ou controles a texto, visibilidade e outras propriedades.',
      'Abra Simular # / $ para fornecer dados de teste. Dados simulados não são o estado real do jogador e não são exportados como constantes.',
      '{"binding_type":"global","binding_name":"#player_position_text","binding_name_override":"#text"}',
    ],
    [
      '$ identifies template parameters; # identifies binding properties.',
      'Bindings connect game or control data to text, visibility and other properties.',
      'Open Simulate # / $ to supply test data. Simulated values are not real player state and are not exported as constants.',
      '{"binding_type":"global","binding_name":"#player_position_text","binding_name_override":"#text"}',
    ],
    { exercise: 'runtime' },
  ),
  lesson(
    'scenarios',
    'intermediate',
    '#addon-scenarios',
    ['Cenários derivados da UI', 'Scenarios derived from UI'],
    [
      'Um cenário fornece combinações de parâmetros, coleções e estados para a mesma composição.',
      'Ele permite examinar ramos que dependem de dados de jogo.',
      'Abra Cenários desta UI. O editor genérico mostra coleções e bindings encontrados. Para um componente de formulário, abra também a composição server_form que o instancia.',
      'Título + corpo + form_buttons → condições → composição ativa.',
    ],
    [
      'A scenario provides parameters, collections and states for a composition.',
      'It helps inspect branches dependent on game data.',
      'Open Scenarios for this UI. The generic editor exposes discovered collections and bindings. For a form component, also open the server_form composition instantiating it.',
      'Title + body + form_buttons → conditions → active composition.',
    ],
  ),
  lesson(
    'inventory',
    'intermediate',
    '#addon-scenarios',
    ['Inventário: slots e itens', 'Inventory: slots and items'],
    [
      'Slots são controles com geometria e coleções; os ícones de itens são conteúdo separado.',
      'O aplicativo pode preencher coleções de inventário com dados de teste.',
      'Abra o contexto de inventário e use Itens e receitas simuladas ou Preencher inventário com itens de teste. Teste 2×2/3×3, receitas, vazio/preenchido e perfis normal/Pocket.',
      'Célula do Grid → slot → inventory_item_renderer → item simulado.',
    ],
    [
      'Slots are controls with geometry and collections; item icons are separate content.',
      'The app can populate inventory collections using test data.',
      'Open an inventory context and use Simulated items and recipes or Fill inventory with test items. Test 2×2/3×3, recipes, empty/filled and normal/Pocket profiles.',
      'Grid cell → slot → inventory_item_renderer → simulated item.',
    ],
  ),
  lesson(
    'inheritance',
    'advanced',
    '#editor',
    ['Namespaces, herança e templates', 'Namespaces, inheritance and templates'],
    [
      'namespace separa definições; nome@namespace.template aplica herança.',
      'Uma definição compartilhada atende a várias instâncias, com parâmetros próprios.',
      'Ctrl+hover mostra a referência; Ctrl+clique abre a origem. Edite a instância local para mudar só um uso ou a definição para mudar todos. Confira a cadeia no Inspector.',
      '"meu_botao@common_buttons.light_text_button": { "$button_text": "Meu texto" }',
    ],
    [
      'namespace separates definitions; name@namespace.template applies inheritance.',
      'A shared definition serves several instances with their own parameters.',
      'Ctrl+hover highlights the reference; Ctrl+click opens its origin. Edit a local instance for one use or the definition for all uses. Inspect the source chain.',
      '"my_button@common_buttons.light_text_button": { "$button_text": "My text" }',
    ],
  ),
  lesson(
    'conditions',
    'advanced',
    '#inspector',
    ['Condições e ações visuais', 'Visual conditions and actions'],
    [
      'Condições são expressões nativas que produzem propriedades; eventos mapeiam entradas.',
      'O editor ajuda a compor bindings sem guardar regras exclusivas do aplicativo no pack.',
      'No Inspector, abra Interações e dados. Combine símbolos, operadores e valores, escolha o destino e revise o JSON. O runtime do addon ainda precisa tratar o evento produzido.',
      '{"binding_type":"view","source_property_name":"(#level > 5)","target_property_name":"#visible"}',
    ],
    [
      'Conditions are native expressions producing properties; events map inputs.',
      'The editor helps compose bindings without saving app-only rules in the pack.',
      'In Inspector, open Interactions and data. Combine symbols, operators and values, choose a target and review JSON. The add-on runtime must still handle the produced event.',
      '{"binding_type":"view","source_property_name":"(#level > 5)","target_property_name":"#visible"}',
    ],
  ),
  lesson(
    'collections',
    'advanced',
    '#dynamic-scenarios',
    ['Coleções e factories', 'Collections and factories'],
    [
      'Coleções fornecem linhas de dados; factories criam controles por identificador.',
      'Elas permitem listas, botões dinâmicos, slots e conteúdos condicionais.',
      'Inspecione collection_name, bindings de coleção e control_ids. No editor de cenários, selecione a coleção realmente encontrada e forneça suas linhas. Não copie uma instância gerada como se fosse sua definição.',
      'collection_name → grid_item_template → bindings de cada linha',
    ],
    [
      'Collections provide data rows; factories create controls by identifier.',
      'They support lists, dynamic buttons, slots and conditional content.',
      'Inspect collection_name, collection bindings and control_ids. In the scenario editor, choose a discovered collection and supply rows. Do not copy a generated instance as though it were its definition.',
      'collection_name → grid_item_template → per-row bindings',
    ],
  ),
  lesson(
    'timeline',
    'advanced',
    '#animation-editor',
    ['Timeline e keyframes', 'Timeline and keyframes'],
    [
      'A timeline edita valores ao longo do tempo e gera animações nativas encadeadas por next.',
      'Ela permite ajustar duração, easing, eventos e testar a prévia antes de aplicar.',
      'Selecione o controle, abra Editar animações e crie uma faixa. Arraste os marcadores ou edite tempo/valor. Use Reproduzir; Aplicar ao controle confirma uma transação. Maximizar painel amplia a timeline.',
      'anim_type + from + to + duration + easing + next',
    ],
    [
      'The timeline edits time-based values and generates native animations chained through next.',
      'It helps adjust duration, easing and events and preview them before applying.',
      'Select a control, open Edit animations and create a track. Drag markers or edit time/value. Use Play; Apply to control commits one transaction. Maximize panel expands the timeline.',
      'anim_type + from + to + duration + easing + next',
    ],
  ),
  lesson(
    'sprites',
    'advanced',
    '#animation-editor',
    ['Flipbooks e Aseprite', 'Flipbooks and Aseprite'],
    [
      'Um flipbook troca regiões UV; Aseprite usa metadados dos frames junto à imagem.',
      'Eles animam sprites sem inventar controles ou formatos exclusivos no JSON exportado.',
      'Escolha a spritesheet, confira uv_size e configure frame_step/frame_count/fps. Aseprite exige metadados válidos; frames rotacionados não são convertidos silenciosamente.',
      '{"anim_type":"flip_book","initial_uv":[0,0],"frame_step":16,"frame_count":4,"fps":8}',
    ],
    [
      'A flipbook changes UV regions; Aseprite uses frame metadata beside the image.',
      'They animate sprites without inventing controls or export-only JSON formats.',
      'Choose a spritesheet, inspect uv_size and set frame_step/frame_count/fps. Aseprite needs valid metadata; rotated frames are not silently converted.',
      '{"anim_type":"flip_book","initial_uv":[0,0],"frame_step":16,"frame_count":4,"fps":8}',
    ],
  ),
  lesson(
    'hud',
    'advanced',
    '#dynamic-scenarios',
    ['HUD e dados do jogador', 'HUD and player data'],
    [
      'A HUD combina controles, renderizadores nativos e propriedades fornecidas pelo jogo.',
      'Inspecionar dependências revela o que falta para vida, XP, hotbar ou bossbars aparecerem.',
      'Abra a HUD completa e o cenário. Forneça nível/progresso apenas aos bindings encontrados e confira visibilidade/coleções no Inspector. Um campo de simulação não altera o jogador no Minecraft.',
      'Definição → template → binding → valor simulado → visibilidade → controle real.',
    ],
    [
      'HUD combines controls, native renderers and game-provided properties.',
      'Inspecting dependencies reveals what health, XP, hotbar or bossbars need to appear.',
      'Open the complete HUD and its scenario. Supply level/progress only to discovered bindings and inspect visibility/collections. A simulation field does not alter the Minecraft player.',
      'Definition → template → binding → simulated value → visibility → actual control.',
    ],
  ),
  lesson(
    'missing-reference',
    'advanced',
    '#problems',
    ['Diagnosticar dependências', 'Diagnose dependencies'],
    [
      'Referências ausentes podem indicar template, animação, textura ou pack não carregado.',
      'O diagnóstico deve diferenciar ausência confirmada de contexto disponível somente no jogo.',
      'Prepare o treino, examine a referência inexistente e crie uma definição local real ou ajuste o caminho. O aplicativo não inventa o template nem transforma bindings # em erros.',
      '"card@training.missing": {}',
    ],
    [
      'Missing references may indicate an unloaded template, animation, texture or pack.',
      'Diagnostics must distinguish confirmed missing content from game-only context.',
      'Prepare the exercise, inspect the missing reference and create a real local definition or fix the path. The app does not invent templates or mark # bindings as syntax errors.',
      '"card@training.missing": {}',
    ],
    { exercise: 'reference', mode: 'split' },
  ),
  lesson(
    'syntax-braces',
    'advanced',
    '#editor',
    ['Exercício: delimitadores e strings', 'Exercise: delimiters and strings'],
    [
      'Chaves fecham objetos, colchetes fecham listas e aspas delimitam texto.',
      'Um reparo seguro precisa respeitar o contexto do parser.',
      'Prepare o treino incompleto e feche seus delimitadores. O aplicativo só oferece correção automática quando a proposta completa passa pelo parser; textos ambíguos exigem revisão manual.',
      '{"namespace":"training","main":{"type":"panel","controls":[',
    ],
    [
      'Braces close objects, brackets close arrays and quotes delimit text.',
      'A safe repair must respect parser context.',
      'Prepare the incomplete exercise and close its delimiters. The app offers an automatic fix only when the complete proposal passes the parser; ambiguous text needs manual review.',
      '{"namespace":"training","main":{"type":"panel","controls":[',
    ],
    { exercise: 'braces', mode: 'split' },
  ),
  lesson(
    'fidelity',
    'advanced',
    '#canvas',
    ['Fidelidade, exportação e Minecraft', 'Fidelity, export and Minecraft'],
    [
      'O preview é uma interpretação do JSON UI; o motor do jogo também fornece renderizadores e dados.',
      'Comparar exige mesma versão, pack, GUI scale, resolução e cenário.',
      'Use Rastrear origem e Verificar fidelidade, salve/reabra e compare a cópia no jogo. Registre diferenças reais; mensagens de suporte do aplicativo não substituem testes nativos.',
      'Original → edição → JSON reconstruído → reabertura → captura do jogo.',
    ],
    [
      'Preview interprets JSON UI; the game engine also supplies renderers and data.',
      'Comparison requires matching version, pack, GUI scale, resolution and scenario.',
      'Use Trace source and Verify fidelity, save/reopen and compare the copy in-game. Record actual differences; App support messages do not replace native tests.',
      'Original → edit → reconstructed JSON → reopen → game capture.',
    ],
  ),
  lesson(
    'profiling',
    'advanced',
    '#workspace-menu',
    ['Desempenho e movimento reduzido', 'Performance and reduced motion'],
    [
      'A preparação reutiliza documentos, layouts e texturas; a interface usa transições curtas.',
      'Métricas ajudam a separar parsing, layout, bindings e desenho.',
      'Abra Desempenho / profiling, capture operações comparáveis e examine os tempos. Configurações permite reduzir/desativar animações. Sem animação ativa, a prévia trabalha sob demanda.',
      'Comparar abertura fria/quente, miss/hit de cache, frame ms, memória e recursos.',
    ],
    [
      'Preparation reuses documents, layouts and textures; the interface uses short transitions.',
      'Metrics help separate parsing, layout, bindings and rendering costs.',
      'Open Performance / profiling, capture comparable operations and inspect timings. Settings can reduce/disable interface motion. Without active animation, preview renders on demand.',
      'Compare cold/warm opening, cache miss/hit, frame ms, memory and resources.',
    ],
  ),
];
lessons.splice(
  lessons.findIndex(l => l.id === 'inspector') + 1,
  0,
  lesson(
    'screen-contents',
    'intermediate',
    '#screen-contents',
    ['Screen Contents e edição de contexto', 'Screen Contents and contextual editing'],
    [
      'Screen Content é uma composição de conteúdo identificada por referências, parâmetros ou destinos de factory. Nem toda composição é uma Screen independente.',
      'Escolher o contexto correto evita editar um template compartilhado quando se pretende alterar somente uma variante. A lista distingue conteúdo instanciado de uma referência declarada que ainda depende do runtime.',
      'Abra Screen Contents e confira origem, definição e dados pendentes. Editar apenas este contexto delimita os cliques aos filhos; a raiz fica acessível pelo breadcrumb. As propriedades gravam overrides locais compatíveis. Editar definição compartilhada atua sobre todos os seus usos. Se a lista não confirmar um conteúdo, use a raiz manual.',
      'screen → body@$screen_content → shared.content → controles locais',
    ],
    [
      'A Screen Content is a composition identified through references, parameters or factory targets. Not every composition is an independent Screen.',
      'Choosing the right context prevents changing a shared template when only one variant should change. The list distinguishes an instantiated composition from a declared reference awaiting runtime data.',
      'Open Screen Contents and inspect its source, definition and missing data. Edit only this context limits normal clicks to its children; access its root through the breadcrumb. Properties create compatible local overrides. Edit shared definition affects every use. Use manual root selection when discovery cannot confirm content.',
      'screen → body@$screen_content → shared.content → local controls',
    ],
  ),
  lesson(
    'template-editing',
    'advanced',
    '.origin-inspector',
    ['Editar templates, factories e origens', 'Edit templates, factories and sources'],
    [
      'Uma instância gerada representa uma definição reutilizada, com parâmetros, bindings e dados de coleção. Sua geometria de prévia não é uma nova declaração JSON.',
      'Editar a definição mantém a factory dinâmica. Um clone estático perderia o vínculo com a coleção. Um override local só é possível quando existe um caminho serializável para o uso específico.',
      'Selecione o controle e abra Origem e herança. Escolha Editar definição compartilhada para gravar na origem mantendo a composição atual. Edite textura, alpha, layer ou label em Propriedades do JSON; use Ver origem e Editar parâmetro quando o valor vier de uma variável. Salvar exibe o nome do arquivo afetado. Undo e Redo usam esse documento. Encontrar referências lista os usos indexados. Dados da coleção é uma simulação separada.',
      'Instância → template → background/label → arquivo de origem → alteração real → Undo → salvar/reabrir.',
    ],
    [
      'A generated instance represents a reusable definition with parameters, bindings and collection data. Its preview geometry is not a new JSON declaration.',
      'Editing the definition keeps the factory dynamic. A static clone would lose the collection relationship. Local overrides require a serializable path for that particular use.',
      'Select a control and open Origin and inheritance. Choose Edit shared definition to write its source while keeping the current composition visible. Edit texture, alpha, layer or label under JSON properties; use Show origin and Edit parameter for variable values. Save identifies the affected file. Undo and Redo use that document. Find references lists indexed uses. Collection data remains a separate simulation.',
      'Instance → template → background/label → source file → actual edit → Undo → save/reopen.',
    ],
    {
      context: [
        'Selecione um controle na Hierarquia ou na prévia: a seção Origem e herança aparece no Inspector.',
        'Select a control in the Hierarchy or the preview: the Origin and inheritance section appears in the Inspector.',
      ],
    },
  ),
);
lessons.splice(
  lessons.findIndex(l => l.id === 'sprites'),
  0,
  lesson(
    'first-animation',
    'advanced',
    '#animation-editor',
    ['Exercício: sua primeira animação de UI', 'Exercise: your first UI animation'],
    [
      'Uma animação de UI altera propriedades de controles; ela não usa ossos de entidades. A timeline representa valores com keyframes, e o Minecraft recebe segmentos from/to ligados por next.',
      'O exercício cria a entrada de um botão em 0,3 s usando o preview real, a régua, as faixas e o Inspector. O layout base deve permanecer intacto.',
      'Prepare o treino, selecione o botão e abra Editar animações. Na faixa offset, selecione o keyframe inicial em 0 s e arraste o botão para a esquerda com Editar keyframe ativo. Selecione o último keyframe, altere o tempo para 0,3 s e mantenha o valor final [0,0]. Escolha out_cubic, aplique ao controle e reproduza. Experimente Ctrl+clique, botão direito e Ctrl+Z. Abra a definição JSON e confira os valores antes de salvar/exportar.',
      '0,0 s: offset [-60,0] → 0,3 s: offset [0,0] → Play. A régua só muda o instante; arrastar no modo keyframe altera a animação.',
    ],
    [
      'A UI animation changes control properties; it does not animate entity bones. The timeline represents keyframe values while Minecraft receives from/to segments chained by next.',
      'This exercise creates a 0.3 s button entrance using the actual preview, ruler, tracks and Inspector. Base layout must remain unchanged.',
      'Prepare training, select the button and open Edit animations. On the offset track select the initial keyframe at 0 s and drag the button left with Edit keyframe active. Select the last keyframe, set its time to 0.3 s and keep its final value [0,0]. Choose out_cubic, apply to the control and play. Try Ctrl+click, right-click and Ctrl+Z. Open its JSON definition and inspect the values before saving/exporting.',
      '0.0 s: offset [-60,0] → 0.3 s: offset [0,0] → Play. The ruler only changes time; dragging in keyframe mode changes the animation.',
    ],
    { exercise: 'animation' },
  ),
);
// Complete English entry for workspace organization (kept near its shared UI names).
lessons.find(l => l.id === 'layout').en = [
  'App panels are independent of logical Minecraft UI resolution.',
  'Collapsing and resizing frees workspace without rewriting JSON.',
  'Use edge arrows, drag dividers or choose View. Ctrl+Shift+F expands the workspace. Restore default layout recovers a usable arrangement.',
  'Explorer → Inspector → Problems → maximize timeline → restore.',
];
lessons.push(
  lesson(
    'variables-definitions',
    'advanced',
    '#variables-definitions',
    ['Variáveis, namespaces e definições de UI', 'Variables, namespaces and UI definitions'],
    [
      'Variáveis $ guardam parâmetros e expressões. Globais vêm de ui/_global_variables.json; locais e herdadas pertencem ao controle/template. Bindings # pertencem ao runtime. ui/_ui_defs.json registra arquivos, não valores.',
      'A Central permite descobrir declaração, valor efetivo, dependentes e arquivo de origem sem substituir referências por valores fixos. O índice diferencia escopos; uma variável local pode sombrear outra global.',
      'Abra Variáveis e Definições. Use as abas de globais, locais, namespaces, registros, referências e diagnósticos. Escolha uma variável para editar conforme o tipo, seguir usos ou abrir a origem com Ctrl+clique. Renomear exige revisar os documentos e recusa escopos ambíguos. No contexto Crafting Table, Criar override grava uma variante local; editar a variável compartilhada pode afetar outros usos. Dados de cenário são temporários. Salve arquivos novos em ui/ e confirme seus registros antes de exportar o pack. O exercício abaixo usa somente um documento de treino.',
      'Treino: abra a Central, procure $training_surface em Variáveis locais, altere seu caminho de textura e confira o resultado. O controle deve continuar com texture: "$training_surface". Use Undo/Redo. _ui_defs: {"ui_defs":["ui/minha_tela.json"]}.',
    ],
    [
      'Variables prefixed with $ store parameters and expressions. Globals come from ui/_global_variables.json; local and inherited values belong to a control/template. Runtime bindings use #. ui/_ui_defs.json registers files rather than variable values.',
      'The Center connects declarations, effective values, dependent controls and source files without replacing references with fixed values. Scope indexing distinguishes local variables shadowing globals.',
      'Open Variables and Definitions. Use global, local, namespace, registration, reference and diagnostic tabs. Edit a value using its type, follow uses or Ctrl+click its declaration. Review documents before renaming; ambiguous scopes are rejected. In a Crafting Table context, Create override writes a local variant; shared variable edits may affect other uses. Scenario values are temporary. Save new files under ui/ and check registrations before exporting the pack. Training uses a separate document.',
      'Training: open the Center, find $training_surface under local variables, change its texture path and inspect the result. The control must retain texture: "$training_surface". Try Undo/Redo. _ui_defs: {"ui_defs":["ui/my_screen.json"]}.',
    ],
    { exercise: 'variables' },
  ),
);
export function lessonText(lesson, locale) {
  const index = locale === 'en' ? 1 : 0;
  // context: como chegar ao alvo quando ele só aparece numa situação (por exemplo, com um controle selecionado).
  return { title: lesson.title[index], parts: lesson[index ? 'en' : 'pt'], context: lesson.context?.[index] };
}
export class LearningProgress {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    let state = {};
    try {
      state = JSON.parse(storage.getItem('bedrock-learning-v1')) || {};
    } catch {}
    this.state = {
      completed: Object.fromEntries(
        Object.entries(state.completed || {}).filter(
          ([key, value]) => lessons.some(l => l.id === key) && value === true,
        ),
      ),
      current: lessons.some(l => l.id === state.current) ? state.current : null,
      exercise: state.exercise && typeof state.exercise === 'object' ? state.exercise : {},
    };
  }
  save() {
    this.storage.setItem('bedrock-learning-v1', JSON.stringify(this.state));
  }
  start(id) {
    if (!lessons.some(l => l.id === id)) return;
    this.state.current = id;
    this.save();
  }
  complete(id) {
    this.state.completed[id] = true;
    this.state.current = null;
    this.save();
  }
  reset(id) {
    delete this.state.completed[id];
    delete this.state.exercise[id];
    this.save();
  }
  search(query = '', level = 'all', locale = 'pt-BR') {
    query = query.toLowerCase();
    return lessons.filter(
      l =>
        (level === 'all' || l.level === level) &&
        [l.id, ...l.title, ...lessonText(l, locale).parts].join(' ').toLowerCase().includes(query),
    );
  }
}
