import { nativeHoverProperties, nativeHoverConfiguration } from './native-hover.js';
import { qualifyControls } from './dependency-tools.js';
export function hoverPanelProperties(node, options = {}) {
  if (!['button', 'slider_box'].includes(node.value.type))
    throw Error(
      'Esta composição requer um botão ou slider_box com estado hover nativo. Outros tipos precisam de um contêiner interativo compatível.',
    );
  if (!Array.isArray(node.value.controls))
    throw Error('controls dinâmicos: edite o template de origem antes de adicionar o painel.');
  const width = Number(options.width ?? 160),
    height = Number(options.height ?? 48),
    padding = Number(options.padding ?? 4);
  if (!(width > 0 && height > 0 && padding >= 0 && padding * 2 < Math.min(width, height)))
    throw Error('Dimensões/padding inválidos.');
  const color =
    typeof options.color === 'string' ? JSON.parse(options.color) : options.color || [0.08, 0.04, 0.12];
  if (
    !Array.isArray(color) ||
    ![3, 4].includes(color.length) ||
    !color.every(v => Number.isFinite(v) && v >= 0 && v <= 1)
  )
    throw Error('Cor deve ser RGB/RGBA de 0 a 1.');
  const font = options.font || 'normal';
  if (!['small', 'normal', 'large', 'extra_large'].includes(font)) throw Error('Fonte inválida.');
  const controls = qualifyControls(
      node.value.controls,
      node.origins?.controls?.data?.namespace || node.context.namespace,
    ),
    names = new Set(controls.flatMap(row => Object.keys(row).map(k => k.split('@')[0])));
  let hover = node.value.hover_control,
    index = controls.findIndex(row => Object.keys(row).some(k => k.split('@')[0] === hover));
  if (index < 0) {
    hover = 'studio_hover';
    while (names.has(hover)) hover += '_';
    const fallback = controls.find(row =>
      Object.keys(row).some(key => key.split('@')[0] === node.value.default_control),
    );
    const source = fallback && Object.entries(fallback)[0];
    const fallbackKey = 'appearance' + (source?.[0].includes('@') ? '@' + source[0].split('@')[1] : '');
    controls.push({
      [hover]: {
        type: 'panel',
        size: ['100%', '100%'],
        controls: source ? [{ [fallbackKey]: structuredClone(source[1]) }] : [],
      },
    });
    index = controls.length - 1;
  }
  const entry = controls[index],
    key = Object.keys(entry)[0],
    raw = entry[key],
    appearanceKey = 'appearance' + (key.includes('@') ? '@' + key.split('@')[1] : '');
  const tooltip = {
    type: 'panel',
    size: [width, height],
    anchor_from: 'top_middle',
    anchor_to: 'bottom_middle',
    offset: [0, -Number(options.distance ?? 4)],
    layer: 100,
    controls: [
      {
        background: {
          type: 'image',
          texture: options.texture || 'textures/ui/white',
          color,
          size: ['100%', '100%'],
        },
      },
      {
        description: {
          type: 'label',
          text: String(options.text ?? ''),
          localize: !!options.localize,
          size: [width - padding * 2, height - padding * 2],
          text_alignment: 'left',
          font_size: font,
          shadow: true,
          color: [1, 1, 1],
        },
      },
    ],
  };
  const distance = Number(options.distance ?? 4);
  if (!Number.isFinite(distance) || distance < 0) throw Error('Distância deve ser positiva.');
  let direction = options.direction || 'auto';
  if (!['auto', 'top', 'bottom', 'left', 'right'].includes(direction)) throw Error('Direção inválida.');
  if (direction === 'auto')
    direction = Number.isFinite(node.y) && node.y - height - distance < 0 ? 'bottom' : 'top';
  const positions = {
    top: ['top_middle', 'bottom_middle', [0, -distance]],
    bottom: ['bottom_middle', 'top_middle', [0, distance]],
    left: ['left_middle', 'right_middle', [-distance, 0]],
    right: ['right_middle', 'left_middle', [distance, 0]],
  };
  [tooltip.anchor_from, tooltip.anchor_to, tooltip.offset] = positions[direction];
  const title = String(options.title || ''),
    icon = String(options.icon || ''),
    header = title ? 12 : 0,
    iconWidth = icon ? 20 : 0;
  const description = tooltip.controls[1].description;
  description.size = [
    Math.max(1, width - padding * 2 - iconWidth),
    Math.max(1, height - padding * 2 - header),
  ];
  description.offset = [iconWidth / 2, header / 2];
  if (title)
    tooltip.controls.push({
      title: {
        type: 'label',
        text: title,
        localize: !!options.localize,
        font_size: font,
        color: [1, 1, 1],
        shadow: true,
        size: [width - padding * 2, 12],
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        offset: [padding, padding],
        text_alignment: 'left',
      },
    });
  if (icon)
    tooltip.controls.push({
      icon: {
        type: 'image',
        texture: icon,
        size: [16, 16],
        keep_ratio: true,
        anchor_from: 'left_middle',
        anchor_to: 'left_middle',
        offset: [padding, 0],
      },
    });
  const previous =
    raw.type === 'panel' &&
    Array.isArray(raw.controls) &&
    raw.controls.some(row => Object.hasOwn(row, 'studio_hover_panel'));
  if (previous) {
    controls[index] = {
      [key]: {
        ...raw,
        controls: raw.controls.map(row =>
          Object.hasOwn(row, 'studio_hover_panel') ? { studio_hover_panel: tooltip } : row,
        ),
      },
    };
    return { hover_control: hover, controls };
  }
  controls[index] = {
    [hover]: {
      type: 'panel',
      size: ['100%', '100%'],
      controls: [{ [appearanceKey]: raw }, { studio_hover_panel: tooltip }],
    },
  };
  return { hover_control: hover, controls };
}
export function hoverPanelDialog(node, apply, error) {
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool';
  dialog.setAttribute('aria-label', 'Tooltip / Painel de hover');
  const title = document.createElement('h2');
  title.textContent = 'Tooltip / Painel de hover';
  dialog.append(title);
  const mode = document.createElement('select');
  mode.setAttribute('aria-label', 'Tipo de tooltip');
  for (const [value, text] of [
    ['custom', 'Painel customizado (imagem, título e descrição)'],
    ['native', 'Nativo — common.hover_text (#hover_text)'],
  ])
    mode.append(new Option(text, value));
  mode.value = ['button', 'slider_box'].includes(node.value.type) ? 'custom' : 'native';
  const source = document.createElement('select');
  source.setAttribute('aria-label', 'Origem do texto de hover');
  source.append(
    new Option('Texto literal', 'literal'),
    new Option('Binding ou expressão JSON UI', 'expression'),
  );
  dialog.append(mode, source);
  const existing = nativeHoverConfiguration(node);
  if (existing) {
    mode.value = 'native';
    source.value = existing.source;
  }
  const fields = {};
  for (const [key, label, value] of [
    ['text', 'Texto ou chave LANG', 'Descrição'],
    ['title', 'Título opcional', ''],
    ['icon', 'Textura de ícone opcional', ''],
    ['color', 'Cor RGB ou RGBA', '[0.08,0.04,0.12]'],
    ['font', 'Fonte: small, normal, large, extra_large', 'normal'],
    ['direction', 'Direção: auto, top, bottom, left, right', 'auto'],
    ['texture', 'Textura de fundo', 'textures/ui/white'],
    ['width', 'Largura', 160],
    ['height', 'Altura', 48],
    ['padding', 'Padding', 4],
    ['distance', 'Distância do controle', 4],
  ]) {
    const wrap = document.createElement('label'),
      input = document.createElement('input');
    const initial = existing && Object.hasOwn(existing, key) ? existing[key] : value;
    input.type = typeof initial === 'number' ? 'number' : 'text';
    input.value = initial;
    input.setAttribute('aria-label', label);
    wrap.append(label, input);
    dialog.append(wrap);
    fields[key] = input;
  }
  const localized = document.createElement('input');
  localized.type = 'checkbox';
  const label = document.createElement('label');
  label.append(localized, ' Usar chave LANG');
  dialog.append(label);
  const note = document.createElement('p');
  note.textContent =
    'Composição no estado hover nativo. Direção automática evita o topo da tela quando possível; recortes dos ancestrais continuam valendo. Toque não oferece hover persistente. Não implementa atraso nem fecha a Screen.';
  dialog.append(note);
  const refresh = () => {
    const native = mode.value === 'native';
    source.hidden = !native;
    for (const [key, input] of Object.entries(fields))
      input.closest('label').hidden = native && !['text', 'width'].includes(key);
    label.hidden = native;
    note.textContent = native
      ? 'Usa common.hover_text com binding view para #hover_text. Largura é o limite de quebra (0 = automático). Prévia aproximada do renderer nativo; LANG usa o painel customizado.'
      : 'Composição no estado hover nativo. Direção automática evita o topo quando possível; recortes dos ancestrais continuam valendo. Toque não oferece hover persistente.';
  };
  mode.onchange = refresh;
  refresh();
  const status = document.createElement('p');
  dialog.append(status);
  for (const [caption, run] of [
    [
      'Aplicar painel',
      () => {
        try {
          apply(
            (mode.value === 'native' ? nativeHoverProperties : hoverPanelProperties)(node, {
              ...Object.fromEntries(
                Object.entries(fields).map(([k, v]) => [k, v.type === 'number' ? Number(v.value) : v.value]),
              ),
              localize: mode.value === 'custom' && localized.checked,
              source: source.value,
            }),
          );
          dialog.close();
          dialog.remove();
        } catch (e) {
          status.textContent = e.message;
        }
      },
    ],
    [
      'Cancelar',
      () => {
        dialog.close();
        dialog.remove();
      },
    ],
  ]) {
    const button = document.createElement('button');
    button.textContent = caption;
    button.onclick = run;
    dialog.append(button);
  }
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
