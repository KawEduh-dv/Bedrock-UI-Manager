const storageKey = 'bedrock-editor-controls-v1';
const gestures = { preview: ['middle', 'right', 'off'], texture: ['both', 'middle', 'right', 'off'] };
const commands = {
  save: ['Salvar', 'Ctrl+S'],
  saveAs: ['Salvar como', 'Ctrl+Shift+S'],
  open: ['Abrir arquivo', 'Ctrl+O'],
  close: ['Fechar aba', 'Ctrl+W'],
  undo: ['Desfazer', 'Ctrl+Z'],
  redo: ['Refazer', 'Ctrl+Y', 'Ctrl+Shift+Z'],
  copy: ['Copiar', 'Ctrl+C'],
  cut: ['Recortar', 'Ctrl+X'],
  paste: ['Colar', 'Ctrl+V'],
  duplicate: ['Duplicar', 'Ctrl+D'],
  remove: ['Excluir', 'Delete'],
  panels: ['Painéis do editor', 'Ctrl+B'],
  palette: ['Paleta de comandos', 'Ctrl+Shift+P'],
  suggestions: ['Sugestões', 'Ctrl+Space', 'Alt+Space'],
  format: ['Formatar JSON', 'Alt+Shift+F'],
  rename: ['Renomear símbolo', 'F2'],
  definition: ['Ir para definição', 'F12'],
  references: ['Encontrar todas as referências', 'Shift+F12'],
  codeBack: ['Voltar na navegação do código', 'Alt+ArrowLeft'],
  codeForward: ['Avançar na navegação do código', 'Alt+ArrowRight'],
  parent: ['Selecionar controle pai', 'Ctrl+Alt+ArrowUp'],
};
const valid =
  /^(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:[A-Z0-9]|F(?:[1-9]|1[0-2])|Space|Delete|Arrow(?:Left|Right|Up|Down))$/;
const reserved = new Set([
  'F5',
  'F11',
  'Alt+F4',
  'Ctrl+F',
  'Ctrl+A',
  'Ctrl+H',
  'Ctrl+L',
  'Ctrl+R',
  'Alt+Space',
]);
const unmodifiedEditorKey = /^(?:Shift\+)?(?:[A-Z0-9]|Space|Arrow(?:Left|Right|Up|Down))$/;

export function controlsFrom(saved) {
  const keys = {};
  for (const name of Object.keys(commands)) {
    const value = saved?.keys?.[name];
    if (value === null || (valid.test(value) && !reserved.has(value) && !unmodifiedEditorKey.test(value))) {
      keys[name] = value;
    }
  }
  return {
    preview: gestures.preview.includes(saved?.preview) ? saved.preview : 'middle',
    texture: gestures.texture.includes(saved?.texture) ? saved.texture : 'both',
    keys,
  };
}

export function keyStroke(event) {
  if (event.isComposing || event.getModifierState?.('AltGraph')) return null;
  const key =
    event.key === ' ' ? 'Space' : /^[\p{ASCII}]$/u.test(event.key) ? event.key.toUpperCase() : event.key;
  if (!key) return null;
  const stroke = [
    event.ctrlKey || event.metaKey ? 'Ctrl' : '',
    event.altKey ? 'Alt' : '',
    event.shiftKey ? 'Shift' : '',
    key,
  ]
    .filter(Boolean)
    .join('+');
  return valid.test(stroke) ? stroke : null;
}

function shortcuts(controls, name) {
  if (Object.hasOwn(controls.keys, name)) return controls.keys[name] === null ? [] : [controls.keys[name]];
  return commands[name].slice(1);
}

export function shortcutConflict(controls, name, stroke) {
  if (!valid.test(stroke) || reserved.has(stroke) || unmodifiedEditorKey.test(stroke))
    return 'Tecla reservada.';
  for (const [other, [label]] of Object.entries(commands)) {
    if (other !== name && shortcuts(controls, other).includes(stroke)) return label;
  }
  return null;
}

export function shortcutAction(event, controls = current) {
  const stroke = keyStroke(event);
  if (!stroke) return null;
  for (const name of Object.keys(commands)) if (shortcuts(controls, name).includes(stroke)) return name;
  return null;
}

export function panButton(controls, surface, button) {
  const gesture = controls[surface];
  return (
    (button === 1 && (gesture === 'middle' || gesture === 'both')) ||
    (button === 2 && (gesture === 'right' || gesture === 'both'))
  );
}

let current = controlsFrom();
try {
  if (typeof document !== 'undefined')
    current = controlsFrom(JSON.parse(localStorage.getItem(storageKey) || 'null'));
} catch {}

function store(value) {
  current = value;
  try {
    globalThis.localStorage?.setItem(storageKey, JSON.stringify(value));
  } catch {}
  updateShortcutHints();
}

export function resetEditorControls() {
  store(controlsFrom());
}
export function texturePanButton(button) {
  return panButton(current, 'texture', button);
}

export function installCodeControls(code) {
  const keydown = event => {
    if (event.defaultPrevented || event.target.closest('dialog:modal')) return;
    const action = shortcutAction(event);
    if (!action) return;
    const palette = action === 'palette' ? document.querySelector('.studio-palette-launcher') : null;
    const run = {
      panels: code.host.toggleSidebars,
      undo: code.host.undo,
      redo: code.host.redo,
      suggestions: () => code.triggerCompletion(),
      format: code.host.format,
      rename: () => code.host.rename?.(code.state.selection.main.head),
      definition: () => code.host.navigate?.(code.state.selection.main.head, 'definition'),
      references: () => code.host.navigate?.(code.state.selection.main.head, 'uses'),
      codeBack: () => code.host.navigationHistory?.(-1),
      codeForward: () => code.host.navigationHistory?.(1),
      parent: () => code.host.selectParent?.(),
      palette: palette ? () => palette.click() : undefined,
    }[action];
    if (!run) return;
    event.preventDefault();
    event.stopPropagation();
    Promise.resolve()
      .then(() => run())
      .catch(error => code.host.error?.(error));
  };
  code.dom.addEventListener('keydown', keydown, true);
  code.disposables.push(() => code.dom.removeEventListener('keydown', keydown, true));
}

const buttonIds = {
  save: ['save'],
  saveAs: ['save-as'],
  open: ['open'],
  close: ['close-tab'],
  undo: ['undo'],
  redo: ['redo'],
  copy: ['copy', 'edit-copy'],
  cut: ['cut', 'edit-cut'],
  paste: ['paste', 'edit-paste'],
  duplicate: ['duplicate', 'edit-duplicate'],
  remove: ['delete', 'edit-delete'],
  suggestions: ['code-completion'],
  format: ['format'],
};

export function updateShortcutHints() {
  if (typeof document === 'undefined') return;
  for (const [name, ids] of Object.entries(buttonIds)) {
    const keys = shortcuts(current, name);
    for (const id of ids) {
      for (const element of document.querySelectorAll(`#${id},[data-command-for="${id}"]`)) {
        let hint = element.querySelector('.studio-menu-shortcut');
        if (!hint && keys.length && element.dataset.commandFor) {
          hint = document.createElement('span');
          hint.className = 'studio-menu-shortcut';
          hint.setAttribute('aria-hidden', 'true');
          element.append(hint);
        }
        if (hint) {
          hint.textContent = keys[0] || '';
          hint.hidden = keys.length === 0;
        }
        if (keys.length)
          element.setAttribute(
            'aria-keyshortcuts',
            keys.map(key => key.replace(/^Ctrl\+/, 'Control+')).join(' '),
          );
        else element.removeAttribute('aria-keyshortcuts');
        if (element.title)
          element.title = element.title.split(' · ')[0] + (keys.length ? ' · ' + keys[0] : '');
      }
    }
  }
}

export function createControlSettings() {
  const section = document.createElement('fieldset');
  section.id = 'editor-control-settings';
  const legend = document.createElement('legend');
  legend.textContent = 'Atalhos e controles';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const note = document.createElement('p');
  note.textContent = 'Ative um atalho para gravar. Use Esc para cancelar ou Backspace para desativar.';
  section.append(legend, note);

  const inputs = new Map(),
    rows = new Map();
  const mouseLabels = {
    both: 'Botões do meio e direito',
    middle: 'Botão do meio',
    right: 'Botão direito',
    off: 'Desativado',
  };
  for (const [name, caption] of [
    ['preview', 'Mover câmera da prévia'],
    ['texture', 'Mover câmera das texturas'],
  ]) {
    const label = document.createElement('label');
    const input = document.createElement('select');
    input.setAttribute('aria-label', caption);
    for (const value of gestures[name]) input.add(new Option(mouseLabels[value], value));
    input.onchange = () => store({ ...current, [name]: input.value });
    label.append(caption, input);
    section.append(label);
    inputs.set(name, input);
  }

  const refresh = () => {
    for (const [name, input] of inputs) input.value = current[name];
    for (const [name, button] of rows)
      button.textContent = shortcuts(current, name).join(' / ') || 'Desativado';
  };
  for (const [name, [caption]] of Object.entries(commands)) {
    if (name === 'palette' && !document.querySelector('.studio-palette-launcher')) continue;
    const row = document.createElement('label');
    const label = document.createElement('span');
    label.textContent = caption;
    label.id = 'editor-control-name-' + name;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'editor-control-key-' + name;
    button.setAttribute('aria-labelledby', `${label.id} ${button.id}`);
    let listening = false;
    const done = () => {
      listening = false;
      refresh();
    };
    button.onclick = () => {
      listening = true;
      button.textContent = 'Pressione um atalho';
      status.textContent = '';
    };
    button.onblur = done;
    button.onkeydown = event => {
      if (!listening || event.key === 'Tab' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') return done();
      if (['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return;
      const stroke = event.key === 'Backspace' ? null : keyStroke(event);
      const conflict = event.key === 'Backspace' ? null : shortcutConflict(current, name, stroke);
      if (conflict) {
        status.replaceChildren(
          conflict === 'Tecla reservada.' ? conflict : 'Atalho já usado por: ',
          conflict === 'Tecla reservada.' ? '' : conflict,
        );
        return;
      }
      store({ ...current, keys: { ...current.keys, [name]: stroke } });
      status.textContent = 'Atalho atualizado.';
      done();
    };
    row.append(label, button);
    section.append(row);
    rows.set(name, button);
  }
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Restaurar atalhos e controles';
  reset.onclick = () => {
    resetEditorControls();
    refresh();
    status.textContent = 'Atalhos e controles restaurados.';
  };
  section.append(reset, status);
  refresh();
  return section;
}

export function installPreviewPan(viewport, { camera, move, context }) {
  let pan, rightRelease;
  viewport.oncontextmenu = event => {
    event.preventDefault();
    if (
      event.button === 2 &&
      (pan?.button === 2 ||
        (rightRelease &&
          Math.abs(rightRelease.timeStamp - event.timeStamp) < 250 &&
          Math.abs(rightRelease.clientX - event.clientX) <= 1 &&
          Math.abs(rightRelease.clientY - event.clientY) <= 1))
    )
      return;
    context(event);
  };
  viewport.addEventListener('pointerdown', event => {
    if (event.button === 2) rightRelease = undefined;
    if (
      pan ||
      event.defaultPrevented ||
      !panButton(current, 'preview', event.button) ||
      (event.button === 2 && event.shiftKey) ||
      event.target.closest('button,input,select,textarea,details')
    )
      return;
    const start = camera();
    if (!start) return;
    event.preventDefault();
    pan = {
      id: event.pointerId,
      button: event.button,
      x: event.clientX,
      y: event.clientY,
      left: start.x,
      top: start.y,
      moved: false,
    };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', event => {
    if (pan?.id !== event.pointerId) return;
    const x = event.clientX - pan.x,
      y = event.clientY - pan.y;
    if (!pan.moved && Math.hypot(x, y) < 4) return;
    pan.moved = true;
    viewport.classList.add('panning');
    move(pan.left + x, pan.top + y);
  });
  const end = event => {
    if (pan?.id !== event.pointerId) return;
    const click = event.type === 'pointerup' && pan.button === 2 && !pan.moved;
    if (pan.button === 2 && event.type === 'pointerup') rightRelease = event;
    pan = undefined;
    viewport.classList.remove('panning');
    if (click) context(event);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    viewport.addEventListener(type, end);
}
