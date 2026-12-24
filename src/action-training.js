import { animationReferences } from './animation-binding.js';
export function actionTrainingDocument(kind, { english = false } = {}) {
  const toggle = kind === 'action-toggle',
    source = toggle ? 'toggle_menu' : 'botao_abrir';
  const surface = color => ({
    type: 'image',
    texture: 'textures/ui/white',
    fill: true,
    keep_ratio: false,
    color,
    size: ['100%', '100%'],
  });
  const data = {
    namespace: 'studio_actions_training',
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [
        {
          [source]: {
            type: toggle ? 'toggle' : 'button',
            size: [110, 32],
            offset: [-90, -25],
            ...(toggle
              ? {
                  toggle_name: 'training_menu',
                  toggle_default_state: false,
                  checked_control: 'checked',
                  unchecked_control: 'unchecked',
                }
              : {}),
            controls: [
              ...(toggle
                ? [{ checked: surface([0.3, 0.65, 0.25]) }, { unchecked: surface([0.22, 0.28, 0.3]) }]
                : [{ background: surface([0.3, 0.55, 0.24]) }]),
              {
                caption: {
                  type: 'label',
                  text: toggle
                    ? english
                      ? 'Show panel'
                      : 'Mostrar painel'
                    : english
                      ? 'Open menu'
                      : 'Abrir menu',
                  size: ['100%', '100%'],
                  text_alignment: 'center',
                },
              },
            ],
          },
        },
        {
          painel_menu: {
            type: 'panel',
            size: [110, 80],
            offset: [65, 10],
            controls: [
              { background: surface([0.18, 0.35, 0.4]) },
              {
                caption: {
                  type: 'label',
                  text: english ? 'Training panel' : 'Painel de treino',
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
  if (kind === 'action-transitions') {
    data.main.clips_children = true;
    const open = data.main.controls[0].botao_abrir;
    open.offset = [-90, -35];
    const close = structuredClone(open);
    close.offset = [-90, 20];
    close.controls.at(-1).caption.text = english ? 'Close menu' : 'Fechar menu';
    data.main.controls.push({ botao_fechar: close });
    data.entrada = { anim_type: 'offset', duration: 0.4, easing: 'out_quad', from: [-215, 10], to: [65, 10] };
    data.saida = { anim_type: 'offset', duration: 0.4, easing: 'in_quad', from: [65, 10], to: [-215, 10] };
  }
  if (kind === 'action-advanced') {
    const source = data.main.controls[0].botao_abrir;
    source.$pressed_button_name = 'button.training_advanced';
    source.controls.at(-1).caption.text = english ? 'Animate panel' : 'Animar painel';
    source.button_mappings = [
      { from_button_id: 'button.menu_select', to_button_id: '$pressed_button_name', mapping_type: 'pressed' },
      { from_button_id: 'button.menu_ok', to_button_id: '$pressed_button_name', mapping_type: 'focused' },
    ];
    data.deslizar = { anim_type: 'offset', duration: 0.4, easing: 'out_quad', from: [65, 10], to: [90, 10] };
    data.conflito_offset = {
      anim_type: 'offset',
      duration: 0.4,
      easing: 'linear',
      from: [65, 10],
      to: [40, 10],
    };
    const state = actionTrainingDocument('action-toggle', { english }).main.controls[0].toggle_menu;
    state.offset = [-90, 35];
    state.toggle_default_state = true;
    data.main.controls.push({ toggle_menu: state });
  }
  return data;
}
export function actionTrainingTasks(
  data,
  kind,
  { events = [], checked, debugged = false, steps = new Set(), english = false } = {},
) {
  if (kind === 'action-advanced') {
    const controls = data?.main?.controls || [],
      source = controls.find(row => row.botao_abrir)?.botao_abrir,
      target = controls.find(row => row.painel_menu)?.painel_menu,
      toggle = controls.find(row => row.toggle_menu)?.toggle_menu;
    const preserved =
      source?.$pressed_button_name === 'button.training_advanced' &&
      ['pressed', 'focused'].every(mapping =>
        source.button_mappings?.some(
          row =>
            row.mapping_type === mapping &&
            row.to_button_id === '$pressed_button_name' &&
            row.from_button_id === (mapping === 'pressed' ? 'button.menu_select' : 'button.menu_ok') &&
            !row.ignored,
        ),
      );
    const definitions = animationReferences(target)
      .filter(ref => ref.startsWith('@' + data.namespace + '.'))
      .map(ref => data[ref.slice(data.namespace.length + 2)])
      .filter(a => a?.play_event === source?.$pressed_button_name);
    const channels = definitions.map(a => a.anim_type),
      multiple =
        preserved &&
        channels.filter(t => t === 'offset').length === 1 &&
        channels.filter(t => t === 'alpha').length === 1 &&
        definitions.every(
          a => ['offset', 'alpha'].includes(a.anim_type) && JSON.stringify(a.from) !== JSON.stringify(a.to),
        );
    const bound = !!target?.bindings?.some(
      b =>
        b.binding_type === 'view' &&
        b.source_control_name === 'toggle_menu' &&
        b.source_property_name === '#toggle_state' &&
        b.target_property_name === '#visible',
    );
    if (bound && checked === false) steps.add('advanced-off');
    if (bound && checked === true && steps.has('advanced-off')) steps.add('advanced-on');
    const repeated = multiple && events.filter(e => e.event === source.$pressed_button_name).length >= 2;
    if (repeated && debugged) steps.add('advanced-debug');
    const done = [
      !!(source && target && toggle) && preserved,
      !!multiple,
      bound,
      bound && steps.has('advanced-on'),
      !!repeated,
      !!multiple && bound && steps.has('advanced-debug'),
    ];
    const labels = english
      ? [
          'Preserve the button mouse and keyboard mappings',
          'Connect offset and alpha to the same panel and event',
          'Connect toggle state to panel visibility',
          'Hide and show the panel with the toggle',
          'Activate the animation button twice',
          'Inspect receivers in the interaction debugger',
        ]
      : [
          'Preservar mapeamentos de mouse e teclado do botão',
          'Ligar offset e alpha ao mesmo painel e evento',
          'Ligar o toggle à visibilidade do painel',
          'Ocultar e mostrar o painel pelo toggle',
          'Ativar o botão de animação duas vezes',
          'Conferir receptores no depurador de interações',
        ];
    return labels.map((label, index) => ({ label, done: !!done[index] }));
  }
  if (kind === 'action-keyframes') {
    const controls = data?.main?.controls || [],
      source = controls.find(row => row.botao_abrir)?.botao_abrir,
      target = controls.find(row => row.painel_menu)?.painel_menu;
    const chains = animationReferences(target).map(reference => {
      const chain = [],
        seen = new Set();
      let next = reference;
      while (
        typeof next === 'string' &&
        next.startsWith('@' + data.namespace + '.') &&
        !seen.has(next) &&
        chain.length < 512
      ) {
        seen.add(next);
        const definition = data[next.slice(data.namespace.length + 2)];
        if (!definition || definition.anim_type !== 'offset') break;
        chain.push(definition);
        next = definition.next;
      }
      return chain;
    });
    const moving = chains.filter(chain =>
      chain.some(segment => JSON.stringify(segment.from) !== JSON.stringify(segment.to)),
    );
    const keyframes = moving.some(chain => chain.length >= 2 && chain.every(segment => segment.duration > 0));
    const curved = moving.some(chain => chain.some(segment => segment.easing && segment.easing !== 'linear'));
    const event = source?.$pressed_button_name,
      mapped = source?.button_mappings?.some(
        mapping =>
          mapping.from_button_id === 'button.menu_select' &&
          ['$pressed_button_name', event].includes(mapping.to_button_id),
      );
    const connected = !!event && mapped && moving.some(chain => chain[0].play_event === event);
    const done = [
      !!source && !!target,
      moving.length > 0,
      keyframes,
      curved,
      !!connected,
      !!connected && events.filter(row => row.event === event).length >= 2,
    ];
    const labels = english
      ? [
          'Prepare the temporary button and panel',
          'Animate panel offset while preserving Design',
          'Create an intermediate keyframe with Auto-key',
          'Choose a non-linear curve',
          'Connect the animation to botao_abrir',
          'Activate the button twice in simulation',
        ]
      : [
          'Preparar botão e painel temporários',
          'Animar offset do painel preservando o Design',
          'Criar um keyframe intermediário com Auto-key',
          'Escolher uma curva não linear',
          'Conectar a animação a botao_abrir',
          'Ativar o botão duas vezes na simulação',
        ];
    return labels.map((label, index) => ({ label, done: !!done[index] }));
  }
  if (kind === 'action-transitions') {
    const controls = data?.main?.controls || [],
      open = controls.find(row => row.botao_abrir)?.botao_abrir,
      close = controls.find(row => row.botao_fechar)?.botao_fechar,
      target = controls.find(row => row.painel_menu)?.painel_menu;
    const definitions = animationReferences(target)
      .filter(ref => ref.startsWith('@' + data.namespace + '.'))
      .map(ref => data[ref.slice(data.namespace.length + 2)]);
    const linked = source =>
      source?.$pressed_button_name &&
      definitions.find(
        a =>
          a?.play_event === source.$pressed_button_name &&
          a.anim_type === 'offset' &&
          JSON.stringify(a.from) !== JSON.stringify(a.to),
      );
    const entrance = linked(open),
      exit = linked(close),
      distinct = open?.$pressed_button_name !== close?.$pressed_button_name;
    const opposite =
      entrance &&
      exit &&
      distinct &&
      JSON.stringify(entrance.from) === JSON.stringify(exit.to) &&
      JSON.stringify(entrance.to) === JSON.stringify(exit.from);
    const sequence = events
        .filter(e => e.event === open?.$pressed_button_name || e.event === close?.$pressed_button_name)
        .map(e => e.event),
      expected = [
        open?.$pressed_button_name,
        close?.$pressed_button_name,
        open?.$pressed_button_name,
        close?.$pressed_button_name,
      ];
    let at = 0;
    for (const event of sequence) if (event === expected[at]) at++;
    // Current document structure must remain correct; opening a dialog or replaying
    // an unrelated event is not proof of connecting both transitions.
    const done = [!!(open && close && target), !!entrance, !!opposite, !!opposite && at >= 4];
    const labels = english
      ? [
          'Prepare two buttons and the temporary panel',
          'Connect botao_abrir to entrada on painel_menu',
          'Connect botao_fechar to the opposite saida animation',
          'Simulate Open → Close → Open → Close',
        ]
      : [
          'Preparar dois botões e o painel temporário',
          'Ligar botao_abrir à entrada em painel_menu',
          'Ligar botao_fechar à saída oposta no mesmo painel',
          'Simular Abrir → Fechar → Abrir → Fechar',
        ];
    return labels.map((label, index) => ({ label, done: done[index] }));
  }
  const toggle = kind === 'action-toggle',
    source = data?.main?.controls?.[0]?.[toggle ? 'toggle_menu' : 'botao_abrir'],
    target = data?.main?.controls?.[1]?.painel_menu;
  if (source && target) steps.add(0);
  if (toggle) {
    if (
      target?.bindings?.some(
        b =>
          b.binding_type === 'view' &&
          b.source_control_name === 'toggle_menu' &&
          b.source_property_name === '#toggle_state' &&
          b.target_property_name === '#visible',
      )
    )
      steps.add(1);
    if (steps.has(1) && checked === true) steps.add(2);
    if (steps.has(2) && checked === false) steps.add(3);
  } else {
    const event = source?.$pressed_button_name,
      definitions = animationReferences(target)
        .filter(ref => ref.startsWith('@' + data.namespace + '.'))
        .map(ref => data[ref.slice(data.namespace.length + 2)]);
    if (
      event &&
      definitions.some(d => d?.play_event === event && JSON.stringify(d.from) !== JSON.stringify(d.to))
    )
      steps.add(1);
    if (steps.has(1) && events.filter(e => e.event === event).length >= 1) steps.add(2);
    if (steps.has(1) && events.filter(e => e.event === event).length >= 2) steps.add(3);
  }
  const labels = toggle
    ? english
      ? [
          'Open the temporary toggle and panel',
          'Connect toggle state to panel visibility',
          'Activate the toggle',
          'Deactivate the toggle again',
        ]
      : [
          'Abrir toggle e painel no documento de treino',
          'Ligar estado do toggle à visibilidade do painel',
          'Ativar o toggle',
          'Desativar o toggle novamente',
        ]
    : english
      ? [
          'Open the temporary button and panel',
          'Apply an animation action to painel_menu',
          'Activate the button in simulation',
          'Activate it again to test replay',
        ]
      : [
          'Abrir botão e painel no documento de treino',
          'Aplicar ação de animação em painel_menu',
          'Ativar o botão na simulação',
          'Ativar outra vez para testar repetição',
        ];
  return labels.map((label, index) => ({ label, done: steps.has(index) }));
}
