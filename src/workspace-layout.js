import { commandIcon } from './workspace-chrome.js';
const storageKey = 'bedrock-workspace-v1';
export const workspaceDefaults = {
  version: 1,
  left: 250,
  right: 300,
  bottom: 150,
  explorer: 200,
  split: 50,
  hidden: {},
  maximized: null,
  view: 'visual',
  preset: 'default',
};
const clamp = (value, low, high, fallback) =>
  Math.max(low, Math.min(high, Number.isFinite(Number(value)) ? Number(value) : fallback));
export function normalizeWorkspace(input = {}) {
  return {
    ...workspaceDefaults,
    left: clamp(input.left, 180, 650, 250),
    right: clamp(input.right, 220, 800, 300),
    bottom: clamp(input.bottom, 70, 700, 150),
    explorer: clamp(input.explorer, 70, 700, 200),
    split: clamp(input.split, 20, 80, 50),
    hidden: Object.fromEntries(
      Object.entries(input.hidden || {}).filter(
        ([key, value]) =>
          [
            'left',
            'right',
            'bottom',
            'top',
            'tools',
            'explorer',
            'hierarchy',
            'library',
            'inspector',
            'assets',
          ].includes(key) && typeof value === 'boolean',
      ),
    ),
    maximized: ['preview', 'json', 'inspector', 'workspace', 'timeline'].includes(input.maximized)
      ? input.maximized
      : null,
    view: ['visual', 'split', 'code'].includes(input.view) ? input.view : 'visual',
    preset: typeof input.preset === 'string' ? input.preset : 'custom',
  };
}
export function workspacePreset(name) {
  const base = normalizeWorkspace(workspaceDefaults);
  if (name === 'visual') return { ...base, right: 350, bottom: 80, hidden: { bottom: true }, preset: name };
  if (name === 'json')
    return { ...base, left: 220, right: 250, view: 'code', hidden: { right: true }, preset: name };
  if (name === 'diagnostics') return { ...base, bottom: 300, view: 'split', preset: name };
  if (name === 'animation')
    return { ...base, hidden: { left: true, bottom: true }, view: 'visual', preset: name };
  if (name === 'preview') return { ...base, maximized: 'preview', preset: name };
  return base;
}
export class WorkspaceLayout {
  constructor(host) {
    this.host = host;
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {}
    this.state = normalizeWorkspace(saved);
    this.main = document.querySelector('main');
    this.main.classList.add('workspace-managed');
    this.metrics = { resizes: 0, layoutChanges: 0, lastResizeMs: 0 };
    this.mount();
    this.apply();
    this.resizeObserver = new ResizeObserver(() => {
      this.fitSizes();
      this.position();
    });
    for (const node of [
      this.main,
      document.querySelector('.left'),
      document.querySelector('.right'),
      document.querySelector('.diagnostics'),
      document.querySelector('.project'),
      document.getElementById('viewport'),
    ])
      if (node) this.resizeObserver.observe(node);
  }
  persist() {
    localStorage.setItem(storageKey, JSON.stringify(this.state));
  }
  button(label, run) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = run;
    return b;
  }
  mount() {
    this.edges = {};
    for (const [key, label, arrow] of [
      ['left', 'Painel esquerdo', '◀'],
      ['right', 'Inspector', '▶'],
      ['bottom', 'Problemas e Diagnósticos', '▾'],
      ['top', 'Área superior', '▴'],
    ]) {
      const b = this.button(arrow, () => this.toggle(key));
      b.className = 'workspace-edge edge-' + key;
      b.setAttribute('aria-label', label);
      b.title = label;
      this.main.append(b);
      this.edges[key] = b;
    }
    for (const [selector, key, label] of [
      ['.project .section-title', 'explorer', 'Explorer'],
      ['.hierarchy .section-title', 'hierarchy', 'Hierarquia'],
      ['.library .section-title', 'library', 'Adicionar controle e ferramentas de desenho'],
    ]) {
      const heading = document.querySelector(selector),
        b = this.button('▾', () => this.toggle(key));
      b.setAttribute('aria-label', 'Recolher ' + label);
      b.className = 'workspace-section-toggle';
      heading.append(b);
    }
    this.separators = {};
    // O nome diz o que a divisória separa; o eixo interno não significa nada para quem usa leitor de tela.
    const separatorNames = {
      left: 'Redimensionar painel esquerdo',
      right: 'Redimensionar painel direito',
      bottom: 'Redimensionar painel inferior',
      explorer: 'Redimensionar Explorador e Hierarquia',
      split: 'Redimensionar divisão entre prévia e código',
    };
    for (const axis of ['left', 'right', 'bottom', 'explorer', 'split']) {
      const sep = document.createElement('div');
      sep.className = 'workspace-separator separator-' + axis;
      sep.tabIndex = 0;
      sep.setAttribute('role', 'separator');
      sep.setAttribute('aria-label', separatorNames[axis]);
      sep.setAttribute('aria-orientation', ['bottom', 'explorer'].includes(axis) ? 'horizontal' : 'vertical');
      sep.onpointerdown = e => this.resizeStart(e, axis, sep);
      sep.onkeydown = e => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        const sign = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
        this.state = normalizeWorkspace({
          ...this.state,
          [axis]: this.state[axis] + sign * (e.shiftKey ? 30 : 10),
          preset: 'custom',
        });
        this.apply();
      };
      this.main.append(sep);
      this.separators[axis] = sep;
    }
    this.menu = document.createElement('details');
    this.menu.className = 'preview-tools-menu workspace-menu';
    this.menu.id = 'workspace-menu';
    const title = document.createElement('summary');
    title.textContent = 'Exibir';
    this.menu.append(title);
    // UX-21: Padrão repetia Restaurar layout padrão e Preview ampliado repetia Maximizar preview;
    // os dois atalhos continuam no fim do menu.
    for (const [key, label] of [
      ['visual', 'Edição visual'],
      ['json', 'Edição JSON'],
      ['animation', 'Animações'],
      ['diagnostics', 'Diagnóstico'],
    ])
      this.menu.append(this.button(label, () => this.preset(key)));
    for (const [key, label] of [
      ['left', 'Painel esquerdo'],
      ['right', 'Painel direito'],
      ['bottom', 'Problemas'],
      ['top', 'Área superior'],
      ['explorer', 'Explorer'],
      ['hierarchy', 'Hierarquia'],
      ['library', 'Ferramentas de desenho'],
      ['inspector', 'Inspector'],
      ['assets', 'Recurso selecionado'],
    ]) {
      const b = this.button(label, () => this.toggle(key));
      b.dataset.panelToggle = key;
      this.menu.append(b);
    }
    for (const [key, label] of [
      ['workspace', 'Maximizar área de trabalho'],
      ['preview', 'Maximizar preview'],
      ['json', 'Maximizar JSON'],
      ['inspector', 'Maximizar Inspector'],
    ])
      this.menu.append(this.button(label, () => this.maximize(key)));
    this.menu.append(this.button('Restaurar layout padrão', () => this.preset('default')));
    document.querySelector('.commands').append(this.menu);
    this.restore = this.button('Restaurar área de trabalho', () => this.maximize(null));
    this.restore.id = 'restore-workspace';
    this.main.append(this.restore);
    window.addEventListener('keydown', e => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'f' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        this.maximize(this.state.maximized ? null : 'workspace');
      }
    });
  }
  resizeStart(e, axis, sep) {
    e.preventDefault();
    const before = { ...this.state },
      start = { x: e.clientX, y: e.clientY },
      at = performance.now(),
      width = document.getElementById('views').clientWidth;
    sep.setPointerCapture(e.pointerId);
    document.body.classList.add('workspace-resizing');
    let frame;
    sep.onpointermove = move => {
      if (!sep.hasPointerCapture(move.pointerId)) return;
      const dx = move.clientX - start.x,
        dy = move.clientY - start.y;
      this.state = normalizeWorkspace({
        ...before,
        [axis]:
          before[axis] +
          (axis === 'right'
            ? -dx
            : axis === 'bottom'
              ? -dy
              : axis === 'explorer'
                ? dy
                : axis === 'split'
                  ? (dx / Math.max(1, width)) * 100
                  : dx),
        preset: 'custom',
      });
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          this.apply(false);
        });
    };
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      frame = 0;
      sep.onpointermove = sep.onpointerup = sep.onpointercancel = sep.onlostpointercapture = null;
      window.removeEventListener('blur', end);
      if (sep.hasPointerCapture(e.pointerId)) sep.releasePointerCapture(e.pointerId);
      if (document.activeElement === sep) sep.blur();
      document.body.classList.remove('workspace-resizing');
      this.metrics.resizes++;
      this.metrics.lastResizeMs = performance.now() - at;
      this.apply();
      this.host.measure?.();
    };
    sep.onpointerup = sep.onpointercancel = sep.onlostpointercapture = end;
    window.addEventListener('blur', end);
  }
  toggleSidebars() {
    const hidden = this.state.hidden;
    if (!hidden.left || !hidden.right) {
      this.sidebarsBefore = { left: !!hidden.left, right: !!hidden.right };
      hidden.left = hidden.right = true;
    } else {
      Object.assign(hidden, this.sidebarsBefore || { left: false, right: false });
      this.sidebarsBefore = null;
    }
    this.state.preset = 'custom';
    this.apply();
  }
  toggle(key) {
    this.state.hidden[key] = !this.state.hidden[key];
    this.state.preset = 'custom';
    this.apply();
  }
  preset(name) {
    this.state = workspacePreset(name);
    this.apply();
    if (name === 'animation') this.host.animation?.();
  }
  maximize(key) {
    this.state.maximized = this.state.maximized === key ? null : key;
    this.apply();
  }
  apply(save = true) {
    const s = this.state,
      hidden = { ...s.hidden };
    if (s.maximized) {
      Object.assign(hidden, {
        left: true,
        right: s.maximized !== 'inspector',
        bottom: true,
        top: true,
        tools: true,
      });
      if (s.maximized === 'inspector') hidden.left = true;
    }
    this.fitSizes(hidden);
    for (const key of [
      'left',
      'right',
      'bottom',
      'top',
      'tools',
      'explorer',
      'hierarchy',
      'library',
      'inspector',
      'assets',
    ])
      document.body.classList.toggle('workspace-hide-' + key, !!hidden[key]);
    document.body.classList.toggle('workspace-max-inspector', s.maximized === 'inspector');
    document.body.dataset.workspaceMax = s.maximized || '';
    this.restore.hidden = !s.maximized;
    for (const [key, b] of Object.entries(this.edges)) {
      b.setAttribute('aria-expanded', String(!hidden[key]));
      b.textContent = {
        left: hidden.left ? '▶' : '◀',
        right: hidden.right ? '◀' : '▶',
        bottom: hidden.bottom ? '▴' : '▾',
        top: hidden.top ? '▾' : '▴',
      }[key];
    }
    for (const b of this.menu.querySelectorAll('[data-panel-toggle]'))
      b.setAttribute('aria-pressed', String(!hidden[b.dataset.panelToggle]));
    if (save) {
      this.persist();
      this.metrics.layoutChanges++;
    }
    this.host.mode?.(
      s.maximized === 'json' ? 'code' : ['preview', 'workspace'].includes(s.maximized) ? 'visual' : s.view,
    );
    this.position();
  }
  fitSizes(
    hidden = {
      left: document.body.classList.contains('workspace-hide-left'),
      right: document.body.classList.contains('workspace-hide-right'),
    },
  ) {
    const s = this.state;
    const available = this.main.clientWidth || innerWidth,
      rail = this.main.querySelector('.studio-activity-rail')?.getBoundingClientRect().width || 0,
      budget = Math.max(0, available - 250 - (hidden.left ? rail : 0)),
      scale = Math.min(1, budget / ((hidden.left ? 0 : s.left) + (hidden.right ? 0 : s.right) || 1));
    this.main.style.setProperty('--workspace-activity-width', rail + 'px');
    this.main.style.setProperty(
      '--workspace-left',
      hidden.left ? rail + 'px' : Math.max(170, s.left * scale) + 'px',
    );
    this.main.style.setProperty(
      '--workspace-right',
      hidden.right ? '0px' : Math.max(190, s.right * scale) + 'px',
    );
    this.main.style.setProperty(
      '--workspace-bottom',
      Math.min(s.bottom, Math.max(70, this.main.clientHeight * 0.55)) + 'px',
    );
    this.main.style.setProperty('--workspace-explorer', s.explorer + 'px');
    this.main.style.setProperty('--workspace-split', s.split + '%');
  }
  position() {
    if (this.positionFrame) return;
    this.positionFrame = requestAnimationFrame(() => {
      this.positionFrame = 0;
      const main = this.main.getBoundingClientRect(),
        left = document.querySelector('.left'),
        right = document.querySelector('.right'),
        bottom = document.querySelector('.diagnostics'),
        explorer = document.querySelector('.project'),
        view = document.getElementById('viewport');
      const local = rect => ({
        x: rect.left - main.left,
        y: rect.top - main.top,
        w: rect.width,
        h: rect.height,
      });
      const l = local(left.getBoundingClientRect()),
        r = local(right.getBoundingClientRect()),
        b = local(bottom.getBoundingClientRect()),
        ex = local(explorer.getBoundingClientRect()),
        v = local(view.getBoundingClientRect());
      for (const [axis, geometry] of Object.entries({
        left: { left: l.x + l.w - 3, top: 0, width: 6, height: main.height },
        right: { left: r.x - 3, top: 0, width: 6, height: main.height },
        bottom: { left: b.x, top: b.y - 3, width: b.w, height: 6 },
        explorer: { left: ex.x, top: ex.y + ex.h - 3, width: ex.w, height: 6 },
        split: { left: v.x + v.w - 3, top: v.y, width: 6, height: v.h },
      })) {
        const sep = this.separators[axis];
        sep.hidden =
          axis === 'split'
            ? !document.getElementById('views').classList.contains('split') ||
              document.body.classList.contains('workspace-max-inspector')
            : axis === 'explorer'
              ? !!this.state.hidden.left || !!this.state.hidden.explorer || !!this.state.maximized
              : document.body.classList.contains('workspace-hide-' + axis);
        Object.assign(
          sep.style,
          Object.fromEntries(Object.entries(geometry).map(([k, value]) => [k, value + 'px'])),
        );
      }
      this.edges.left.style.left = Math.max(2, l.x + l.w - 30) + 'px';
      this.edges.right.style.right = Math.max(2, r.w - 30) + 'px';
      this.edges.bottom.style.bottom = document.body.classList.contains('workspace-hide-bottom')
        ? '0px'
        : b.h - 22 + 'px';
      this.host.measure?.();
    });
  }
  dialog(dialog, key) {
    // Quem reabre o diálogo costuma limpar o conteúdo com replaceChildren, e isso leva o botão junto.
    // Por isso a marca no dataset não basta: o botão guardado volta para o topo quando sumiu.
    const existing = dialog.studioMaximizeButton;
    if (existing) {
      if (existing.parentNode !== dialog) dialog.prepend(existing);
      return;
    }
    dialog.dataset.workspaceDialog = key;
    const render = () => {
      const label = dialog.classList.contains('workspace-dialog-max')
        ? 'Restaurar painel'
        : 'Maximizar painel';
      b.title = label;
      b.ariaLabel = label;
      b.replaceChildren(
        commandIcon(dialog.classList.contains('workspace-dialog-max') ? 'collapse' : 'maximize'),
      );
    };
    const b = this.button('Maximizar painel', () => {
      dialog.classList.toggle('workspace-dialog-max');
      render();
    });
    b.className = 'dialog-maximize';
    render();
    dialog.studioMaximizeButton = b;
    dialog.prepend(b);
    dialog.style.resize = 'both';
  }
}
