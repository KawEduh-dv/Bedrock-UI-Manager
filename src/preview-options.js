// Move the original controls, never clone inputs or create another preview engine.
export function organizePreviewOptions(panel, { icon, iconize, playback, close }) {
  const originalControls = [...panel.querySelectorAll('input,select,button,output')];
  const originalBars = [...panel.querySelectorAll(':scope>.viewbar')],
    main = originalBars.find(bar => !bar.classList.contains('animation-player-bar')),
    player = originalBars.find(bar => bar.classList.contains('animation-player-bar')),
    tabs = document.createElement('div'),
    bodies = new Map(),
    buttons = new Map();
  tabs.className = 'preview-settings-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.ariaLabel = 'Categorias da prévia';
  panel.prepend(tabs);
  for (const [id, label, symbol] of [
    ['viewport', 'Viewport', 'viewportOptions'],
    ['appearance', 'Aparência', 'image'],
    ['simulation', 'Simulação', 'simulate'],
  ]) {
    const button = document.createElement('button'),
      body = document.createElement('section');
    button.type = 'button';
    button.id = 'preview-options-tab-' + id;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'preview-options-panel-' + id);
    iconize(button, symbol, label);
    body.id = 'preview-options-panel-' + id;
    body.className = 'preview-settings-body';
    body.setAttribute('role', 'tabpanel');
    body.setAttribute('aria-labelledby', button.id);
    tabs.append(button);
    panel.append(body);
    bodies.set(id, body);
    buttons.set(id, button);
  }
  const select = id => {
    for (const [key, body] of bodies) {
      body.hidden = key !== id;
      buttons.get(key).setAttribute('aria-selected', String(key === id));
      buttons.get(key).tabIndex = key === id ? 0 : -1;
    }
  };
  for (const [id, button] of buttons) {
    button.onclick = () => select(id);
    button.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      const keys = [...buttons.keys()],
        i = keys.indexOf(id),
        next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? keys.length - 1
              : (i + (event.key === 'ArrowLeft' ? -1 : 1) + keys.length) % keys.length;
      select(keys[next]);
      buttons.get(keys[next]).focus();
    };
  }
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (/^Arrow|^Home$|^End$/.test(event.key)) event.stopPropagation();
  });
  const get = id => panel.querySelector('#' + id),
    field = (control, label, symbol, target) => {
      if (!control) return;
      let wrapper = control.tagName === 'LABEL' ? control : control.closest('label');
      if (!wrapper) {
        wrapper = document.createElement('label');
        control.before(wrapper);
        wrapper.append(control);
      }
      for (const node of [...wrapper.childNodes])
        if (node.nodeType === 3 && node.textContent.trim() !== '×') node.remove();
      wrapper.classList.add('preview-settings-field');
      wrapper.title = label;
      const glyph = icon(symbol);
      wrapper.prepend(glyph);
      bodies.get(target).append(wrapper);
    };
  const width = get('width'),
    height = get('height');
  if (width) width.ariaLabel = 'Largura da prévia';
  if (height) height.ariaLabel = 'Altura da prévia';
  field(width, 'Resolução lógica da prévia', 'viewportOptions', 'viewport');
  field(get('zoom'), 'Zoom', 'maximize', 'viewport');
  field(get('viewport-preset'), 'Proporção da viewport simulada', 'panel', 'viewport');
  field(get('platform-profile'), 'Perfil de plataforma da prévia', 'game', 'viewport');
  field(get('locale'), 'Idioma do conteúdo', 'book', 'appearance');
  field(get('preview-quality'), 'Qualidade do preview', 'image', 'appearance');
  field(
    panel.querySelector('select[aria-label="Modo de inspeção"]'),
    'Modo de inspeção',
    'select',
    'appearance',
  );
  const advanced = panel.querySelector('.view-options') || document.createElement('details'),
    summary = advanced.querySelector('summary') || document.createElement('summary'),
    hint = summary.textContent;
  summary.textContent = 'Seleção avançada';
  advanced.prepend(summary);
  advanced.classList.add('preview-selection-options');
  bodies.get('appearance').append(advanced);
  if (hint) {
    const help = document.createElement('p');
    help.className = 'hint';
    help.textContent = hint;
    advanced.append(help);
  }
  const toggleGroups = {
      grid: ['appearance', 'grid'],
      debug: ['appearance', 'properties'],
      clean: ['appearance', 'panel'],
      'keep-ratio': ['appearance', 'fit'],
      'native-placeholders': ['appearance', 'image'],
      'viewport-aspect': ['viewport', 'fit'],
      interact: ['simulation', 'select'],
    },
    toggleRows = new Map();
  for (const input of [...panel.querySelectorAll('input[type=checkbox]')]) {
    const label = input.closest('label');
    if (!label) continue;
    const name = label.textContent.trim(),
      mapping = toggleGroups[input.id];
    if (!mapping) {
      advanced.append(label);
      continue;
    }
    const [target, symbol] = mapping;
    if (!toggleRows.has(target)) {
      const row = document.createElement('div');
      row.className = 'preview-option-toggles';
      bodies.get(target).append(row);
      toggleRows.set(target, row);
    }
    label.classList.add('preview-option-toggle');
    label.title = label.title || name;
    input.ariaLabel = name;
    label.setAttribute('aria-label', name);
    for (const node of [...label.childNodes]) if (node !== input) node.remove();
    label.append(icon(symbol));
    toggleRows.get(target).append(label);
  }
  const physical = get('physical-viewport');
  if (physical) {
    iconize(physical, 'grid', 'Resolução física / GUI');
    bodies.get('viewport').append(physical);
  }
  const actions = document.createElement('div');
  actions.className = 'preview-settings-actions';
  bodies.get('appearance').append(actions);
  for (const button of [...(main?.querySelectorAll(':scope>button') || [])]) {
    iconize(
      button,
      button.id === 'smart-guides-settings' ? 'align' : 'undo',
      button.title || button.textContent.trim(),
    );
    actions.append(button);
  }
  if (main) {
    main.classList.add('preview-settings-remaining');
    advanced.append(main);
  }
  for (const id of ['preparation-status', 'payload-context']) {
    const node = get(id);
    if (node) {
      node.classList.add('preview-settings-status');
      bodies.get(id === 'payload-context' ? 'simulation' : 'viewport').append(node);
    }
  }
  let observer,
    refresh = () => {};
  const lifetime = new AbortController();
  if (player) {
    bodies.get('simulation').append(player);
    const toggle = player.querySelector('#preview-animation-toggle'),
      restart = player.querySelector('#preview-animation-restart'),
      edit = player.querySelector('#animation-editor');
    const styleToggle = () => {
      if (!toggle) return;
      const state = String(!!playback?.running);
      if (toggle.dataset.previewPlaying === state && toggle.querySelector('svg')) return;
      toggle.dataset.previewPlaying = state;
      iconize(
        toggle,
        playback?.running ? 'pause' : 'simulate',
        playback?.running ? 'Pausar animações' : 'Reproduzir animações',
      );
      toggle.setAttribute('aria-pressed', String(!!playback?.running));
    };
    refresh = styleToggle;
    player.addEventListener('input', () => queueMicrotask(styleToggle), { signal: lifetime.signal });
    player.addEventListener('change', () => queueMicrotask(styleToggle), { signal: lifetime.signal });
    styleToggle();
    if (toggle) {
      observer = new MutationObserver(() => {
        if (!toggle.querySelector('svg')) styleToggle();
      });
      observer.observe(toggle, { childList: true });
    }
    if (restart) iconize(restart, 'refresh', 'Reiniciar animações');
    if (edit) iconize(edit, 'keyframe', 'Editar animações');
    for (const control of [...player.querySelectorAll('input,select')]) {
      const label = document.createElement('label'),
        name = control.title || control.ariaLabel || 'Animação';
      label.className = 'preview-settings-field';
      label.title = name;
      control.ariaLabel = name;
      control.before(label);
      label.append(
        icon(control.type === 'range' ? 'keyframe' : control.tagName === 'SELECT' ? 'next' : 'simulate'),
        control,
      );
    }
  }
  select('viewport');
  return {
    select,
    bodies,
    buttons,
    refresh,
    originalControls,
    dispose: () => {
      observer?.disconnect();
      lifetime.abort();
    },
  };
}
