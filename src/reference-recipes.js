import { actionFormPreset } from './action-form-preset.js';
// Self-contained teaching scenes. They use the library's generated texture and
// never become exports or claim a game's native context/bindings are available.
const texture = 'textures/__studio_reference/checker';
const image = (extra = {}) => ({
  type: 'image',
  texture,
  uv: [0, 0],
  uv_size: [16, 16],
  size: [80, 50],
  ...extra,
});
const scene = controls => ({
  namespace: 'reference_lab',
  main: { type: 'panel', size: [320, 180], controls },
});
export const practicalRecipes = [
  ...['in', 'out'].map(direction => ({
    id: 'button_fade_' + direction,
    name: direction === 'in' ? 'Botão → aparecer com fade-in' : 'Botão → desaparecer com fade-out',
    english: 'Button alpha animation ' + direction,
    openable: true,
    description:
      'Um botão emite button.reference.fade e o painel de destino referencia uma animação de alpha em anims. O exemplo usa a textura white disponível nos Samples. Testado no aplicativo; validação Minecraft pendente.',
    steps: [
      'Clique no botão da demonstração para iniciar o efeito; clique novamente para repetir.',
      'Use Abrir exemplo no editor para criar um documento novo, separado do seu projeto. Selecione trigger e abra Interações e dados → Adicionar ação para configurar outra ação.',
      'Salve como e exporte com dependências. Integre a composição numa Screen compatível e teste no Minecraft; uma definição main isolada não abre uma tela por si só.',
    ],
    make: () => ({
      ...scene([
        {
          trigger: {
            type: 'button',
            size: [110, 28],
            offset: [-75, -45],
            button_mappings: [
              {
                from_button_id: 'button.menu_select',
                to_button_id: 'button.reference.fade',
                mapping_type: 'pressed',
              },
            ],
            controls: [
              {
                surface: {
                  type: 'image',
                  texture: 'textures/ui/white',
                  fill: true,
                  keep_ratio: false,
                  color: [0.3, 0.55, 0.25],
                  size: ['100%', '100%'],
                },
              },
              {
                caption: {
                  type: 'label',
                  text: 'Reproduzir efeito',
                  size: ['100%', '100%'],
                  text_alignment: 'center',
                },
              },
            ],
          },
        },
        {
          target: {
            type: 'panel',
            size: [110, 65],
            offset: [55, 25],
            // A panel draws nothing: without this its alpha never reaches the children.
            propagate_alpha: true,
            anims: ['@reference_lab.fade'],
            controls: [
              {
                surface: {
                  type: 'image',
                  texture: 'textures/ui/white',
                  fill: true,
                  keep_ratio: false,
                  color: [0.25, 0.55, 0.65],
                  size: ['100%', '100%'],
                },
              },
              {
                caption: {
                  type: 'label',
                  text: 'Painel de destino',
                  size: ['100%', '100%'],
                  text_alignment: 'center',
                },
              },
            ],
          },
        },
      ]),
      fade: {
        anim_type: 'alpha',
        duration: 1,
        from: direction === 'in' ? 0 : 1,
        to: direction === 'in' ? 1 : 0,
        play_event: 'button.reference.fade',
      },
    }),
  })),
  {
    id: 'toggle_visibility',
    name: 'Toggle → mostrar ou ocultar painel',
    english: 'Toggle panel visibility',
    openable: true,
    description:
      'O binding de view liga #toggle_state à visibilidade de outro controle. Use o mesmo toggle para ativar, desativar e reativar. Testado no aplicativo; validação Minecraft pendente.',
    steps: [
      'Clique no toggle na demonstração. O painel aparece e desaparece por binding.',
      'Abra o exemplo no editor. Selecione toggle_menu e use Interações e dados → Adicionar ação → Mostrar ou ocultar outro elemento; escolha o destino.',
      'Salve, exporte e verifique o nome da view no contexto da Screen do Minecraft. Não é necessário inventar um play_event para controlar visibilidade.',
    ],
    make: () => {
      const data = {
        namespace: 'reference_lab',
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [
            {
              toggle_menu: {
                type: 'toggle',
                toggle_name: 'reference_menu',
                size: [120, 30],
                offset: [-70, -45],
                toggle_default_state: false,
                controls: [
                  {
                    caption: {
                      type: 'label',
                      text: 'Alternar painel',
                      size: ['100%', '100%'],
                      text_alignment: 'center',
                    },
                  },
                ],
              },
            },
            {
              target: {
                type: 'panel',
                size: [110, 65],
                offset: [55, 25],
                bindings: [
                  {
                    binding_type: 'view',
                    source_control_name: 'toggle_menu',
                    source_property_name: '#toggle_state',
                    target_property_name: '#visible',
                  },
                ],
                controls: [
                  {
                    surface: {
                      type: 'image',
                      texture: 'textures/ui/white',
                      fill: true,
                      keep_ratio: false,
                      color: [0.25, 0.55, 0.65],
                      size: ['100%', '100%'],
                    },
                  },
                  {
                    caption: {
                      type: 'label',
                      text: 'Painel visível',
                      size: ['100%', '100%'],
                      text_alignment: 'center',
                    },
                  },
                ],
              },
            },
          ],
        },
      };
      return data;
    },
  },

  {
    id: 'button_animation_chain',
    name: 'Botão → animação com vários keyframes',
    english: 'Button triggers a multi-keyframe animation',
    description:
      'Conecte uma animação inteira pelo Inspector. A cadeia next é especializada sem mudar a definição compartilhada; clique no botão desta demonstração para iniciar novamente.',
    steps: [
      'Selecione o botão no preview e expanda Interações e dados no Inspector.',
      'Clique no ícone + Adicionar ação e escolha Tocar animação. Escolha o elemento afetado e a primeira definição da animação, mesmo que tenha vários keyframes.',
      'Revise o destino e aplique. O aplicativo cria definições locais e conecta todos os segmentos next; a definição compartilhada permanece intacta.',
      'Ative o In Game para testar. Clique no botão abaixo, espere terminar e clique outra vez. A prévia isolada reinicia a cadeia sem alterar seu projeto.',
      'No Minecraft, o evento precisa ser reconhecido no contexto da tela. A simulação não prova que um handler customizado é aceito pelo jogo. Preserve eventos nativos e teste exportação.',
    ],
    make: () => ({
      ...scene([
        {
          trigger: {
            type: 'button',
            size: [110, 30],
            offset: [-60, -45],
            button_mappings: [
              {
                from_button_id: 'button.menu_select',
                to_button_id: 'button.reference.animate',
                mapping_type: 'pressed',
              },
            ],
            controls: [
              { surface: image({ size: ['100%', '100%'], color: [0.5, 0.8, 0.4] }) },
              { caption: { type: 'label', text: 'Animar', size: ['100%', '100%'], layer: 1 } },
            ],
          },
        },
        { target: image({ size: [36, 36], offset: '@reference_lab.motion' }) },
      ]),
      motion: {
        anim_type: 'offset',
        from: [-95, 30],
        to: [0, 30],
        duration: 0.5,
        play_event: 'button.reference.animate',
        next: '@reference_lab.motion_finish',
      },
      motion_finish: { anim_type: 'offset', from: [0, 30], to: [95, 30], duration: 0.5 },
    }),
  },
  {
    id: 'numeric_text_conversion',
    name: 'Texto 06 e número 6',
    english: 'Leading zero text and numeric conversion',
    description:
      'A entrada de texto preserva zeros. A expressão (0 + #raw) converte em número; concatenar depois produz 6, sem o zero inicial. Caminhos de textura continuam sendo texto.',
    inputs: [{ label: 'Texto numérico de teste', binding: '#raw', value: '06' }],
    steps: [
      'Altere o campo de teste entre 06, 6 e 0012; compare as duas saídas. O JSON do projeto não muda.',
      'Em um binding view, use (0 + #raw) como origem para converter e escolha outro nome como destino, por exemplo #number.',
      'Para mostrar o número, outra expressão pode usar texto + #number. Um caminho que precise de zeros deve usar o texto original.',
      'Texto alfanumérico não vira número automaticamente. A página de conversões registra diferenças entre versões; teste a tela no Minecraft.',
    ],
    make: () =>
      scene([
        {
          raw: {
            type: 'label',
            text: '#text',
            size: [280, 28],
            offset: [0, -24],
            property_bag: { '#raw': '06' },
            bindings: [
              {
                binding_type: 'view',
                source_property_name: "('Texto: ' + #raw)",
                target_property_name: '#text',
              },
            ],
          },
        },
        {
          converted: {
            type: 'label',
            text: '#text',
            size: [280, 28],
            offset: [0, 24],
            property_bag: { '#raw': '06' },
            bindings: [
              { binding_type: 'view', source_property_name: '(0 + #raw)', target_property_name: '#number' },
              {
                binding_type: 'view',
                source_property_name: "('Número: ' + #number)",
                target_property_name: '#text',
              },
            ],
          },
        },
      ]),
  },
  {
    id: 'minute_texture_conversion',
    name: 'Minuto: texto 01 ou número 1',
    english: 'Minute suffix: text 01 or number 1',
    description:
      'Subtrair o prefixo deixa o sufixo textual. A conversão explícita (0 + sufixo) remove zeros antes de concatenar o caminho. Compare os dois resultados sem alterar seu projeto.',
    inputs: [
      {
        label: 'Texto completo do formulário',
        binding: '#form_text',
        value: '\u00a7eTime: 06:00 AM \u00a7bPower: 100',
      },
    ],
    steps: [
      'Mude 06:00 para 06:01 ou 06:06 e compare minute00/minute0, minute01/minute1 e minute06/minute6.',
      'As precisões %.14s e %.12s contam bytes UTF-8, incluindo o sinal de formatação. Mudar o prefixo exige ajustar a extração.',
      'O operador menos entre textos remove o prefixo. Para conversão numérica explícita, use (0 + (#minute - #minute_variable)).',
      'Concatene o resultado numérico ao caminho somente depois da conversão. Se o nome real da imagem tiver 01, preserve o texto original.',
      'Esta demonstração usa o resolvedor do aplicativo e a conversão documentada pela Bedrock Wiki. Comportamentos implícitos da versão do Minecraft ainda precisam de comparação no jogo.',
    ],
    make: () =>
      scene(
        ['textual', 'numeric'].map((kind, index) => ({
          [kind]: {
            type: 'label',
            text: '#result',
            size: [300, 50],
            offset: [0, index ? 35 : -35],
            property_bag: { '#form_text': '\u00a7eTime: 06:00 AM \u00a7bPower: 100' },
            bindings: [
              {
                binding_type: 'view',
                source_property_name: "('%.14s' * #form_text)",
                target_property_name: '#minute',
              },
              {
                binding_type: 'view',
                source_property_name: "('%.12s' * #minute)",
                target_property_name: '#minute_variable',
              },
              {
                binding_type: 'view',
                source_property_name:
                  kind === 'numeric'
                    ? "('Numerico: minute' + (0 + (#minute - #minute_variable)))"
                    : "('Textual: minute' + (#minute - #minute_variable))",
                target_property_name: '#result',
              },
            ],
          },
        })),
      ),
  },
  {
    id: 'binding_texture_path',
    name: 'Binding que escolhe textura',
    english: 'Binding resolves a texture path',
    description:
      'O binding produz um caminho completo e a propriedade texture referencia o destino. O arquivo precisa existir nas fontes do pack; um caminho calculado não cria uma imagem.',
    inputs: [{ label: 'Caminho de textura do laboratório', binding: '#chosen_path', value: texture }],
    steps: [
      'O campo começa com a textura gerada só para esta biblioteca. Mude o caminho para observar a referência não resolvida e restaure o exemplo.',
      'No controle image, use texture com o nome do binding de destino, por exemplo #computed_texture.',
      'Adicione binding view: origem #chosen_path, destino #computed_texture. A origem pode ser uma expressão que retorna texto.',
      'No projeto real, confira o caminho resolvido no Inspector. Texturas/generator e textures/ui/generator são pastas diferentes; o aplicativo não escolhe silenciosamente outra imagem.',
      'O quadriculado desta biblioteca não é exportável. Escolha uma imagem real do pack para seu projeto e teste com o dado enviado pelo jogo.',
    ],
    make: () =>
      scene([
        {
          art: image({
            size: [100, 70],
            offset: [0, -12],
            texture: '#computed_texture',
            property_bag: { '#chosen_path': texture },
            bindings: [
              {
                binding_type: 'view',
                source_property_name: '#chosen_path',
                target_property_name: '#computed_texture',
              },
            ],
          }),
        },
        {
          caption: {
            type: 'label',
            text: '#text',
            size: [300, 36],
            offset: [0, 55],
            property_bag: { '#chosen_path': texture },
            bindings: [
              { binding_type: 'view', source_property_name: '#chosen_path', target_property_name: '#text' },
            ],
          },
        },
      ]),
  },
  {
    id: 'action_form_title',
    name: 'Action Form por título',
    english: 'Action Form by title',
    description:
      'O título exato escolhe uma composição; o restante usa long_form vanilla. A factory e a coleção form_buttons mantêm a geração e os índices nativos.',
    steps: [
      'Na Home ou em Arquivo, abra Action Form por título. Digite o título exato que o BP enviará e o nome do arquivo do layout.',
      'Escolha Lista ou Grade 3 × 3, modelos baseados no UI Tester. Use o ícone + para incluir outros títulos no mesmo conjunto.',
      'Confirme no ícone de aplicar. O aplicativo cria server_form.json, os layouts em arquivos separados e _ui_defs.json; não sobrescreve o pack aberto.',
      'Abra a aba do layout desejado para editar menu. No roteador template_router, altere #title_text em Simular # / $ para conferir a variante e o fallback normal. Os valores são de simulação, não um envio real do BP.',
      'Exporte por Arquivo → Exportar UI e dependências para pasta. Mesmo ao editar um layout, a exportação inclui o roteador e os demais membros do conjunto. Uma nova pasta de RP evita sobrescrever seu pack; a integração com outro server_form precisa de revisão.',
      'No Minecraft, teste o mesmo título, corpo e quantidade de botões do BP e confirme os índices de resposta. Modal Forms mantêm a rota nativa. Testes do aplicativo não comprovam a execução nativa.',
      'O exemplo abaixo demonstra o modelo anterior de faixa lateral, que continua disponível na seção recolhível Modelo anterior do assistente.',
    ],
    make: () => {
      const d = actionFormPreset(),
        main = structuredClone(d.studio_action_layout);
      main.controls = main.controls.filter(
        row => !Object.keys(row)[0].startsWith('scroll@') && !Object.keys(row)[0].startsWith('close@'),
      );
      const top = { anchor_from: 'top_left', anchor_to: 'top_left' };
      main.controls.push(
        { body: { type: 'label', text: 'Escolha uma opção', size: [225, 24], offset: [106, 60], ...top } },
        ...['Abrir painel', 'Ver recursos', 'Voltar'].map((text, i) => ({
          ['option_' + i]: {
            type: 'button',
            size: [226, 30],
            offset: [106, 91 + i * 38],
            ...top,
            button_mappings: [
              {
                from_button_id: 'button.menu_select',
                to_button_id: 'button.reference_option_' + i,
                mapping_type: 'pressed',
              },
            ],
            controls: [
              {
                background: {
                  type: 'image',
                  texture: 'textures/ui/button_borderless_light',
                  nineslice_size: 2,
                  keep_ratio: false,
                  size: ['100%', '100%'],
                  color: [1, 1, 1],
                },
              },
              { caption: { type: 'label', text, size: ['100%', '100%'], text_alignment: 'center' } },
            ],
          },
        })),
      );
      return { ...d, main };
    },
  },
  {
    id: 'native_button_event',
    name: 'Botão e evento de saída',
    english: 'Button output event',
    description:
      'Um evento de entrada é encaminhado a um handler nativo. O botão não executa código arbitrário; o handler precisa existir na tela do jogo.',
    steps: [
      'Selecione o botão no projeto e expanda Interações e dados no Inspector.',
      'Configure o evento de entrada e o destino nas ações; depois edite os mapeamentos existentes diretamente no Inspector.',
      'Use o ícone de simulação para testar os estados. A demonstração da biblioteca não fecha o aplicativo e não comprova o handler no Minecraft.',
    ],
    make: () =>
      scene([
        {
          close: {
            type: 'button',
            size: [160, 42],
            offset: [0, -25],
            button_mappings: [
              {
                from_button_id: 'button.menu_select',
                to_button_id: 'button.menu_exit',
                mapping_type: 'pressed',
              },
            ],
            controls: [
              { background: image({ size: ['100%', '100%'], color: [0.8, 0.3, 0.3] }) },
              { caption: { type: 'label', text: 'Fechar / Close', size: ['100%', '100%'], layer: 1 } },
            ],
          },
        },
        {
          explanation: {
            type: 'label',
            text: 'button.menu_select → button.menu_exit',
            size: [290, 28],
            offset: [0, 35],
            text_alignment: 'center',
          },
        },
      ]),
  },
  {
    id: 'toggle_images',
    name: 'Imagens dos estados de toggle',
    english: 'Toggle state images',
    description:
      'Marcado e desmarcado apontam para controles de imagem diferentes. Editar pixels gera uma cópia e pode substituir só a referência do estado escolhido.',
    steps: [
      'Selecione o toggle e expanda Texturas por estado.',
      'Clique no lápis da miniatura do estado Marcado. Desenhe e escolha nome/caminho no rodapé.',
      'Use Salvar cópia e aplicar ao controle; confirme que o estado Desmarcado continua usando sua textura. Undo reverte o vínculo sem apagar a cópia.',
    ],
    make: () =>
      scene([
        {
          choice: {
            type: 'toggle',
            size: [120, 60],
            toggle_default_state: true,
            checked_control: 'on',
            unchecked_control: 'off',
            controls: [
              {
                on: {
                  type: 'panel',
                  size: ['100%', '100%'],
                  controls: [
                    { art: image({ size: ['100%', '100%'], color: [0.2, 1, 0.3] }) },
                    { caption: { type: 'label', text: 'Marcado', size: ['100%', '100%'], layer: 1 } },
                  ],
                },
              },
              {
                off: {
                  type: 'panel',
                  size: ['100%', '100%'],
                  controls: [
                    { art: image({ size: ['100%', '100%'], color: [1, 0.35, 0.3] }) },
                    { caption: { type: 'label', text: 'Desmarcado', size: ['100%', '100%'], layer: 1 } },
                  ],
                },
              },
            ],
          },
        },
      ]),
  },
  {
    id: 'radio_tabs',
    name: 'Rádio e páginas exclusivas',
    english: 'Radio controls and exclusive pages',
    description:
      'Um grupo de toggles funciona como rádio e cada página depende do estado do seu botão. O preset é uma composição; nenhum tipo checkbox/radio fictício é inventado.',
    steps: [
      'Abra o preset de páginas/abas e escolha duas opções com títulos diferentes.',
      'Selecione a opção no preview para inspecionar radio_toggle_group e o estado inicial.',
      'Use Interações e dados para examinar os bindings; teste a exclusividade na simulação do projeto. A biblioteca mostra uma cena isolada.',
    ],
    make: () => {
      const entries = [
          ['Visão geral', 'Primeira página'],
          ['Detalhes', 'Segunda página'],
        ],
        controls = entries.map(([label], i) => ({
          ['lesson_option_' + i]: {
            type: 'toggle',
            size: [92, 26],
            anchor_from: 'top_left',
            anchor_to: 'top_left',
            offset: [15, 15 + i * 30],
            toggle_name: 'lesson_choice',
            radio_toggle_group: true,
            toggle_group_forced_index: i,
            toggle_group_default_selected: 0,
            checked_control: 'on',
            unchecked_control: 'off',
            controls: [
              {
                on: {
                  type: 'panel',
                  size: ['100%', '100%'],
                  controls: [
                    { background: image({ size: ['100%', '100%'], color: [0.3, 0.8, 0.4] }) },
                    { caption: { type: 'label', text: label, size: ['100%', '100%'], layer: 1 } },
                  ],
                },
              },
              {
                off: {
                  type: 'panel',
                  size: ['100%', '100%'],
                  controls: [
                    { background: image({ size: ['100%', '100%'], color: [0.4, 0.45, 0.5] }) },
                    { caption: { type: 'label', text: label, size: ['100%', '100%'], layer: 1 } },
                  ],
                },
              },
            ],
          },
        }));
      controls.push(
        ...entries.map(([label, body], i) => ({
          ['lesson_page_' + i]: {
            type: 'panel',
            size: [175, 130],
            anchor_from: 'top_left',
            anchor_to: 'top_left',
            offset: [125, 15],
            bindings: [
              {
                binding_type: 'view',
                source_control_name: 'lesson_option_' + i,
                source_property_name: '#toggle_state',
                target_property_name: '#visible',
                resolve_sibling_scope: true,
              },
            ],
            controls: [
              { heading: { type: 'label', text: label, size: ['100%', 28], offset: [0, -30] } },
              { body: { type: 'label', text: body, size: ['100%', 40], offset: [0, 15] } },
            ],
          },
        })),
      );
      return scene(controls);
    },
  },
  {
    id: 'text_input',
    name: 'Caixa de texto e dados',
    english: 'Text input and data',
    description:
      'A caixa de texto recebe conteúdo por um binding de contexto; uma saída pode observar esse valor. O dado real precisa existir no jogo ou ser configurado no cenário do aplicativo.',
    steps: [
      'Selecione a caixa de texto e use Configurar novas ações e bindings no Inspector.',
      'Configure a origem real em $text_edit_box_content_binding_name; não substitua o binding por um handler inventado.',
      'No In Game, digite e confira os controles dependentes. A cena desta explicação é ilustrativa; mude os textos no JSON da demonstração sem tocar no projeto.',
    ],
    make: () =>
      scene([
        {
          field: {
            type: 'edit_box',
            size: [230, 30],
            offset: [0, -25],
            text: 'Digite no In Game do projeto',
          },
        },
        {
          output: {
            type: 'label',
            text: 'Saída → binding do conteúdo',
            size: [260, 25],
            offset: [0, 30],
            color: [0.5, 1, 0.7],
            text_alignment: 'center',
          },
        },
      ]),
  },
  {
    id: 'uv_regions',
    name: 'Ícone e região da textura',
    english: 'Icon and texture region',
    description:
      'Três ícones usam regiões UV diferentes da mesma imagem. O editor de pixels abre a textura original completa; uv/uv_size continuam limitando a região usada pelo controle.',
    steps: [
      'Selecione um ícone e anote uv e uv_size no Inspector.',
      'Abra o lápis da miniatura, edite a região desejada e aplique uma cópia.',
      'Confirme que os recortes continuam iguais e que os outros ícones não passaram a usar a cópia por engano.',
    ],
    make: () =>
      scene(
        [0, 1, 2].map(i => ({
          ['icon_' + i]: image({
            size: [60, 60],
            offset: [(i - 1) * 85, 0],
            uv: [i * 16, 0],
            uv_size: [16, 16],
          }),
        })),
      ),
  },
  {
    id: 'responsive',
    name: 'Layout responsivo',
    english: 'Responsive layout',
    description:
      'Mude size do painel pai para comparar os filhos em porcentagem. Os offsets pertencem ao pai, não à tela.',
    steps: [
      'Altere size do painel de [240,120] para [180,100] e aplique somente na demonstração.',
      'Observe a imagem manter a margem de 8px e a largura relativa ao pai.',
    ],
    make: () =>
      scene([
        {
          container: {
            type: 'panel',
            size: [240, 120],
            controls: [
              { surface: image({ size: ['100% - 16px', '100% - 16px'] }) },
              {
                caption: {
                  type: 'label',
                  text: 'Pai / parent',
                  size: ['100%', 20],
                  anchor_from: 'top_middle',
                  anchor_to: 'top_middle',
                  offset: [0, 8],
                },
              },
            ],
          },
        },
      ]),
  },
  {
    id: 'nine_slice',
    name: 'Bordas com 9-slice',
    english: 'Nine-slice borders',
    description:
      'Compare a textura recortada com bordas fixas em dois tamanhos. A textura de laboratório é gerada no aplicativo.',
    steps: [
      'Troque size da segunda imagem e aplique.',
      'Mude nineslice_size entre 2 e 6 e compare as bordas; valide a textura real no Minecraft.',
    ],
    make: () =>
      scene([
        { small: image({ size: [90, 60], offset: [-85, 0], nineslice_size: 4 }) },
        { large: image({ size: [140, 95], offset: [55, 0], nineslice_size: 4 }) },
      ]),
  },
  {
    id: 'anchors',
    name: 'Âncoras e offsets',
    english: 'Anchors and offsets',
    description: 'Três controles usam posições relativas a cantos diferentes do mesmo pai.',
    steps: [
      'Mude o tamanho do painel pai e observe os cantos.',
      'Troque anchor_to e anchor_from juntos para comparar a origem do offset.',
    ],
    make: () =>
      scene([
        {
          parent: {
            type: 'panel',
            size: [240, 120],
            controls: [
              {
                top_left: image({
                  size: [35, 25],
                  anchor_from: 'top_left',
                  anchor_to: 'top_left',
                  offset: [8, 8],
                }),
              },
              {
                bottom_right: image({
                  size: [35, 25],
                  anchor_from: 'bottom_right',
                  anchor_to: 'bottom_right',
                  offset: [-8, -8],
                  color: [0.4, 1, 0.5],
                }),
              },
              { center: image({ size: [35, 25], color: [0.5, 0.7, 1] }) },
            ],
          },
        },
      ]),
  },
  {
    id: 'formatted_text',
    name: 'Cores e formatação de texto',
    english: 'Text colors and formatting',
    description: 'Códigos § continuam no texto original e são desenhados por trechos com cores e reset.',
    steps: [
      'Troque os códigos §e e §b e aplique.',
      'Altere a largura do label para verificar quebra de linha, alinhamento e sombra.',
    ],
    make: () =>
      scene([
        {
          caption: {
            type: 'label',
            text: '§eTime: 06:00 AM\n§bPower: 100 §rReset',
            size: [230, 60],
            text_alignment: 'center',
            shadow: true,
          },
        },
      ]),
  },
  {
    id: 'stack',
    name: 'Lista com Stack Panel',
    english: 'Stack Panel list',
    description:
      'O Stack Panel organiza os filhos pelo fluxo. Alterar cada altura muda a posição dos seguintes.',
    steps: [
      'Mude orientation de vertical para horizontal.',
      'Compare a influência de size dos filhos; offsets livres não substituem as regras de fluxo.',
    ],
    make: () =>
      scene([
        {
          list: {
            type: 'stack_panel',
            orientation: 'vertical',
            size: [180, 120],
            controls: [
              { one: image({ size: [100, 24], color: [1, 0.5, 0.4] }) },
              { two: image({ size: [140, 34], color: [0.4, 1, 0.5] }) },
              { three: image({ size: [80, 24], color: [0.5, 0.7, 1] }) },
            ],
          },
        },
      ]),
  },
  {
    id: 'grid',
    name: 'Grade com posições explícitas',
    english: 'Grid with explicit positions',
    description: 'Uma grade 2×2 mantém as posições dos quatro controles por grid_position.',
    steps: [
      'Troque grid_position de dois filhos para reorganizar sem removê-los do pai.',
      'Mude grid_dimensions e o tamanho do Grid para comparar as células.',
    ],
    make: () =>
      scene([
        {
          grid: {
            type: 'grid',
            size: [180, 100],
            grid_dimensions: [2, 2],
            controls: Array.from({ length: 4 }, (_, i) => ({
              ['cell_' + i]: image({
                size: [70, 35],
                grid_position: [i % 2, Math.floor(i / 2)],
                color: [0.3 + i * 0.2, 0.8, 0.5],
              }),
            })),
          },
        },
      ]),
  },
  {
    id: 'layers',
    name: 'Sobreposição e camadas',
    english: 'Overlapping layers',
    description:
      'Três imagens se sobrepõem com layer explícito e transparência. Use também a inspeção 3D do workspace para visualizar a pilha.',
    steps: [
      'Troque layer entre as imagens e aplique para comparar a ordem.',
      'Compare layer declarado com a camada efetiva herdada do pai no Inspector.',
    ],
    make: () =>
      scene([
        { back: image({ size: [140, 90], offset: [-30, -15], layer: 1, color: [0.4, 0.7, 1] }) },
        { middle: image({ size: [140, 90], layer: 2, color: [1, 0.6, 0.3], alpha: 0.8 }) },
        { front: image({ size: [140, 90], offset: [30, 15], layer: 3, color: [0.4, 1, 0.6], alpha: 0.8 }) },
      ]),
  },
  {
    id: 'motion',
    name: 'Animação de deslocamento',
    english: 'Offset animation',
    description:
      'Uma referência de animação move uma imagem entre dois offsets. Reprodução e tempo da biblioteca são isolados do projeto.',
    steps: [
      'Clique em Reproduzir exemplo e mova a agulha da demonstração.',
      'Troque from, to, duration ou easing e aplique; isso não modifica o projeto aberto.',
    ],
    make: () => ({
      ...scene([{ target: image({ offset: '@reference_lab.motion' }) }]),
      motion: { anim_type: 'offset', from: [-80, 0], to: [80, 0], duration: 1, easing: 'in_out_quad' },
    }),
  },
];
