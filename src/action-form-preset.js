import { actionFormProject } from './action-form-project.js';
import { conditionExpression } from './actions.js';
import { commandIcon } from './workspace-chrome.js';
export function actionFormPreset({
  title = 'MEU_MENU',
  heading = 'Central de operações',
  subtitle = 'Escolha uma ação para continuar.',
  accent = [0.32, 0.72, 0.42],
} = {}) {
  if (typeof title !== 'string' || !title.trim() || title.length > 200)
    throw Error('Use um título de 1 a 200 caracteres.');
  if (
    !Array.isArray(accent) ||
    accent.length !== 3 ||
    accent.some(n => !Number.isFinite(n) || n < 0 || n > 1)
  )
    throw Error('Cor inválida.');
  const match = conditionExpression({
      kind: 'compare',
      operator: '=',
      left: { kind: 'symbol', name: '#studio_form_title' },
      right: { kind: 'literal', value: title },
    }),
    route = condition => [
      { binding_type: 'global', binding_name: '#title_text', binding_name_override: '#studio_form_title' },
      { binding_type: 'view', source_property_name: condition, target_property_name: '#visible' },
    ],
    top = { anchor_from: 'top_left', anchor_to: 'top_left' },
    text = (value, size, offset, color = [1, 1, 1]) => ({
      type: 'label',
      text: value,
      size,
      offset,
      color,
      ...top,
      text_alignment: 'left',
    }),
    solid = (color, size, offset = [0, 0]) => ({
      type: 'image',
      texture: 'textures/ui/white',
      fill: true,
      keep_ratio: false,
      color,
      size,
      offset,
      ...top,
    });
  return {
    namespace: 'server_form',
    main_screen_content: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [
        {
          server_form_factory: {
            type: 'factory',
            control_ids: {
              long_form: '@server_form.studio_action_router',
              custom_form: '@server_form.custom_form',
            },
          },
        },
      ],
    },
    studio_action_router: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [
        { 'normal@server_form.long_form': { bindings: route('(not ' + match + ')') } },
        { 'custom@server_form.studio_action_layout': { bindings: route(match) } },
      ],
    },
    studio_action_layout: {
      type: 'panel',
      size: [360, 230],
      controls: [
        { shadow: solid([0.02, 0.03, 0.04], ['100% + 4px', '100% + 4px'], [-2, -2]) },
        { background: solid([0.09, 0.12, 0.15], ['100%', '100%']) },
        { rail: solid([0.12, 0.18, 0.2], [90, '100%']) },
        { accent: solid(accent, [4, '100%']) },
        { category: text('ACTION\nFORM', [70, 30], [14, 18], accent) },
        { heading: text(heading, [72, 100], [14, 60]) },
        { hint: text(subtitle, [72, 50], [14, 166], [0.66, 0.74, 0.78]) },
        {
          title: {
            ...text('#title_text', ['100% - 125px', 28], [106, 16]),
            bindings: [{ binding_name: '#title_text', binding_name_override: '#text' }],
          },
        },
        { divider: solid(accent, ['100% - 122px', 2], [106, 47]) },
        {
          'close@common_buttons.light_text_button': {
            size: [20, 20],
            anchor_from: 'top_right',
            anchor_to: 'top_right',
            offset: [-8, 8],
            $button_text: '×',
            $pressed_button_name: 'button.menu_exit',
          },
        },
        {
          'scroll@common.scrolling_panel': {
            ...top,
            offset: [104, 58],
            size: ['100% - 114px', '100% - 68px'],
            $show_background: false,
            $scrolling_content: 'server_form.studio_action_rows',
            $scroll_size: [5, '100%'],
            $scrolling_pane_size: ['100% - 6px', '100%'],
            $scrolling_pane_offset: [0, 0],
            $scroll_bar_right_padding_size: [0, 0],
          },
        },
      ],
    },
    studio_action_rows: {
      type: 'stack_panel',
      orientation: 'vertical',
      size: ['100%', '100%c'],
      ...top,
      controls: [
        {
          body: {
            ...text('#form_text', ['100%', 'default'], [0, 0], [0.82, 0.88, 0.9]),
            bindings: [{ binding_name: '#form_text', binding_name_override: '#text' }],
          },
        },
        { gap: { type: 'panel', size: ['100%', 10] } },
        {
          'buttons@server_form.long_form_dynamic_buttons_panel': { size: ['100%', '100%c'], offset: [0, 0] },
        },
      ],
    },
  };
}
export function actionFormPresetDialog(host) {
  const d = document.createElement('dialog');
  d.className = 'studio-tool action-form-preset';
  d.ariaLabel = 'Action Form por título';
  const el = (tag, text) => {
      const n = document.createElement(tag);
      if (text) n.textContent = text;
      return n;
    },
    rows = el('div'),
    status = el('p');
  status.setAttribute('role', 'status');
  const icon = (name, label, run) => {
    const b = el('button');
    b.type = 'button';
    b.title = b.ariaLabel = label;
    b.append(commandIcon(name));
    b.onclick = run;
    return b;
  };
  d.append(
    el('h2', 'Action Form por título'),
    el(
      'p',
      'Cada formulário fica em seu próprio arquivo. O roteador mantém o formulário padrão e os Modal Forms.',
    ),
    rows,
  );
  const addRow = () => {
    const group = el('fieldset'),
      legend = el('legend', 'Formulário'),
      title = el('input'),
      file = el('input'),
      style = el('select');
    title.ariaLabel = 'Título exato recebido do BP';
    title.placeholder = 'Título exato recebido do BP';
    title.value = rows.children.length ? '' : 'MEU_MENU';
    file.ariaLabel = 'Nome do arquivo / namespace';
    file.placeholder = 'nome_do_formulario';
    file.value = rows.children.length ? '' : 'studio_menu';
    style.ariaLabel = 'Modelo do formulário';
    style.add(new Option('Lista · UI Tester', 'list'));
    style.add(new Option('Grade 3 × 3 · UI Tester', 'grid'));
    let manual = false;
    file.oninput = () => (manual = true);
    title.oninput = () => {
      if (!manual)
        file.value = title.value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9_]+/g, '_')
          .replace(/^[^a-z]+/, '')
          .slice(0, 64);
    };
    const titleLabel = el('label', 'Título recebido do BP'),
      fileLabel = el('label', 'Arquivo do layout');
    titleLabel.append(title);
    fileLabel.append(file);
    group.append(
      legend,
      titleLabel,
      fileLabel,
      style,
      icon('trash', 'Remover formulário', () => {
        if (rows.children.length > 1) group.remove();
      }),
    );
    group.read = () => ({ title: title.value, namespace: file.value, template: style.value });
    rows.append(group);
    title.focus();
  };
  addRow();
  d.append(
    icon('new', 'Adicionar formulário', addRow),
    el(
      'p',
      'Serão criadas abas não salvas: server_form.json, os layouts e _ui_defs.json. Nada será sobrescrito no pack aberto. Exporte o conjunto para uma nova pasta de RP; integrar a outro roteador exige revisão.',
    ),
    status,
    icon('apply', 'Criar conjunto de formulários', () => {
      try {
        const project = actionFormProject([...rows.children].map(row => row.read()));
        if (!host.createProject) throw Error('Criação de conjuntos indisponível neste contexto.');
        host.createProject(project);
        d.close();
        d.remove();
      } catch (e) {
        status.textContent = e.message;
      }
    }),
    icon('close', 'Cancelar', () => {
      d.close();
      d.remove();
    }),
  );
  const previous = el('details'),
    summary = el('summary', 'Modelo anterior · faixa lateral'),
    fields = {};
  previous.append(summary);
  for (const [id, label, value] of [
    ['title', 'Título exato recebido do BP', 'MEU_MENU'],
    ['heading', 'Título da faixa lateral', 'Central de operações'],
    ['subtitle', 'Descrição da faixa lateral', 'Escolha uma ação para continuar.'],
  ]) {
    const l = el('label', label),
      i = el('input');
    i.ariaLabel = label;
    i.value = value;
    fields[id] = i;
    l.append(i);
    previous.append(l);
  }
  const accent = el('select');
  accent.ariaLabel = 'Estilo da interface';
  for (const [value, label] of [
    ['green', 'Esmeralda'],
    ['blue', 'Oceano'],
    ['amber', 'Âmbar'],
  ])
    accent.add(new Option(label, value));
  previous.append(
    accent,
    icon('apply', 'Criar modelo de faixa lateral', () => {
      try {
        host.create(
          actionFormPreset({
            title: fields.title.value,
            heading: fields.heading.value,
            subtitle: fields.subtitle.value,
            accent: { green: [0.32, 0.72, 0.42], blue: [0.24, 0.64, 0.88], amber: [0.96, 0.65, 0.2] }[
              accent.value
            ],
          }),
          fields.title.value,
        );
        d.close();
        d.remove();
      } catch (e) {
        status.textContent = e.message;
      }
    }),
  );
  if (host.create) d.append(previous);
  document.body.append(d);
  d.showModal();
  return d;
}
