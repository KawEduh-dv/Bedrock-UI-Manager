import { commandIcon } from './workspace-chrome.js';
const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
export class WorkspaceHome {
  constructor(host) {
    this.host = host;
    this.rows = [];
    this.generation = 0;
    this.mount();
  }
  button(label, icon, run) {
    const b = node('button');
    b.type = 'button';
    b.append(commandIcon(icon), node('span', label));
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => (this.status.textContent = e.message));
    return b;
  }
  action(id) {
    this.close();
    document.getElementById(id)?.click();
  }
  mount() {
    this.root = node('section');
    this.root.id = 'workspace-home';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Início do Manager');
    const header = node('div');
    header.className = 'studio-home-header';
    header.append(
      node('div', 'BEDROCK UI MANAGER'),
      this.button('Voltar ao editor', 'undo', () => this.close()),
    );
    const main = node('div');
    main.className = 'studio-home-content';
    const intro = node('div');
    intro.className = 'studio-home-intro';
    intro.append(
      node('h1', 'Seu próximo projeto começa aqui.'),
      node('p', 'Crie um pack, abra um que já existe ou retome um arquivo recente.'),
    );
    const actions = node('section');
    actions.className = 'studio-home-actions';
    actions.append(
      node('h2', 'Criar e abrir'),
      this.button('Novo pack', 'folder', () => this.action('new-pack')),
      this.button('UI vazia', 'new', () => this.action('new')),
      this.button('Action Form por título', 'button', () => this.action('new-action-form')),
      this.button('Abrir arquivo', 'open', () => this.action('open')),
      this.button('Abrir pack', 'open', () => this.action('folder')),
    );
    for (const button of [
      this.button('Abrir ZIP / MCPACK / MCADDON', 'open', () => this.action('archive')),
      this.button('UIs vanilla', 'grid', () => this.openVanilla()),
    ]) {
      button.classList.add('studio-home-action-wide');
      actions.append(button);
    }
    const resources = node('section');
    resources.className = 'studio-home-actions';
    resources.append(
      node('h2', 'Recursos e aprendizado'),
      this.button('Recursos vanilla', 'settings', () => this.action('resources')),
      this.button('Texturas', 'image', () => this.action('texture-library')),
      this.button('Central de Aprendizado', 'simulate', () => {
        this.close();
        this.host.learning();
      }),
    );
    const recent = node('section');
    recent.className = 'studio-home-recent';
    const tools = node('div');
    tools.className = 'studio-home-recent-tools';
    this.search = node('input');
    this.search.type = 'search';
    this.search.placeholder = 'Buscar recentes';
    this.search.setAttribute('aria-label', 'Buscar recentes');
    this.search.oninput = () => this.renderRows();
    const toggle = this.button('Alternar lista e grade', 'inventory', () => {
      this.root.classList.toggle('studio-home-list');
      localStorage.setItem('studio-home-list', String(this.root.classList.contains('studio-home-list')));
    });
    tools.append(node('h2', 'Recentes'), this.search, toggle);
    this.list = node('div');
    this.list.className = 'studio-home-cards';
    this.status = node('p');
    this.status.setAttribute('role', 'status');
    recent.append(tools, this.list, this.status);
    const shortcuts = node('div');
    shortcuts.className = 'studio-home-shortcuts';
    shortcuts.append(actions, resources);
    main.append(intro, shortcuts, recent);
    this.root.append(header, main);
    document.body.append(this.root);
    if (localStorage.getItem('studio-home-list') === 'true') this.root.classList.add('studio-home-list');
    const home = this.button('Início', 'open', () => {
      this.host.chrome.closeMenus();
      return this.open();
    });
    home.id = 'workspace-home-open';
    home.setAttribute('role', 'menuitem');
    this.host.chrome.menus.get('file').panel.prepend(home);
  }
  async open() {
    const generation = ++this.generation;
    this.previous = document.activeElement;
    this.root.hidden = false;
    this.root.scrollTop = 0;
    if (matchMedia('(max-width: 800px)').matches) {
      this.root.querySelector('.studio-home-header button')?.focus({ preventScroll: true });
    } else this.search.focus({ preventScroll: true });
    this.status.textContent = 'Carregando recentes…';
    try {
      this.rows = await this.host.recents();
      if (generation !== this.generation) return;
      this.status.textContent = '';
      this.renderRows();
    } catch (error) {
      if (generation === this.generation) this.status.textContent = error.message;
    }
  }
  close() {
    this.generation++;
    this.root.hidden = true;
    this.previous?.isConnected && this.previous.focus();
  }
  openVanilla() {
    const files = this.host.vanillaFiles?.() || [];
    if (!files.length) {
      this.close();
      return this.host.installVanilla?.();
    }
    const dialog = node('dialog');
    dialog.className = 'studio-tool home-vanilla-browser';
    dialog.ariaLabel = 'UIs vanilla';
    const search = node('input'),
      list = node('div'),
      status = node('p'),
      tools = node('div');
    search.type = 'search';
    search.placeholder = search.ariaLabel = 'Buscar UI vanilla';
    status.setAttribute('role', 'status');
    let page = 0;
    const render = () => {
      const query = search.value.toLocaleLowerCase(),
        rows = files.filter(file => (file.relative + ' ' + file.library).toLocaleLowerCase().includes(query));
      list.replaceChildren();
      status.textContent = rows.length + ' arquivos · fontes dos Samples · referências protegidas';
      for (const file of rows.slice(page * 60, (page + 1) * 60)) {
        const button = this.button(file.relative, 'file', async () => {
          try {
            await this.host.openVanilla(file);
            dialog.close();
            this.close();
          } catch (error) {
            status.textContent = error.message;
          }
        });
        button.title = file.path;
        const source = node('small', file.library);
        source.setAttribute('data-user-content', 'true');
        button.append(source);
        list.append(button);
      }
      previous.disabled = page === 0;
      next.disabled = (page + 1) * 60 >= rows.length;
    };
    const previous = this.button('Anterior', 'previous', () => {
        page = Math.max(0, page - 1);
        render();
      }),
      next = this.button('Próxima', 'next', () => {
        page++;
        render();
      });
    search.oninput = () => {
      page = 0;
      render();
    };
    tools.append(
      previous,
      next,
      this.button('Gerenciar Samples', 'settings', () => {
        dialog.close();
        this.close();
        this.host.installVanilla?.();
      }),
      this.button('Fechar', 'close', () => dialog.close()),
    );
    dialog.append(node('h2', 'UIs vanilla'), search, status, list, tools);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    render();
    dialog.showModal();
    search.focus();
  }
  async remove(row) {
    try {
      this.rows = await this.host.removeRecent(row.path);
      this.status.textContent = '';
      this.renderRows();
    } catch (error) {
      this.status.textContent = error.message;
    }
  }
  renderRows() {
    const search = this.search.value.toLocaleLowerCase(),
      rows = this.rows.filter(r =>
        (
          r.path +
          ' ' +
          r.name +
          ' ' +
          (r.pack?.name || '') +
          ' ' +
          Object.values(r.pack?.names || {}).join(' ')
        )
          .toLocaleLowerCase()
          .includes(search),
      );
    this.list.replaceChildren();
    for (const row of rows) {
      const card = node('button');
      card.type = 'button';
      card.className = 'studio-home-card';
      card.setAttribute('data-user-content', 'true');
      card.title = row.path;
      const thumbnail = node('img');
      thumbnail.className = 'studio-recent-thumbnail';
      thumbnail.alt = '';
      if (/^data:image\/webp;base64,/.test(row.thumbnail || '')) thumbnail.src = row.thumbnail;
      card.append(
        thumbnail.src ? thumbnail : commandIcon('format'),
        node('strong', row.name),
        node('small', row.path),
        node('time', row.opened ? new Date(row.opened).toLocaleString() : ''),
      );
      if (row.pack) {
        const pack = node('span');
        pack.className = 'studio-recent-pack';
        const lang = (this.host.locale?.() || 'pt_BR').replace('-', '_'),
          name = row.pack.names?.[lang] || row.pack.names?.en_US || row.pack.name;
        if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(row.pack.icon || '')) {
          const icon = node('img');
          icon.src = row.pack.icon;
          icon.alt = '';
          pack.append(icon);
        } else pack.append(commandIcon('folder'));
        const caption = node('span', name);
        caption.title = name;
        pack.append(caption);
        card.append(pack);
      }
      card.onclick = async () => {
        card.disabled = true;
        try {
          await this.host.open(row.path);
          this.close();
        } catch (error) {
          this.status.textContent = error.message;
        } finally {
          card.disabled = false;
        }
      };
      const entry = node('div'),
        remove = node('button', '✕');
      entry.className = 'studio-home-entry';
      remove.type = 'button';
      remove.className = 'studio-home-remove';
      remove.title = 'Remover da lista';
      remove.setAttribute('aria-label', 'Remover da lista');
      remove.onclick = () => this.remove(row);
      entry.append(card, remove);
      this.list.append(entry);
    }
    if (!rows.length)
      this.list.append(
        node('p', this.rows.length ? 'Nenhum resultado.' : 'Os arquivos abertos e salvos aparecerão aqui.'),
      );
  }
}
