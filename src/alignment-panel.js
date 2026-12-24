import './alignment-panel.css';
const paths = {
  left: 'M4 3v18M8 6h12v4H8zM8 14h8v4H8z',
  hcenter: 'M12 2v20M4 6h16v4H4zM7 14h10v4H7z',
  right: 'M20 3v18M4 6h12v4H4zM8 14h8v4H8z',
  top: 'M3 4h18M6 8h4v12H6zM14 8h4v8h-4z',
  vcenter: 'M2 12h20M6 4h4v16H6zM14 7h4v10h-4z',
  bottom: 'M3 20h18M6 4h4v12H6zM14 8h4v8h-4z',
  horizontal: 'M3 3v18M21 3v18M7 7h3v10H7zM14 7h3v10h-3z',
  vertical: 'M3 3h18M3 21h18M7 7h10v3H7zM7 14h10v3H7z',
  'spacing-x': 'M4 5v14M20 5v14M7 12h10M9 9l-3 3 3 3M15 9l3 3-3 3',
  'spacing-y': 'M5 4h14M5 20h14M12 7v10M9 9l3-3 3 3M9 15l3 3 3-3',
  tidy: 'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h6v6h-6z',
  close: 'M5 5l14 14M19 5 5 19',
  guides: 'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',
};
const groups = [
  [
    ['left', 'Alinhar à esquerda'],
    ['hcenter', 'Centralizar horizontalmente'],
    ['right', 'Alinhar à direita'],
    ['top', 'Alinhar no topo'],
    ['vcenter', 'Centralizar verticalmente'],
    ['bottom', 'Alinhar na base'],
  ],
  [
    ['horizontal', 'Distribuir horizontalmente'],
    ['vertical', 'Distribuir verticalmente'],
  ],
  [
    ['spacing-x', 'Aplicar espaçamento horizontal'],
    ['spacing-y', 'Aplicar espaçamento vertical'],
    ['tidy', 'Organizar em grade'],
  ],
];
export function openAlignmentPanel(host) {
  const t = text => host.translate?.(text) || text,
    el = (tag, text) => {
      const e = document.createElement(tag);
      if (text) e.textContent = t(text);
      return e;
    },
    d = el('dialog');
  d.className = 'alignment-panel';
  d.setAttribute('aria-label', t('Posicionar'));
  const heading = el('header'),
    title = el('strong', 'Posicionar'),
    note = el('output'),
    message = el('p');
  message.setAttribute('role', 'status');
  const basis = el('select');
  basis.setAttribute('aria-label', t('Alinhar em relação a'));
  for (const [value, label] of [
    ['selection', 'Seleção'],
    ['parent', 'Contêiner pai'],
    ['page', 'Tela'],
  ])
    basis.append(new Option(t(label), value));
  basis.value = host.count() > 1 ? 'selection' : 'parent';
  const fields = {},
    field = (key, label, value) => {
      const wrap = el('label', label),
        input = el('input');
      input.type = 'number';
      input.step = '1';
      input.value = value;
      input.setAttribute('aria-label', t(label));
      if (key === 'columns') input.min = '1';
      wrap.append(input);
      fields[key] = input;
      return wrap;
    };
  const options = () => ({
      basis: basis.value,
      gapX: Number(fields.gapX.value),
      gapY: Number(fields.gapY.value),
      columns: Number(fields.columns.value),
    }),
    clear = () => host.preview(null),
    close = () => {
      clear();
      d.close();
      d.remove();
      host.closed?.();
    };
  const icon = (action, label, run) => {
    const b = el('button');
    b.type = 'button';
    b.title = t(label);
    b.setAttribute('aria-label', t(label));
    b.dataset.alignAction = action;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', paths[action]);
    svg.append(path);
    b.append(svg);
    b.onclick = run;
    return b;
  };
  heading.append(
    title,
    icon('guides', 'Guias e encaixe', () => {
      clear();
      host.guides();
    }),
    icon('close', 'Fechar', close),
  );
  d.append(heading, basis, note);
  const controls = [];
  for (const group of groups) {
    const toolbar = el('div');
    toolbar.className = 'alignment-actions';
    for (const [action, label] of group) {
      const b = icon(action, label, () => {
        clear();
        try {
          host.apply(action, options());
          message.textContent = t('Posição aplicada · Ctrl+Z para desfazer');
          refresh();
        } catch (error) {
          message.textContent = t(error.message);
        }
      });
      const project = () => {
        try {
          host.preview(action, options());
          message.textContent = t(label);
        } catch (error) {
          clear();
          message.textContent = t(error.message);
        }
      };
      b.onpointerenter = project;
      b.onfocus = project;
      b.onpointerleave = clear;
      b.onblur = clear;
      toolbar.append(b);
      controls.push([b, action]);
    }
    d.append(toolbar);
  }
  const dimensions = el('div');
  dimensions.className = 'alignment-dimensions';
  dimensions.append(
    field('gapX', 'Espaçamento X', 8),
    field('gapY', 'Espaçamento Y', 8),
    field('columns', 'Colunas', 2),
  );
  d.insertBefore(dimensions, d.children[5]);
  d.append(message);
  const refresh = () => {
    const count = host.count();
    note.textContent = count + ' · ' + t('Controles selecionados');
    for (const [b, action] of controls)
      b.disabled =
        !count ||
        (['horizontal', 'vertical'].includes(action) && count < 3) ||
        (['spacing-x', 'spacing-y', 'tidy'].includes(action) && count < 2);
  };
  d.refreshSelection = refresh;
  d.addEventListener('focusin', refresh);
  basis.onchange = () => {
    clear();
    refresh();
  };
  d.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  d.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });
  document.body.append(d);
  refresh();
  d.show();
  const r = host.anchor.getBoundingClientRect();
  d.style.left = Math.max(8, Math.min(r.right - d.offsetWidth, innerWidth - d.offsetWidth - 8)) + 'px';
  d.style.top = Math.min(r.bottom + 6, innerHeight - d.offsetHeight - 8) + 'px';
  basis.focus();
  return d;
}
