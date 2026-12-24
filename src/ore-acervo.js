import { standaloneOreIcon } from './ore-icons-v4.js';

const filters = [
  ['Todos os arquivos', () => true],
  ['Ícones e glifos', row => /icon|glyph/i.test(row.path)],
  ['Sem duplicatas', (row, index) => row.first === index],
  ['9-slice', row => row.meta?.nineslice_size !== undefined],
  ['Com referência', row => row.uses.length > 0],
  ['Com variações', row => row.related.length > 1],
  ['Duplicados', (row, index) => row.first !== index],
  ['Até 16 × 16', row => row.w <= 16 && row.h <= 16],
];

const clean = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const relative = file =>
  file.relative
    .replaceAll('\\', '/')
    .replace(/^resource_pack\//i, '')
    .toLowerCase();
const texturePattern = /^textures\/.*\.(?:png|tga|jpe?g|webp)$/;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function action(label, run, className) {
  const button = node('button', label, className);
  button.type = 'button';
  button.addEventListener('click', run);
  return button;
}

function select(label, options) {
  const field = node('select');
  field.ariaLabel = label;
  for (const [index, option] of options.entries()) field.add(new Option(option, String(index)));
  return field;
}

function sourceFiles(sources, pattern) {
  const files = new Map();
  for (const source of sources) {
    for (const file of source.files || []) {
      if (!file.relative) continue;
      const key = relative(file);
      if (pattern.test(key)) files.set(key, file);
    }
  }
  return files;
}

function vanillaFiles(host, pattern) {
  const sources = [...(host.assets?.sources?.values() || [])].filter(source => source.role === 'vanilla');
  return sourceFiles(sources, pattern);
}

function textureFile(files, name) {
  for (const extension of ['png', 'tga', 'jpg', 'jpeg']) {
    const file = files.get('textures/ui/' + name.toLowerCase() + '.' + extension);
    if (file) return file;
  }
  return undefined;
}

export function homeArtwork(host) {
  const artwork = node('span', '', 'ore-home-artwork');
  artwork.setAttribute('aria-hidden', 'true');
  const names = ['icon_book_writable', 'icon_crafting', 'icon_iron_pickaxe'];
  const images = names.map(() => {
    const image = node('img');
    image.alt = '';
    artwork.append(image);
    return image;
  });
  let previous;
  const refresh = () => {
    if (!artwork.isConnected || artwork.closest('[hidden]')) return;
    const available = vanillaFiles(host, /^textures\/ui\/icon_(?:book_writable|crafting|iron_pickaxe)\./);
    const files = names.map(name => textureFile(available, name));
    const signature = files.map(file => file?.path || '').join('\n');
    if (signature === previous) return;
    previous = signature;
    for (const [index, file] of files.entries()) {
      const image = images[index];
      image.removeAttribute('src');
      if (file)
        Promise.resolve(window.studio.image(file.path))
          .then(data => {
            if (data && previous === signature) image.src = data;
          })
          .catch(() => {});
    }
  };
  new MutationObserver(refresh).observe(document.getElementById('workspace-home'), {
    attributes: true,
    attributeFilter: ['hidden'],
  });
  const source = document.getElementById('files');
  if (source) new MutationObserver(refresh).observe(source, { childList: true });
  queueMicrotask(refresh);
  return artwork;
}

export function installOreAcervo(host, { icons }) {
  let catalogue;
  let active;
  const open = async event => {
    if (active) return;
    const opener = event?.currentTarget || document.activeElement;
    const dialog = node('dialog', '', 'ore-acervo');
    active = dialog;
    dialog.ariaLabel = 'Acervo Bedrock';
    const header = node('header');
    const home = action('Início', () => {
      dialog.close();
      host.workspaceHome.open();
    });
    home.prepend(standaloneOreIcon('home'));
    const headerTools = node('div');
    const iconButton = action('Ícones', icons);
    iconButton.prepend(standaloneOreIcon('grid'));
    headerTools.append(
      iconButton,
      action('Fechar', () => dialog.close()),
    );
    header.append(home, node('h1', 'Acervo Bedrock'), headerTools);
    const textures = vanillaFiles(host, texturePattern);

    const tools = node('div', '', 'ore-acervo-tools');
    const browse = node('section', '', 'ore-acervo-browse');
    const status = node('p', 'Carregando o índice do V5…');
    status.role = 'status';
    const caption = node('div', '', 'ore-acervo-count');
    caption.append(status, node('small', 'Bedrock Samples · usos no JSON de origem'));
    const grid = node('div', '', 'ore-acervo-grid');
    const folders = node('nav', '', 'ore-acervo-folders');
    folders.ariaLabel = 'Pastas de texturas';
    folders.hidden = true;
    const more = action('Mostrar mais', () => batch());
    more.hidden = true;
    const empty = node('p', 'Nenhum resultado. Ajuste a busca ou os filtros.', 'ore-acervo-empty');
    empty.hidden = true;
    browse.append(folders, caption, grid, empty, more);
    const footer = node('footer');
    dialog.append(header, tools, browse, footer);
    document.body.append(dialog);

    const thumbnailFiles = new WeakMap();
    const pendingImages = [];
    let imagesInFlight = 0;
    function loadNext() {
      while (imagesInFlight < 6 && pendingImages.length) {
        const image = pendingImages.shift();
        if (!image.isConnected) continue;
        const file = thumbnailFiles.get(image);
        imagesInFlight += 1;
        Promise.resolve(window.studio.image(file.path))
          .then(data => {
            if (data && image.isConnected) image.src = data;
          })
          .catch(() => {})
          .finally(() => {
            imagesInFlight -= 1;
            loadNext();
          });
      }
    }
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          pendingImages.push(entry.target);
        }
        loadNext();
      },
      { root: browse, rootMargin: '120px' },
    );
    dialog.addEventListener(
      'close',
      () => {
        observer.disconnect();
        pendingImages.length = 0;
        dialog.remove();
        active = null;
        if (
          opener?.isConnected &&
          opener.getClientRects().length &&
          !document.querySelector('dialog[open]')
        ) {
          opener.focus({ preventScroll: true });
        }
      },
      { once: true },
    );
    dialog.showModal();

    let data;
    try {
      catalogue ||= fetch(new URL('./ore-acervo-v5-data.json', import.meta.url))
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .catch(error => {
          catalogue = null;
          throw error;
        });
      data = await catalogue;
    } catch (error) {
      status.textContent = 'Falha ao ler o índice do V5. ' + error.message;
      return;
    }
    if (!dialog.open) return;

    const names = [...new Set(data.entries.map(row => row.cat))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const category = select('Categoria', ['Todas as categorias', ...names]);
    const filter = select(
      'Filtro',
      filters.map(([label]) => label),
    );
    filter.value = '1';
    const search = node('input');
    search.type = 'search';
    search.placeholder = search.ariaLabel = 'Buscar caminho ou arquivo JSON';
    const sources = [...(host.assets?.sources?.values() || [])].filter(source =>
      ['project', 'archive', 'extra'].includes(source.role),
    );
    const sourceSelect = select('Fonte de texturas', [
      'Biblioteca vanilla',
      ...sources.map((source, index) => source.label || 'Pack ' + (index + 1)),
    ]);
    sourceSelect.hidden = true;
    const folderToggle = action('Pastas', () => {
      folderMode = !folderMode;
      folderToggle.setAttribute('aria-pressed', String(folderMode));
      folders.hidden = sourceSelect.hidden = !folderMode;
      category.hidden = filter.hidden = folderMode;
      render();
    });
    folderToggle.setAttribute('aria-pressed', 'false');
    let folderMode = false;
    let folder = 'textures';
    let folderTiles = [];
    let entries;
    let currentSource;
    const installed = new Map(data.entries.map(row => [textureFile(textures, row.path)?.path, row]));
    function folderEntries() {
      if (entries && sourceSelect.value === currentSource) return entries;
      const selected = sources[Number(sourceSelect.value) - 1];
      const indexed = selected ? sourceFiles([selected], texturePattern) : textures;
      currentSource = sourceSelect.value;
      entries = [...indexed].map(([reference, file]) => {
        const known = !selected && installed.get(file.path);
        return {
          ...known,
          path: reference.slice(reference.lastIndexOf('/') + 1),
          directory: reference.slice(0, reference.lastIndexOf('/')),
          reference,
          file,
          uses: known?.uses || [],
          related: known?.related || [],
          states: known?.states || [],
          meta: known?.meta ?? null,
        };
      });
      return entries;
    }
    const json = action('Índice JSON', async () => {
      const body = JSON.stringify(data, null, 2);
      if (window.studio.platform !== 'browser' && window.studio.save) {
        try {
          const saved = await window.studio.save({ hint: 'acervo-bedrock-v5.json', text: body, copy: true });
          if (saved) status.textContent = 'Índice JSON salvo.';
          return;
        } catch (error) {
          status.textContent = 'Não foi possível exportar o índice. ' + error.message;
          return;
        }
      }
      const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      const download = node('a');
      download.href = url;
      download.download = 'acervo-bedrock-v5.json';
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    function subdialog(title) {
      const panel = node('dialog', '', 'ore-acervo-detail');
      panel.ariaLabel = title;
      const bar = node('header');
      bar.append(
        node('h2', title),
        action('Fechar', () => panel.close()),
      );
      panel.append(bar);
      document.body.append(panel);
      panel.addEventListener('close', () => panel.remove(), { once: true });
      return panel;
    }

    const actions = action(
      'Ações de referência',
      () => {
        const panel = subdialog('Ações e referências');
        const list = node('div', '', 'ore-acervo-actions');
        for (const [path, label, description] of data.actions) {
          const row = node('section');
          const use = action(label, () => {
            panel.close();
            if (folderMode) folderToggle.click();
            search.value = path;
            category.value = filter.value = '0';
            render();
            search.focus();
          });
          row.append(use, node('p', description));
          list.append(row);
        }
        panel.append(list);
        panel.showModal();
      },
      'primary',
    );

    tools.append(search, category, filter, sourceSelect, folderToggle, actions, json);
    if (!textures.size) {
      const install = action('Configurar biblioteca vanilla', () => {
        dialog.close();
        host.workspaceHome.host.installVanilla();
      });
      tools.append(install);
    }
    const count = new Intl.NumberFormat(document.documentElement.lang || 'pt-BR');
    footer.append(
      node(
        'span',
        [
          count.format(data.entries.length) + ' caminhos',
          count.format(new Set(data.entries.map(row => row.first)).size) + ' conteúdos distintos',
          count.format(data.entries.filter(filters[3][1]).length) + ' com 9-slice',
        ].join(' · '),
      ),
      node(
        'small',
        textures.size
          ? 'Biblioteca vanilla local'
          : 'Índice offline · instale a biblioteca para ver as imagens',
      ),
    );

    function preview(row) {
      const holder = node('span', '', 'ore-acervo-thumb');
      const file = row.file || textureFile(textures, row.path);
      if (!file) {
        holder.append(node('small', 'Textura indisponível'));
        return holder;
      }
      const image = node('img');
      image.alt = '';
      const ratio = 64 / Math.max(row.w || 64, row.h || 64, 1);
      image.style.width = Math.max(1, Math.round((row.w || 64) * ratio)) + 'px';
      image.style.height = Math.max(1, Math.round((row.h || 64) * ratio)) + 'px';
      thumbnailFiles.set(image, file);
      holder.append(image);
      return holder;
    }

    function detail(row) {
      const panel = subdialog(row.path);
      const title = node('p', row.reference || 'textures/ui/' + row.path);
      title.className = 'ore-acervo-path';
      const image = preview(row);
      const picture = image.querySelector('img');
      const dimensions = node('p', row.w ? (row.cat ? row.cat + ' · ' : '') + row.w + ' × ' + row.h : '');
      if (picture) {
        const file = thumbnailFiles.get(picture);
        if (!row.w)
          picture.addEventListener(
            'load',
            () => {
              dimensions.textContent = picture.naturalWidth + ' × ' + picture.naturalHeight;
            },
            { once: true },
          );
        Promise.resolve(window.studio.image(file.path))
          .then(url => {
            if (url) picture.src = url;
          })
          .catch(() => {});
      }
      panel.append(image, title, dimensions);
      if (row.states.length) panel.append(node('p', row.states.join(' · ')));
      if (row.meta !== null) panel.append(node('pre', JSON.stringify(row.meta, null, 2)));
      const files = vanillaFiles(host, /^ui\/.*\.jsonc?$/);
      const sources = node('ul');
      for (const [reference, line] of row.uses) {
        const item = node('li');
        const file = files.get('ui/' + reference.toLowerCase());
        if (file) {
          item.append(
            action(reference + ' · linha ' + line, async () => {
              try {
                const value = await window.studio.read(file.path);
                panel.close();
                dialog.close();
                host.workspaceHome.close();
                await host.prepareOpen(() => host.addDocument(value));
              } catch (error) {
                item.append(node('p', error.message));
              }
            }),
          );
        } else item.textContent = reference + ' · linha ' + line;
        sources.append(item);
      }
      if (row.uses.length) panel.append(node('h3', 'Referências no JSON'), sources);
      if (row.related.length > 1) {
        const related = node('div', '', 'ore-acervo-related');
        for (const index of row.related) {
          const variant = data.entries[index];
          if (!variant || variant === row) continue;
          related.append(
            action(variant.path, () => {
              panel.close();
              detail(variant);
            }),
          );
        }
        panel.append(node('h3', 'Variações'), related);
      }
      panel.showModal();
    }

    let matches = [];
    let shown = 0;
    function batch() {
      const fragment = document.createDocumentFragment();
      for (const row of matches.slice(shown, shown + 84)) {
        const tile = action('', () => detail(row), 'ore-acervo-card');
        tile.title = row.reference || row.path;
        tile.tabIndex = fragment.childElementCount + shown + folderTiles.length ? -1 : 0;
        const content = node('span', '', 'ore-acervo-card-content');
        content.append(
          preview(row),
          node('span', row.path, 'ore-acervo-card-name'),
          node('small', row.w ? row.w + ' × ' + row.h + ' · ' + row.uses.length + ' usos' : 'Textura'),
        );
        tile.append(content);
        const image = tile.querySelector('img');
        if (image) observer.observe(image);
        fragment.append(tile);
      }
      grid.append(fragment);
      shown = grid.childElementCount - folderTiles.length;
      more.hidden = shown >= matches.length;
      more.textContent = 'Mostrar mais · ' + shown + ' / ' + matches.length;
    }

    grid.addEventListener('focusin', ({ target }) => {
      if (!target.matches('.ore-acervo-card')) return;
      const previous = grid.querySelector('[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      target.tabIndex = 0;
    });
    grid.addEventListener('keydown', event => {
      const cells = [...grid.children];
      const index = cells.indexOf(event.target);
      if (index < 0) return;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const next = {
        ArrowLeft: index - 1,
        ArrowRight: index + 1,
        ArrowUp: index - columns,
        ArrowDown: index + columns,
        Home: 0,
        End: cells.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      cells[Math.min(cells.length - 1, Math.max(0, next))].focus();
    });

    function render() {
      const query = clean(search.value.trim());
      const match = filters[Number(filter.value)][1];
      const group = names[Number(category.value) - 1];
      folderTiles = [];
      matches = folderMode
        ? renderFolder(query)
        : data.entries.filter(
            (row, index) =>
              (!group || row.cat === group) &&
              match(row, index) &&
              (!query || clean([row.path, ...row.uses.map(([name]) => name)].join(' ')).includes(query)),
          );
      observer.disconnect();
      pendingImages.length = 0;
      grid.replaceChildren();
      grid.append(...folderTiles);
      browse.scrollTop = 0;
      shown = 0;
      empty.hidden = matches.length > 0 || folderTiles.length > 0;
      status.textContent = folderMode
        ? count.format(matches.length) + ' texturas'
        : count.format(matches.length) +
          ' caminhos / ' +
          count.format(new Set(matches.map(row => row.first)).size) +
          ' únicos';
      batch();
    }

    function renderFolder(query) {
      const entries = folderEntries();
      const childFolders = new Set();
      const rows = [];
      for (const row of entries) {
        if (row.directory !== folder && !row.directory.startsWith(folder + '/')) continue;
        if (row.directory !== folder) childFolders.add(row.directory.slice(folder.length + 1).split('/')[0]);
        if (query ? clean(row.reference).includes(query) : folder === 'textures' || row.directory === folder)
          rows.push(row);
      }
      const path = node('div', '', 'ore-acervo-breadcrumb');
      const parts = folder.split('/');
      const open = (label, next) =>
        action(label, () => {
          folder = next;
          render();
          folders.querySelector('[aria-current]')?.focus();
        });
      parts.forEach((part, index) => {
        const button = open(index ? part : 'Texturas', parts.slice(0, index + 1).join('/'));
        if (index === parts.length - 1) button.setAttribute('aria-current', 'location');
        path.append(button);
      });
      for (const child of [...childFolders].sort()) {
        const button = open(child, folder + '/' + child);
        button.className = 'ore-acervo-card ore-acervo-folder';
        const content = node('span', '', 'ore-acervo-card-content');
        const preview = node('span', '', 'ore-acervo-thumb');
        preview.append(standaloneOreIcon('folder'));
        content.append(preview, node('span', child, 'ore-acervo-card-name'), node('small', 'Pasta'));
        button.replaceChildren(content);
        button.tabIndex = folderTiles.length ? -1 : 0;
        folderTiles.push(button);
      }
      folders.replaceChildren(path);
      return rows.sort((a, b) => a.reference.localeCompare(b.reference));
    }

    search.addEventListener('input', render);
    sourceSelect.addEventListener('change', () => {
      folder = 'textures';
      render();
    });
    filter.addEventListener('change', render);
    category.addEventListener('change', render);
    render();
  };

  const command = action('Acervo Bedrock', open);
  command.id = 'ore-acervo-open';
  command.role = 'menuitem';
  host.workspaceChrome?.menus.get('resources')?.panel.append(command);
  return open;
}
