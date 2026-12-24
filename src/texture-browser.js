import { commandIcon } from './workspace-chrome.js';
import './texture-browser.css';
import { readableError } from './texture-failure.js';
import { appendTextureFolders, textureImageCard, updateTextureSelection } from './texture-folders.js';
const preferences = 'bedrock-textures-v1';
function saved() {
  try {
    return JSON.parse(localStorage.getItem(preferences)) || {};
  } catch {
    return {};
  }
}
export function textureReferences(data, reference, path = []) {
  const found = [];
  if (!data || typeof data !== 'object') return found;
  for (const [key, value] of Object.entries(data)) {
    const next = [...path, Array.isArray(data) ? Number(key) : key];
    if (key === 'texture' && value === reference) found.push(next);
    else if (value && typeof value === 'object') found.push(...textureReferences(value, reference, next));
  }
  return found;
}
export class TextureBrowser {
  constructor(assets, host = {}) {
    this.host = host;
    this.assets = assets;
    this.thumbnails = new Map();
    this.settings = saved();
  }
  remember(path) {
    this.settings.recent = [path, ...(this.settings.recent || []).filter(p => p !== path)].slice(0, 30);
    this.persist();
  }
  persist() {
    localStorage.setItem(preferences, JSON.stringify(this.settings));
  }
  stale(row) {
    return this.thumbnails.get(row.path)?.revision !== this.assets.fileRevision(row.path);
  }
  async thumbnail(row) {
    if (!this.stale(row)) return this.thumbnails.get(row.path).url;
    const img = await this.assets.load(row.reference);
    if (!img) return '';
    const c = document.createElement('canvas'),
      ratio = Math.min(1, 96 / img.naturalWidth, 96 / img.naturalHeight);
    c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL();
    this.thumbnails.delete(row.path);
    this.thumbnails.set(row.path, { revision: this.assets.fileRevision(row.path), url });
    while (this.thumbnails.size > 240) this.thumbnails.delete(this.thumbnails.keys().next().value);
    return url;
  }
  open({ reference = '', apply, occurrences = 1 }) {
    const d = document.createElement('dialog');
    d.className = 'texture-browser';
    d.setAttribute('aria-label', 'Seletor visual de texturas');
    const el = (tag, text) => {
        const n = document.createElement(tag);
        if (text) n.textContent = text;
        return n;
      },
      button = (label, run) => {
        const b = el('button', label);
        b.onclick = () =>
          Promise.resolve()
            .then(run)
            .catch(e => (status.textContent = readableError(e)));
        return b;
      };
    const title = el('h2', 'Texturas'),
      toolbar = el('div'),
      search = el('input'),
      source = el('select'),
      folder = el('select'),
      type = el('select'),
      list = el('div'),
      detail = el('section'),
      status = el('p'),
      manual = el('input'),
      suggestions = el('datalist'),
      current = el('img'),
      candidate = el('canvas'),
      info = el('pre'),
      count = el('p'),
      all = el('input');
    search.placeholder = 'Buscar nome, caminho ou origem';
    search.type = 'search';
    search.setAttribute('aria-label', 'Buscar texturas');
    source.setAttribute('aria-label', 'Fonte das texturas');
    folder.setAttribute('aria-label', 'Pasta das texturas');
    type.setAttribute('aria-label', 'Formato das texturas');
    manual.setAttribute('aria-label', 'Referência da textura');
    manual.value = reference;
    manual.setAttribute('list', 'texture-path-suggestions');
    suggestions.id = 'texture-path-suggestions';
    list.className = 'texture-grid';
    toolbar.className = 'texture-filters';
    detail.className = 'texture-detail';
    all.type = 'checkbox';
    all.setAttribute('aria-label', 'Substituir ocorrências no documento');
    const sourceByPath = new Map(
      [...this.assets.sources.values()].flatMap(s => s.files.map(f => [f.path, s])),
    );
    const filesByPath = new Map(this.assets.files.map(f => [f.path, f])),
      byPath = new Map();
    for (const [key, path] of this.assets.paths) {
      if (!byPath.has(path)) byPath.set(path, { reference: key, path, file: filesByPath.get(path) });
    }
    const rows = [...byPath.values()].filter(r => r.file),
      byRef = new Map(rows.map(r => [r.reference, r]));
    source.append(
      new Option('Todas as fontes', ''),
      new Option('Recentes', 'recent'),
      new Option('Favoritos', 'favorite'),
    );
    for (const s of this.assets.sources.values())
      source.append(
        new Option(
          (s.role === 'vanilla' ? 'Vanilla' : s.role === 'extra' ? 'Diretório adicional' : 'Projeto') +
            ' · ' +
            (s.label || s.root),
          s.id || s.root,
        ),
      );
    folder.append(new Option('Todas as pastas', ''));
    for (const name of [...new Set(rows.map(r => r.file.relative.split('/').slice(0, -1).join('/')))].sort())
      folder.append(new Option(name, name));
    type.append(new Option('Todos os formatos', ''));
    for (const ext of [...new Set(rows.map(r => r.path.split('.').at(-1).toLowerCase()))])
      type.append(new Option(ext.toUpperCase(), ext));
    const prefix = el('input');
    prefix.value = 'textures';
    prefix.setAttribute('aria-label', 'Prefixo da pasta importada');
    prefix.title = 'Prefixo JSON UI: textures ou textures/ui; deixe vazio para importar um pack completo';
    toolbar.append(
      search,
      source,
      folder,
      type,
      prefix,
      button('Importar pasta e subpastas', async () => {
        const result = await this.host.importSource?.(prefix.value);
        if (result) {
          const ref = manual.value;
          close();
          this.open({ reference: ref, apply, occurrences });
        }
      }),
    );
    const comparison = el('div');
    comparison.className = 'texture-comparison';
    const a = el('label', 'Atual'),
      b = el('label', 'Substituta');
    a.append(current);
    b.append(candidate);
    comparison.append(a, b);
    const zoom = el('input');
    zoom.type = 'range';
    zoom.min = 1;
    zoom.max = 8;
    zoom.value = 1;
    zoom.setAttribute('aria-label', 'Zoom da textura');
    let previewImage;
    const paint = () => {
      const img = previewImage;
      if (!img) {
        candidate.width = candidate.height = 1;
        return;
      }
      const scale = Math.min(
        2048 / Math.max(img.naturalWidth, img.naturalHeight),
        (128 / Math.max(img.naturalWidth, img.naturalHeight)) * Number(zoom.value),
      );
      candidate.width = Math.max(1, Math.round(img.naturalWidth * scale));
      candidate.height = Math.max(1, Math.round(img.naturalHeight * scale));
      candidate.style.width = candidate.width + 'px';
      const ctx = candidate.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, candidate.width, candidate.height);
      if (pixels.checked && scale >= 4) {
        ctx.strokeStyle = '#00ffff66';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= img.naturalWidth; x++) {
          ctx.moveTo(x * scale + 0.5, 0);
          ctx.lineTo(x * scale + 0.5, candidate.height);
        }
        for (let y = 0; y <= img.naturalHeight; y++) {
          ctx.moveTo(0, y * scale + 0.5);
          ctx.lineTo(candidate.width, y * scale + 0.5);
        }
        ctx.stroke();
      }
    };
    zoom.oninput = paint;
    const pixels = el('input');
    pixels.type = 'checkbox';
    pixels.setAttribute('aria-label', 'Grade de pixels');
    pixels.onchange = paint;
    let selected = null,
      shownRevision = null,
      currentRevision = null,
      sequence = 0;
    const inspect = ref => {
      updateTextureSelection(list, ref);
      manual.value = ref;
      selected = byRef.get(ref);
      return show(ref);
    };
    const show = async ref => {
      const token = ++sequence,
        row = byRef.get(ref);
      const image = await this.assets.load(ref);
      if (token !== sequence || !d.isConnected) return;
      shownRevision = row && this.assets.fileRevision(row.path);
      previewImage = image;
      paint();
      const metadata = this.assets.textureMetadata(ref);
      info.textContent = JSON.stringify(
        {
          referência: ref,
          arquivo: row?.path || this.assets.texturePath(ref) || 'não resolvido',
          origem: row?.file.role,
          dimensões: image ? [image.naturalWidth, image.naturalHeight] : null,
          UV: 'A seleção da imagem preserva uv e uv_size do controle.',
          metadados: metadata,
          estado: this.assets.imageStatus.get(ref),
        },
        null,
        2,
      );
      favorite.textContent = (this.settings.favorites || []).includes(ref)
        ? '★ Remover favorito'
        : '☆ Marcar favorito';
      status.textContent = image
        ? 'Transparência exibida sobre quadriculado.'
        : this.assets.imageStatus.get(ref)?.reason || 'Referência não resolvida: pode ser mantida no JSON.';
    };
    const favorite = button('☆ Marcar favorito', () => {
      const ref = manual.value,
        list = this.settings.favorites || [];
      this.settings.favorites = list.includes(ref) ? list.filter(x => x !== ref) : [...list, ref];
      this.persist();
      favorite.textContent = this.settings.favorites.includes(ref)
        ? '★ Remover favorito'
        : '☆ Marcar favorito';
    });
    let editReference;
    let limit = 72,
      observer,
      generation = 0;
    const more = button('Carregar mais 72', () => {
      limit += 72;
      refresh();
    });
    const refresh = () => {
      const token = ++generation;
      observer?.disconnect();
      list.replaceChildren();
      const query = search.value.toLowerCase().trim(),
        matches = rows.filter(r => {
          const f = r.file,
            s = sourceByPath.get(r.path);
          return (
            (!query || [r.reference, r.path, s?.label].join(' ').toLowerCase().includes(query)) &&
            (!folder.value || f.relative.startsWith(folder.value + '/')) &&
            (!type.value || r.path.toLowerCase().endsWith('.' + type.value)) &&
            (!source.value ||
              (source.value === 'recent'
                ? (this.settings.recent || []).includes(r.reference)
                : source.value === 'favorite'
                  ? (this.settings.favorites || []).includes(r.reference)
                  : s && (s.id || s.root) === source.value))
          );
        });
      const visible = appendTextureFolders(
        list,
        folder,
        () => {
          limit = 72;
          refresh();
        },
        matches,
        {
          searching: Boolean(query || type.value),
          source: source.value,
          indexedFiles: this.assets.sources.get(source.value)?.files || this.assets.files,
        },
      );
      count.textContent = `${list.dataset.directories} pastas · ${visible.length} texturas`;
      suggestions.replaceChildren(...matches.slice(0, 100).map(r => new Option(r.reference, r.reference)));
      observer = new IntersectionObserver(
        entries => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              observer.unobserve(entry.target);
              const row = entry.target._textureRow;
              this.thumbnail(row).then(url => {
                if (token === generation && entry.target.isConnected && url)
                  entry.target.querySelector('img').src = url;
              });
            }
        },
        { root: list, rootMargin: '100px' },
      );
      for (const row of visible.slice(0, limit)) {
        const cell = button(row.reference, () => inspect(row.reference)),
          img = el('img');
        img.alt = '';
        textureImageCard(cell, img, row.reference);
        cell.title = row.path + (this.host.editor ? ' · Duplo clique para editar a imagem' : '');
        cell._textureRow = row;
        if (this.host.editor) {
          const tile = el('div');
          tile.className = 'texture-tile';
          cell.ondblclick = () =>
            editReference(row.reference).catch(e => (status.textContent = readableError(e)));
          const editTile = button('Editar imagem · ' + row.reference, () => editReference(row.reference));
          editTile.title = editTile.ariaLabel = 'Editar imagem · ' + row.reference;
          editTile.className = 'texture-tile-edit';
          editTile.replaceChildren(commandIcon('brush'));
          tile.append(cell, editTile);
          list.append(tile);
        } else list.append(cell);
        observer.observe(cell);
      }
      updateTextureSelection(list, manual.value);
      more.hidden = visible.length <= limit;
    };
    source.addEventListener(
      'input',
      () => {
        folder.value = '';
      },
      { capture: true },
    );
    for (const field of [search, source, folder, type])
      field.oninput = () => {
        limit = 72;
        refresh();
      };
    manual.oninput = () => {
      const ref = manual.value;
      status.textContent = this.assets.texturePath(ref)
        ? 'Caminho disponível. Confirme para aplicar.'
        : 'Referência não resolvida; o valor será preservado se você aplicar.';
    };
    detail.append(
      comparison,
      el('label', 'Zoom'),
      zoom,
      el('label', 'Grade de pixels'),
      pixels,
      info,
      favorite,
      button('Inspecionar caminho digitado', () => inspect(manual.value)),
      button('Copiar caminho do arquivo', () =>
        navigator.clipboard.writeText(this.assets.texturePath(manual.value) || manual.value),
      ),
      button('Restaurar referência original', () => inspect(reference)),
    );
    if (this.host.external)
      detail.append(
        button('Abrir no editor externo', async () => {
          const result = await this.host.external(manual.value);
          if (result) status.textContent = result.message;
        }),
      );
    if (this.host.editor) {
      const derivedApply = apply
        ? async result => {
            await apply(result.texture, all.checked);
            this.remember(result.texture);
            close();
          }
        : undefined;
      editReference = ref => this.host.editor.open({ reference: ref, apply: derivedApply });
      const create = button('Nova textura', () =>
        this.host.editor.open({ create: true, apply: derivedApply }),
      );
      create.title = create.ariaLabel = 'Nova textura';
      create.replaceChildren(commandIcon('new'));
      const openImage = button('Abrir imagem para editar', async () => {
        await this.host.editor.open({ create: true });
        return this.host.editor.importImage();
      });
      openImage.title = openImage.ariaLabel = 'Abrir imagem para editar';
      openImage.replaceChildren(commandIcon('folder'));
      toolbar.append(openImage, create);
    }
    const body = el('div');
    body.className = 'texture-body';
    const gallery = el('section');
    gallery.append(count, list, more);
    body.append(gallery, detail);
    const choice = el(
      'label',
      'Substituir todas as ' + occurrences + ' ocorrências desta referência neste documento',
    );
    choice.prepend(all);
    choice.hidden = occurrences < 2;
    const showCurrent = () =>
      this.assets.load(reference).then(img => {
        if (!d.isConnected) return;
        if (img) current.src = img.src;
        else current.removeAttribute('src');
        currentRevision = this.assets.textureRevision(reference);
      });
    // Only what is on screen is redone, and the text in the reference field stays as it is.
    const followFiles = () => {
      const token = generation;
      for (const cell of list.querySelectorAll('button')) {
        const row = cell._textureRow;
        if (!row || !this.thumbnails.has(row.path) || !this.stale(row)) continue;
        void this.thumbnail(row).then(url => {
          if (token === generation && cell.isConnected && url) cell.querySelector('img').src = url;
        });
      }
      if (selected && shownRevision !== this.assets.fileRevision(selected.path))
        void show(selected.reference).catch(e => (status.textContent = readableError(e)));
      if (currentRevision !== this.assets.textureRevision(reference)) void showCurrent();
    };
    const stopFollowing = this.assets.onImageChange(followFiles);
    const close = () => {
      stopFollowing();
      observer?.disconnect();
      sequence++;
      generation++;
      d.close();
      d.remove();
    };
    d.addEventListener('cancel', close);
    d.append(
      title,
      toolbar,
      body,
      el('label', 'Caminho manual / referência JSON'),
      manual,
      suggestions,
      choice,
      status,
      Object.assign(
        button('Aplicar textura', async () => {
          await this.host.materialize?.(manual.value);
          await apply(manual.value, all.checked);
          this.remember(manual.value);
          close();
        }),
        { disabled: !apply },
      ),
      button('Cancelar', close),
    );
    document.body.append(d);
    d.showModal();
    refresh();
    void showCurrent();
    inspect(reference);
    return d;
  }
}
