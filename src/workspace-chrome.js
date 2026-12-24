import { organizePreviewOptions } from './preview-options.js';
import { appendOreIcon } from './ore-icons-v4.js';
import en from './i18n/app.en.json' with { type: 'json' };
// Reuse existing action nodes/handlers. Menus are routes to these actions, not
// a second implementation of saving, resources, simulations or editing.
const paths = {
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 17l10 5 10-5',
  viewportOptions: 'M3 4h18v13H3zM8 21h8M12 17v4M6 10h12M10 7v6',
  appSettings: 'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  properties: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  align: 'M4 3v18M8 6h12v4H8zM8 14h8v4H8z',
  theme:
    'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  folder: 'M3 7h7l2 3h9l-2 10H3zM3 7V4h7l2 3',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5',
  close: 'M5 5l14 14M19 5 5 19',
  refresh: 'M20 4v6h-6M20 10a8 8 0 1 0 0 5',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
  book: 'M12 6v15M3 4h5l4 2 4-2h5v15h-5l-4 2-4-2H3z',
  pause: 'M7 4v16M17 4v16',
  stop: 'M5 5h14v14H5z',
  previous: 'M5 4v16M19 4 7 12l12 8z',
  next: 'M19 4v16M5 4l12 8-12 8z',
  keyframe: 'm12 3 9 9-9 9-9-9z',
  collapse: 'm5 9 7 7 7-7',
  exit: 'M9 4H3v16h6M12 7l6 5-6 5M8 12h13',
  panel: 'M4 4h16v16H4z',
  image: 'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M15 8h1',
  label: 'M4 4h16M12 4v16M8 20h8',
  button: 'M4 6h16v12H4zM8 12h8',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  stack_panel: 'M4 4h16v4H4zM4 10h16v4H4zM4 16h16v4H4z',
  new: 'M12 4v16M4 12h16',
  open: 'M3 7h7l2 3h9l-2 10H3zM3 7V4h7l2 3',
  save: 'M4 3h13l3 3v15H4zM8 3v7h8V3M8 21v-7h9v7',
  undo: 'M9 5 3 10l6 5M3 10h10a7 7 0 0 1 7 7',
  redo: 'M15 5l6 5-6 5M21 10H11a7 7 0 0 0-7 7',
  format: 'M8 4 3 12l5 8M16 4l5 8-5 8M14 3l-4 18',
  game: 'M7 7h10l4 5v6l-3 1-4-4h-4l-4 4-3-1v-6zM7 9v6M4 12h6M16 11h1M18 14h1',
  fit: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 8h8v8H8z',
  maximize: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  settings: 'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',
  simulate: 'M8 4v16l12-8z',
  select: 'M5 3v17l5-5 4 7 3-2-4-7h7z',
  inventory: 'M3 4h18v16H3zM3 9h18M3 14h18M9 4v16M15 4v16',
};
Object.assign(paths, {
  brush: 'm4 17 3 3 12-12-3-3zM4 17l-1 5 5-2',
  eraser: 'm3 14 9-10 9 8-8 9H9zM7 18l9-10M13 21h8',
  fill: 'm4 10 7-7 9 9-8 8zM3 21h14M18 15s4 3 4 5a2 2 0 0 1-4 0c0-2 0-5 0-5',
  picker: 'm4 16 11-11 4 4L8 20H4zM13 3l8 8',
  line: 'M4 20 20 4M3 17v4h4M17 3h4v4',
  nine: 'M3 3h18v18H3zM7 3v18M17 3v18M3 7h18M3 17h18',
  duplicate: 'M8 8h13v13H8zM3 16V3h13',
  copy: 'M9 9h11v11H9zM15 5V4H4v11h1',
  up: 'M4 14l8-8 8 8M12 6v15',
  down: 'M4 10l8 8 8-8M12 3v15',
  trash: 'M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  apply: 'm4 12 5 5L20 6',
  resize: 'M3 9V3h6M15 21h6v-6M3 3l7 7M21 21l-7-7',
  fileClose: 'M4 3h12l4 4v14H4zM8 10l8 8M16 10l-8 8',
});
Object.assign(paths, { search: 'M16 16l5 5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0' });
Object.assign(paths, {
  explorer: 'M3 4h7l2 3h9v13H3zM12 7v13M4 8h7',
  branch:
    'M7 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4M7 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4M17 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4M7 8v8M17 8c0 5-10 2-10 8',
  extensions: 'M8 3h5v5h4v5h-5v5H7v-5H3V8h5zM17 13h4v5h-4z',
  home: 'm3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7',
  run: 'M6 3v18l14-9z',
  fileSearch: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14M16 16l5 5',
});
Object.assign(paths, {
  region: 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M3 11v2M11 3h2M21 11v2M11 21h2',
  cut: 'M4 4l16 16M20 4 9 15M7 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  paste: 'M8 5H4v16h16V5h-4M8 3h8v5H8z',
  flipX: 'M12 3v18M3 7l6 5-6 5zM21 7l-6 5 6 5z',
  flipY: 'M3 12h18M7 3l5 6 5-6zM7 21l5-6 5 6z',
  rotate: 'M20 3v6h-6M20 9a8 8 0 1 0 0 6',
});
Object.assign(paths, {
  colorCircle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  colorTriangle: 'M12 3 22 21H2z',
  colorSphere: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c-7 5-7 13 0 18M12 3c7 5 7 13 0 18',
});
Object.assign(paths, {
  zoomIn: 'M16 16l5 5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0M6 10h8M10 6v8',
  zoomOut: 'M16 16l5 5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0M6 10h8',
  actualSize: 'M3 4h18v16H3zM7 8h2v8M13 8h2v8M11 10v1M11 14v1',
});
paths.context = 'M4 3h6v6H4zM4 15h6v6H4zM14 9h6v6h-6zM10 6h2v12h-2M12 12h2';
paths.eyeOff = 'M3 3l18 18M2 12s4-7 10-7c2 0 4 1 6 3M22 12s-4 7-10 7c-4 0-8-4-10-7M9 9a4 4 0 0 0 6 6';
paths.eye = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0';
paths.external = 'M14 3h7v7M21 3 10 14M10 5H3v16h16v-7';
paths.download = 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5';
paths.link = 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1';
export function commandIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('studio-command-icon');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name] || paths.settings);
  svg.append(path);
  appendOreIcon(svg, name);
  return svg;
}
export class WorkspaceChrome {
  constructor(host) {
    const activity = id => () => document.dispatchEvent(new CustomEvent('studio-activity', { detail: id }));
    this.host = {
      ...host,
      home: host.home || activity('home'),
      learning: host.learning || activity('run'),
      changes: host.changes || activity('changes'),
      extensions: host.extensions || activity('extensions'),
    };
    this.actions = new Map();
    this.menus = new Map();
    this.mount();
  }
  menu(name, id) {
    const menu = document.createElement('details');
    menu.className = 'studio-command-menu';
    menu.id = 'studio-menu-' + id;
    const summary = document.createElement('summary');
    summary.textContent = name;
    summary.setAttribute('aria-haspopup', 'menu');
    const panel = document.createElement('div');
    panel.className = 'studio-menu-panel';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', name);
    menu.append(summary, panel);
    menu.addEventListener('toggle', () => {
      summary.setAttribute('aria-expanded', String(menu.open));
      if (menu.open) {
        for (const other of this.menus.values()) if (other.menu !== menu) other.menu.open = false;
        for (const row of this.actions.values())
          if (row.proxy) {
            row.proxy.disabled = row.source.disabled;
            if (row.proxy.title !== row.source.title) row.proxy.title = row.source.title;
          }
        this.position(menu, panel);
      }
    });
    panel.addEventListener('keydown', e => {
      // Seta para os lados passa ao menu vizinho, aberto e com o primeiro item em foco (UX-24).
      // Num campo de texto dentro do menu, a seta continua movendo o cursor.
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.matches('input,select,textarea')) {
        e.preventDefault();
        this.neighbour(menu, e.key === 'ArrowRight' ? 1 : -1, true);
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'Escape') {
        menu.open = false;
        summary.focus();
        return;
      }
      const items = [...panel.querySelectorAll('button:not(:disabled),summary')].filter(
          el => el.getClientRects().length,
        ),
        at = items.indexOf(document.activeElement),
        next =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : (at + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
      items[next]?.focus();
    });
    // Escolher um item fecha o menu, também num submenu, cujos botões são os originais e não
    // passam pelo closeMenus das cópias criadas por register() (UX-09). Item de marcar fica aberto
    // para a pessoa ver a marca mudar.
    panel.addEventListener('click', e => {
      const item = e.target.closest('button');
      if (item && !item.matches('[role=menuitemcheckbox],[role=menuitemradio]')) this.closeMenus();
    });
    summary.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.neighbour(menu, e.key === 'ArrowRight' ? 1 : -1, menu.open);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        menu.open = true;
        requestAnimationFrame(() => panel.querySelector('button:not(:disabled)')?.focus());
      }
    });
    this.menus.set(id, { menu, panel, summary });
    return menu;
  }
  /**
   * Passa o foco ao menu vizinho da barra de menus, dando a volta nas pontas.
   *
   * Exemplo: com Arquivo aberto, `neighbour(arquivo, 1, true)` abre Editar e foca o primeiro item.
   * Exemplo: com o foco no título Arquivo e o menu fechado, `neighbour(arquivo, 1, false)` só foca
   * o título Editar.
   *
   * Aviso: vale só para os menus da barra principal; outro details volta sem fazer nada.
   */
  neighbour(menu, step, open) {
    const menus = [...(menu.parentElement?.querySelectorAll(':scope>.studio-command-menu') || [])],
      at = menus.indexOf(menu);
    if (at < 0) return;
    const next = menus[(at + step + menus.length) % menus.length],
      row = [...this.menus.values()].find(item => item.menu === next);
    if (!row) return;
    menu.open = false;
    if (!open) {
      row.summary.focus();
      return;
    }
    next.open = true;
    row.summary.focus();
    requestAnimationFrame(() => row.panel.querySelector('button:not(:disabled)')?.focus());
  }
  position(menu, panel) {
    const r = menu.getBoundingClientRect();
    if (panel.classList.contains('studio-preview-settings')) {
      const width = panel.getBoundingClientRect().width;
      panel.style.setProperty(
        '--preview-settings-left',
        Math.max(8, Math.min(r.right - width, innerWidth - width - 8)) + 'px',
      );
    }
    panel.style.left = Math.max(6, Math.min(r.left, innerWidth - 330)) + 'px';
    panel.style.top = Math.min(r.bottom + 3, innerHeight - 100) + 'px';
  }
  iconize(source, icon, label) {
    source.dataset.commandLabel = label;
    source.classList.add('studio-icon-action');
    source.setAttribute('aria-label', label);
    // O atalho vem do próprio botão (data-shortcut), não de uma lista de ids (UX-11).
    const shortcut = source.dataset.shortcut;
    source.title = label + (shortcut ? ' · ' + shortcut : '');
    if (shortcut) source.setAttribute('aria-keyshortcuts', shortcut);
    const caption = document.createElement('span');
    caption.className = 'studio-command-caption';
    caption.textContent = label;
    source.replaceChildren(commandIcon(icon), caption);
  }
  register(source, category, icon) {
    // data-menu-hidden: o botão continua funcionando, mas outro item do menu já faz o mesmo (UX-21).
    if (!source || this.actions.has(source) || 'menuHidden' in source.dataset) return;
    const label = source.getAttribute('aria-label') || source.textContent.trim();
    if (!label) return;
    const proxy = document.createElement('button');
    proxy.type = 'button';
    proxy.setAttribute('role', 'menuitem');
    proxy.dataset.commandFor = source.id;
    proxy.append(commandIcon(icon || source.dataset.commandIcon), document.createTextNode(label));
    // O atalho aparece ao lado do item, fora do nome acessível, que o anuncia por aria-keyshortcuts.
    const shortcut = source.dataset.shortcut;
    if (shortcut) {
      const hint = document.createElement('span');
      hint.className = 'studio-menu-shortcut';
      hint.setAttribute('aria-hidden', 'true');
      hint.textContent = shortcut;
      proxy.append(hint);
      proxy.setAttribute('aria-keyshortcuts', shortcut);
    }
    proxy.disabled = source.disabled;
    proxy.onclick = () => {
      this.closeMenus();
      source.click();
    };
    source.dataset.commandMenu = category;
    this.menus.get(category).panel.append(proxy);
    this.actions.set(source, { source, proxy, label });
  }
  // A group moved into a menu keeps its own node and listeners. When it repeats the name of the
  // menu (Exibir > Exibir, Ajuda > Ajuda), its items are shown as items of the menu itself: the
  // group stays open and its title is hidden.
  adopt(source, category) {
    const { panel, summary } = this.menus.get(category),
      title = source.querySelector(':scope>summary')?.textContent.trim(),
      name = summary.textContent.trim();
    panel.append(source);
    if (!title || (title !== name && en[title] !== name && en[name] !== title)) return;
    source.classList.add('studio-menu-promoted');
    source.open = true;
    source.addEventListener('toggle', () => {
      if (!source.open) source.open = true;
    });
  }
  closeMenus() {
    for (const row of this.menus.values()) row.menu.open = false;
    this.previewOptions.open = false;
  }
  mount() {
    document.body.classList.add('studio-workspace');
    const header = document.querySelector('header'),
      commands = document.querySelector('.commands'),
      toolbar = document.querySelector('.work>.toolbar'),
      oldCommands = [...commands.children],
      menuBar = document.createElement('nav');
    menuBar.className = 'studio-menubar';
    menuBar.setAttribute('aria-label', 'Menu principal');
    for (const [label, id] of [
      ['Arquivo', 'file'],
      ['Editar', 'edit'],
      ['Exibir', 'view'],
      ['Ferramentas', 'tools'],
      ['Recursos', 'resources'],
      ['Ajuda', 'help'],
    ])
      menuBar.append(this.menu(label, id));
    header.insertBefore(menuBar, commands);
    this.bank = document.createElement('div');
    this.bank.id = 'studio-command-bank';
    this.bank.hidden = true;
    header.append(this.bank);
    this.strip = document.createElement('div');
    this.strip.className = 'studio-toolstrip';
    this.strip.setAttribute('role', 'toolbar');
    this.strip.setAttribute('aria-label', 'Ferramentas principais');
    toolbar.before(this.strip);
    this.activity = document.createElement('nav');
    this.activity.className = 'studio-activity-rail';
    this.activity.setAttribute('aria-label', 'Atividades do workspace');
    const activity = (id, label, icon, run) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'studio-activity-button';
      b.dataset.activity = id;
      b.title = label;
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', 'false');
      b.append(commandIcon(icon));
      b.onclick = () => {
        for (const item of this.activity.querySelectorAll('button'))
          item.setAttribute('aria-pressed', String(item === b));
        run();
      };
      this.activity.append(b);
      return b;
    };
    const revealExplorer = () => {
      if (this.host.workspace.state.hidden.left) this.host.workspace.toggle('left');
      if (this.host.workspace.state.hidden.explorer) this.host.workspace.toggle('explorer');
      requestAnimationFrame(() => document.getElementById('file-search')?.focus());
    };
    activity('home', 'Início', 'home', () => this.host.home?.());
    activity('explorer', 'Explorador de arquivos', 'explorer', revealExplorer);
    activity('search', 'Pesquisar arquivos', 'fileSearch', revealExplorer);
    activity('changes', 'Arquivos abertos e alterações', 'branch', () => this.host.changes?.());
    activity('run', 'Aprender e executar', 'run', () => this.host.learning?.());
    activity('extensions', 'Biblioteca Vanilla', 'extensions', () => this.host.extensions?.());
    this.activity.querySelector('[data-activity=explorer]')?.setAttribute('aria-pressed', 'true');
    document.querySelector('main').prepend(this.activity);
    this.host.workspace.fitSizes();
    const category = id =>
      /^(new|open|folder|archive|save|export|close)/.test(id)
        ? 'file'
        : /^(undo|redo|format|edit-)/.test(id)
          ? 'edit'
          : /resource|vanilla|samples|localization|external-data|variables/.test(id)
            ? 'resources'
            : /help|learn|tutorial|onboard/.test(id)
              ? 'help'
              : 'tools';
    const frequent = new Map([
      ['new', 'new'],
      ['open', 'file'],
      ['folder', 'folder'],
      ['save', 'save'],
      ['undo', 'undo'],
      ['redo', 'redo'],
      ['format', 'format'],
    ]);
    for (const source of [...oldCommands, ...toolbar.querySelectorAll(':scope>button')]) {
      if (source.tagName === 'DETAILS') {
        this.adopt(
          source,
          source.id === 'workspace-menu' ? 'view' : /help|learn/.test(source.id) ? 'help' : 'tools',
        );
        continue;
      }
      if (source.tagName !== 'BUTTON' || source.id === 'animations-tab') continue;
      this.register(source, category(source.id), frequent.get(source.id));
      if (frequent.has(source.id)) {
        this.iconize(source, frequent.get(source.id), this.actions.get(source).label);
        this.strip.append(source);
      } else this.bank.append(source);
    }
    commands.hidden = true;
    // Onboarding installs Help after defaults finish loading. Keep late actions
    // reachable too; the old command host is deliberately no longer a toolbar.
    this.lateCommands = new MutationObserver(records => {
      for (const record of records)
        for (const source of record.addedNodes) {
          if (source.parentNode !== commands || source.nodeType !== 1) continue;
          if (source.tagName === 'DETAILS')
            this.adopt(source, /help|learn/.test(source.id) ? 'help' : 'tools');
          else if (source.tagName === 'BUTTON') {
            this.register(source, category(source.id));
            this.bank.append(source);
          }
        }
    });
    this.lateCommands.observe(commands, { childList: true });
    for (const source of header.querySelectorAll(':scope>button'))
      this.iconize(
        source,
        source.id === 'theme' ? 'theme' : 'appSettings',
        source.getAttribute('title') || source.textContent.trim(),
      );
    // Move the actual settings controls, retaining values and their listeners.
    this.previewOptions = document.createElement('details');
    this.previewOptions.className = 'studio-preview-options';
    const settingsSummary = document.createElement('summary');
    settingsSummary.setAttribute('aria-label', 'Opções da prévia');
    settingsSummary.title = 'Opções da prévia';
    settingsSummary.append(commandIcon('viewportOptions'));
    const optionsPanel = document.createElement('div');
    optionsPanel.className = 'studio-menu-panel studio-preview-settings';
    optionsPanel.append(...document.querySelectorAll('.work>.viewbar'));
    this.previewOptions.append(settingsSummary, optionsPanel);
    this.previewOptions.addEventListener('toggle', () => {
      settingsSummary.setAttribute('aria-expanded', String(this.previewOptions.open));
      if (this.previewOptions.open) {
        this.previewSettings?.refresh();
        this.position(this.previewOptions, optionsPanel);
      }
    });
    const quick = document.createElement('div');
    quick.id = 'preview-quick-tools';
    quick.setAttribute('role', 'toolbar');
    quick.setAttribute('aria-label', 'Ferramentas da prévia');
    const game = document.getElementById('ingame') || document.getElementById('in-game');
    if (game) {
      this.iconize(game, 'simulate', this.actions.get(game)?.label || 'In Game');
      quick.append(game);
    }
    const maximize = document.createElement('button');
    maximize.type = 'button';
    maximize.id = 'preview-maximize';
    this.iconize(maximize, 'maximize', 'Maximizar preview');
    maximize.onclick = () => this.host.workspace.maximize('preview');
    quick.append(maximize);
    const fit = optionsPanel.querySelector('#fit');
    this.iconize(fit, 'fit', 'Ajustar enquadramento');
    quick.append(fit, this.previewOptions);
    this.previewSettings = organizePreviewOptions(optionsPanel, {
      icon: commandIcon,
      iconize: (...args) => this.iconize(...args),
      playback: this.host.playback,
      close: () => {
        this.previewOptions.open = false;
        settingsSummary.focus();
      },
    });
    const guides = document.createElement('button');
    guides.id = 'preview-structure-guides';
    guides.type = 'button';
    this.iconize(guides, 'eye', 'Mostrar limites dos controles');
    const syncGuides = () =>
      guides.setAttribute('aria-pressed', String(this.host.settings.values.structureGuides));
    guides.onclick = () =>
      this.host.settings.set('structureGuides', !this.host.settings.values.structureGuides);
    this.host.settings.listeners.add(syncGuides);
    syncGuides();
    quick.append(guides);
    document.getElementById('viewport').append(quick);
    // Reuse the real inventory simulator only when this scene has actual slots.
    this.inventory = document.createElement('button');
    this.inventory.type = 'button';
    this.inventory.id = 'preview-inventory';
    this.iconize(this.inventory, 'inventory', 'Inventário / Itens');
    this.inventory.onclick = () => this.host.inventory.open();
    quick.append(this.inventory);
    this.refreshContext();
    const labels = document.createElement('button');
    labels.type = 'button';
    labels.textContent = 'Mostrar rótulos das ferramentas';
    labels.setAttribute('role', 'menuitemcheckbox');
    labels.onclick = () => {
      const on = document.body.classList.toggle('studio-tool-labels');
      labels.setAttribute('aria-checked', String(on));
      localStorage.setItem('studio-tool-labels', String(on));
    };
    this.menus.get('view').panel.append(labels);
    if (localStorage.getItem('studio-tool-labels') === 'true')
      document.body.classList.add('studio-tool-labels');
    labels.setAttribute('aria-checked', String(document.body.classList.contains('studio-tool-labels')));
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('.studio-command-menu,.studio-preview-options')) this.closeMenus();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.closeMenus();
    });
    // F10, ou Alt apertado e solto sozinho, leva o foco ao primeiro menu, como nos programas do
    // Windows (UX-24). Alt segurado sobre a prévia continua sendo a prévia no jogo: quem trata a
    // tecla antes chama preventDefault, e aí o Alt não conta. Com um diálogo aberto, nada muda.
    let altAlone = false;
    const focusMenuBar = () => {
      if (document.querySelector('dialog:modal')) return false;
      menuBar.querySelector(':scope>.studio-command-menu>summary')?.focus();
      return true;
    };
    document.addEventListener('keydown', e => {
      altAlone =
        e.key === 'Alt' && !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey && !e.defaultPrevented;
      if (e.key === 'F10' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && focusMenuBar())
        e.preventDefault();
    });
    document.addEventListener('pointerdown', () => (altAlone = false), true);
    // Alt+Tab no Windows: o Alt apertado chega antes da troca de janela e o Alt solto chega na volta.
    // Perder o foco da janela esquece o Alt, ou voltar ao aplicativo focaria o menu Arquivo.
    window.addEventListener('blur', () => (altAlone = false));
    document.addEventListener('keyup', e => {
      if (e.key !== 'Alt' || !altAlone) return;
      altAlone = false;
      if (!e.target.closest?.('.monaco-editor,.cm-editor') && focusMenuBar()) e.preventDefault();
    });
    window.addEventListener('resize', () => {
      for (const row of this.menus.values()) if (row.menu.open) this.position(row.menu, row.panel);
      if (this.previewOptions.open) {
        this.previewSettings?.refresh();
        this.position(this.previewOptions, optionsPanel);
      }
    });
  }
  refreshContext(scene) {
    if (scene && this.contextScene === scene) return;
    this.contextScene = scene;
    this.inventory.hidden = !this.host.inventory.slots().length;
  }
}
