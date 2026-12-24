import { commandIcon } from './workspace-chrome.js';
import { buttonAnimationConnection } from './button-animation-connection.js';
import { planConnection } from './connection-plan.js';
import { actionRows, actionMapping } from './actions.js';
export function actionAssistant(host, source) {
  const owner = host.document(),
    revision = owner.revision,
    dialog = document.createElement('dialog');
  dialog.className = 'studio-tool action-assistant';
  dialog.ariaLabel = 'Adicionar ação';
  const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    },
    field = (label, input) => {
      const wrap = el('label', label);
      input.ariaLabel = label;
      wrap.append(input);
      return wrap;
    },
    icon = (label, name, run) => {
      const button = el('button');
      button.type = 'button';
      button.title = button.ariaLabel = label;
      button.append(commandIcon(name));
      button.onclick = run;
      return button;
    };
  const kind = el('select'),
    target = el('select'),
    animation = el('select'),
    trigger = el('select'),
    search = el('input'),
    duration = el('input'),
    description = el('p'),
    classification = el('p'),
    status = el('p'),
    state = el('select'),
    combine = el('input'),
    type = source.value.type;
  let picking = false;
  status.setAttribute('role', 'status');
  classification.className = 'action-classification';
  search.type = 'search';
  duration.type = 'number';
  duration.min = '.01';
  duration.max = '60';
  duration.step = '.05';
  duration.value = '.4';
  const choices = {
      animation: 'Tocar animação',
      toggle_visible: 'Mostrar ou ocultar outro elemento',
      toggle_enabled: 'Habilitar ou desabilitar outro elemento',
      text: 'Enviar texto para um label',
      close: 'Fechar esta UI',
    },
    allowed =
      type === 'toggle'
        ? ['toggle_visible', 'toggle_enabled', 'animation']
        : type === 'button'
          ? ['animation', 'close']
          : ['label', 'edit_box', 'text_edit'].includes(type)
            ? ['text']
            : [];
  for (const id of allowed) kind.add(new Option(choices[id], id));
  for (const [id, label] of [
    ['__new_offset', 'Nova animação · Mover painel'],
    ['__new_alpha_in', 'Nova animação · Fade-in'],
    ['__new_alpha_out', 'Nova animação · Fade-out'],
  ])
    animation.add(new Option(label, id));
  for (const [ref, d] of host.registry.references) if (d.value.anim_type) animation.add(new Option(ref, ref));
  state.add(new Option('Marcado', 'checked'));
  state.add(new Option('Desmarcado', 'unchecked'));
  combine.type = 'checkbox';
  combine.checked = true;
  trigger.add(new Option('Ao ativar · validação nativa pendente', 'on'));
  trigger.add(new Option('Ao desativar · validação nativa pendente', 'off'));
  const targetField = field('Elemento que será afetado', target),
    searchField = field('Buscar destino', search),
    animationField = field('Animação que será executada', animation),
    triggerField = field('Quando executar', trigger),
    durationField = field('Duração da nova animação (s)', duration);
  const stateField = field('Mostrar quando', state),
    combineField = field('Combinar com a regra existente (E)', combine);
  const apply = icon('Aplicar ação', 'apply', () => {
    try {
      if (host.document() !== owner || owner.revision !== revision)
        throw Error('O documento mudou. Reabra para revisar a ação.');
      const p = plan();
      if (p.connection) host.connect(source, p.target, animation.value, {}, p.options);
      else host.apply(p.target, p.properties);
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
    }
  });
  function plan() {
    const items = host.scene().items,
      s = items.find(n => n.key === source.key),
      t = items.find(n => n.key === target.value);
    if (!s) throw Error('O controle mudou. Reabra a ferramenta.');
    if (kind.value === 'animation') {
      if (!t) throw Error('Escolha o elemento afetado.');
      let newAnimation;
      if (animation.value.startsWith('__new_')) {
        const seconds = Number(duration.value);
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 60)
          throw Error('Use uma duração maior que zero e de até 60 segundos.');
        const base = Array.isArray(t.value.offset) ? structuredClone(t.value.offset) : [0, 0];
        newAnimation =
          animation.value === '__new_offset'
            ? {
                anim_type: 'offset',
                duration: seconds,
                easing: 'out_quad',
                from: structuredClone(base),
                to: base,
              }
            : {
                anim_type: 'alpha',
                duration: seconds,
                easing: 'linear',
                from: animation.value === '__new_alpha_in' ? 0 : 1,
                to: animation.value === '__new_alpha_in' ? 1 : 0,
              };
      }
      const options = { trigger: trigger.value, ...(newAnimation ? { newAnimation } : {}) },
        connection = buttonAnimationConnection(owner, s, t, animation.value, host.registry, options);
      return {
        target: t,
        connection,
        options,
        description:
          (s.runtimeName || s.name) +
          ' → ' +
          connection.event +
          ' → ' +
          (t.runtimeName || t.name) +
          (connection.propagateAlphaKept
            ? ' · propagate_alpha mantido como estava: os filhos podem não acompanhar o fade'
            : ''),
        classification:
          type === 'toggle'
            ? 'Dependente de contexto · Samples Mojang definem toggle_on_button/toggle_off_button; o mapeamento direcional de gamepad é condicionado. Clique/touch e play_event ainda precisam validação no Minecraft. Alternativa estável no aplicativo: controlar visibilidade pelo estado do toggle.'
            : 'Estrutura JSON UI documentada · botão e play_event usam o mesmo evento; anims liga a animação ao destino. Execução no Minecraft ainda não validada nesta versão.',
      };
    }
    if (kind.value === 'close') {
      const rows = actionRows(s.value.button_mappings, 'button_mappings');
      if (rows.some(r => r.from_button_id === 'button.menu_select' && r.to_button_id !== 'button.menu_exit'))
        throw Error(
          'Este botão já emite outro evento de seleção. Revise-o nas ações avançadas antes de trocar sua função.',
        );
      if (!rows.some(r => r.from_button_id === 'button.menu_select' && r.to_button_id === 'button.menu_exit'))
        rows.push(actionMapping('button.menu_select', 'button.menu_exit'));
      return {
        target: s,
        properties: { button_mappings: rows, $pressed_button_name: 'button.menu_exit' },
        description: 'Ao pressionar → fechar a tela atual.',
        classification: 'Dependente de contexto · a tela precisa tratar button.menu_exit.',
      };
    }
    const result = planConnection({
      source: s,
      target: t,
      kind: kind.value,
      items,
      registry: host.registry,
      invert: state.value === 'unchecked',
      combineExisting: combine.checked,
    });
    if (!result.canApply) throw Error(result.message);
    return {
      target: t,
      properties: result.properties,
      description: result.message,
      classification:
        'Binding de view documentado · depende de origem e destino disponíveis no contexto do jogo.',
    };
  }
  const timeline = host.editConnectedAnimation
    ? icon('Aplicar ação e editar na timeline', 'keyframe', () => {
        try {
          if (host.document() !== owner || owner.revision !== revision)
            throw Error('O documento mudou. Reabra para revisar a ação.');
          const p = plan();
          if (!p.connection) throw Error('Escolha Tocar animação.');
          const result = host.connect(source, p.target, animation.value, {}, p.options);
          dialog.close();
          host.editConnectedAnimation(p.target, result.reference);
        } catch (error) {
          status.textContent = error.message;
        }
      })
    : null;
  const refresh = () => {
    stateField.hidden = combineField.hidden = !['toggle_visible', 'toggle_enabled'].includes(kind.value);
    if (timeline) timeline.hidden = kind.value !== 'animation';
    targetField.hidden = searchField.hidden = kind.value === 'close';
    animationField.hidden = kind.value !== 'animation';
    triggerField.hidden = kind.value !== 'animation' || type !== 'toggle';
    durationField.hidden = kind.value !== 'animation' || !animation.value.startsWith('__new_');
    try {
      const p = plan();
      description.textContent = p.description;
      classification.textContent = p.classification;
      status.textContent = '';
      apply.disabled = false;
    } catch (error) {
      description.textContent = '';
      classification.textContent = '';
      status.textContent = error.message;
      apply.disabled = true;
    }
  };
  const filter = () => {
    const old = target.value,
      query = search.value.toLocaleLowerCase();
    target.replaceChildren();
    for (const node of host.scene().items)
      if (
        node.key !== source.key &&
        ((node.runtimeName || node.name) + ' ' + node.value.type).toLocaleLowerCase().includes(query)
      )
        target.add(new Option((node.runtimeName || node.name) + ' · ' + node.value.type, node.key));
    if ([...target.options].some(o => o.value === old)) target.value = old;
    else {
      const panel = host
        .scene()
        .items.find(
          n =>
            n.key !== source.key &&
            n.value.type === 'panel' &&
            [...target.options].some(o => o.value === n.key),
        );
      if (panel) target.value = panel.key;
    }
    refresh();
  };
  kind.onchange =
    target.onchange =
    animation.onchange =
    trigger.onchange =
    duration.oninput =
    state.onchange =
    combine.onchange =
      refresh;
  search.oninput = filter;
  const help = icon('Como configurar esta ação?', 'book', () => {
      dialog.close();
      host.learn?.(type === 'toggle' ? 'action-toggle' : 'action-animation');
    }),
    advanced = icon('Ações avançadas', 'settings', () => {
      dialog.close();
      host.advanced(source);
    }),
    cancel = icon('Cancelar', 'close', () => dialog.close());
  dialog.append(
    el('h2', 'Adicionar ação · ' + (source.runtimeName || source.name)),
    el(
      'p',
      'Escolha o comportamento, o destino e teste pela ação Ativar controle na simulação do Inspector. Salvar e exportar preservam a conexão real no JSON.',
    ),
    field('O que este controle deve fazer?', kind),
    triggerField,
    searchField,
    targetField,
    animationField,
    durationField,
    classification,
    description,
    status,
    apply,
    help,
    advanced,
    cancel,
  );
  dialog.insertBefore(stateField, classification);
  dialog.insertBefore(combineField, classification);
  if (host.pickControl) {
    const pick = icon('Escolher destino no preview', 'select', async () => {
      picking = true;
      dialog.close();
      try {
        const node = await host.pickControl({
          message: 'Clique no destino · Shift: painel pai · Esc cancela',
        });
        if (node) {
          search.value = '';
          filter();
          target.value = node.key;
          refresh();
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        picking = false;
        if (dialog.isConnected) dialog.showModal();
      }
    });
    targetField.append(pick);
  }
  if (timeline) dialog.insertBefore(timeline, help);
  // O evento close chega depois de dialog.close(). Se a escolha já terminou, o diálogo voltou a abrir.
  dialog.addEventListener('close', () => {
    if (!picking && !dialog.open) dialog.remove();
  });
  document.body.append(dialog);
  filter();
  dialog.showModal();
  return dialog;
}
