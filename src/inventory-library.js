import './inventory-library.css';
export class InventoryLibrary {
  constructor(tools) {
    this.tools = tools;
  }
  close() {
    this.cancel();
    this.controller?.abort();
    this.panel?.remove();
    this.panel = null;
  }
  cancel() {
    this.ghost?.remove();
    this.ghost = null;
    this.gesture = null;
    this.tools.hover = null;
    this.tools.pointerClient = null;
  }
  open() {
    this.close();
    const h = this.tools.host,
      owner = h.doc();
    if (!this.tools.slots().length) throw Error('Nenhum slot com coleção disponível nesta raiz.');
    this.owner = owner;
    this.controller = new AbortController();
    const el = (tag, text) => {
        const n = document.createElement(tag);
        if (text) n.textContent = text;
        return n;
      },
      panel = (this.panel = el('aside'));
    panel.className = 'inventory-library';
    panel.setAttribute('aria-label', 'Biblioteca lateral de itens');
    const header = el('div'),
      title = el('strong', 'Itens de teste'),
      close = el('button', '×');
    header.className = 'inventory-library-heading';
    close.type = 'button';
    close.title = 'Fechar biblioteca de itens';
    close.setAttribute('aria-label', close.title);
    close.onclick = () => {
      this.close();
      h.change();
      h.preview.canvas.focus();
    };
    const settings = el('details'),
      summary = el('summary', '⋯'),
      technical = el('input'),
      technicalLabel = el('label', 'Mostrar texturas técnicas');
    summary.title = 'Opções da biblioteca';
    settings.className = 'inventory-library-settings';
    technical.type = 'checkbox';
    technical.setAttribute('aria-label', 'Mostrar texturas técnicas');
    technicalLabel.prepend(technical);
    settings.append(summary, technicalLabel);
    header.append(title, settings, close);
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Buscar item';
    search.setAttribute('aria-label', 'Buscar na biblioteca de itens');
    const count = el('input');
    count.type = 'number';
    count.min = 1;
    count.max = 999;
    count.value = '1';
    count.setAttribute('aria-label', 'Quantidade ao arrastar');
    const filters = el('div');
    filters.className = 'inventory-library-filters';
    filters.append(search, count);
    const hint = el('p', 'Arraste um item até um slot. Altera somente a simulação.'),
      list = el('div'),
      status = el('p'),
      more = el('button', 'Carregar mais itens');
    list.className = 'inventory-item-gallery';
    list.setAttribute('data-user-content', '');
    list.setAttribute('aria-label', 'Itens disponíveis para arrastar');
    status.setAttribute('role', 'status');
    more.type = 'button';
    let limit = 72,
      generation = 0;
    const refresh = () => {
      const token = ++generation,
        catalog = h.catalog(),
        query = search.value.toLocaleLowerCase(),
        declared = new Set([
          ...(h.preview.assets.itemDefinitions || []).map(d => d.value.description?.identifier),
          ...Object.keys(h.preview.assets.textureMetadata('textures/item_texture')?.texture_data || {}),
          ...Object.keys(h.preview.assets.textureMetadata('textures/terrain_texture')?.texture_data || {}),
        ]),
        matches = catalog.filter(
          item =>
            (technical.checked || declared.has(item.id)) &&
            (item.id + ' ' + item.label).toLocaleLowerCase().includes(query),
        );
      list.replaceChildren();
      more.hidden = matches.length <= limit;
      for (const item of matches.slice(0, limit)) {
        const cell = el('button'),
          img = el('img'),
          label = el('span', item.label);
        cell.type = 'button';
        cell.title = item.label + ' · ' + item.id + (item.unresolvedIcon ? ' · Textura não resolvida' : '');
        cell.dataset.itemId = item.id;
        img.alt = '';
        cell.append(img, label);
        cell.style.touchAction = 'none';
        cell.onpointerdown = event => {
          if (event.button !== 0 || h.doc() !== owner) return;
          event.preventDefault();
          event.stopPropagation();
          this.cancel();
          this.gesture = {
            owner,
            item: { ...item, count: Math.max(1, Math.min(999, Number(count.value) || 1)) },
            pointer: event.pointerId,
          };
          cell.setPointerCapture(event.pointerId);
          const ghost = (this.ghost = el('div'));
          ghost.className = 'inventory-library-ghost';
          if (img.src) {
            const icon = el('img');
            icon.src = img.src;
            ghost.append(icon);
          } else ghost.textContent = item.label;
          document.body.append(ghost);
          move(event);
        };
        const move = event => {
          if (!this.gesture) return;
          if (h.doc() !== owner) {
            this.close();
            return;
          }
          this.ghost.style.transform =
            'translate(' + (event.clientX + 12) + 'px,' + (event.clientY + 12) + 'px)';
          this.tools.pointerClient = { x: event.clientX, y: event.clientY };
          this.tools.hover = this.tools.hit(h.preview.point(event));
          h.change();
        };
        cell.onpointermove = move;
        cell.onpointerup = event => {
          if (!this.gesture || event.pointerId !== this.gesture.pointer) return;
          const target = this.tools.hit(h.preview.point(event)),
            gesture = this.gesture;
          this.cancel();
          if (target && h.doc() === gesture.owner) {
            const prior = h.state.get(owner, target.collection, target.index);
            if (prior?.locked) status.textContent = 'Este item de cenário está bloqueado.';
            else {
              h.state.set(owner, target.collection, target.index, gesture.item);
              this.tools.pointerClient = { x: event.clientX, y: event.clientY };
              this.tools.hover = target;
              status.textContent = 'Item colocado na simulação.';
            }
          } else status.textContent = 'Solte sobre um slot com coleção identificada.';
          h.change();
        };
        cell.onpointercancel = () => {
          this.cancel();
          h.change();
        };
        cell.onlostpointercapture = () => {
          if (this.gesture) {
            this.cancel();
            h.change();
          }
        };
        list.append(cell);
        if (item.texture)
          h.preview.assets.load(item.texture).then(image => {
            if (token === generation && cell.isConnected && image) img.src = image.src;
          });
      }
    };
    technical.onchange = () => {
      this.cancel();
      limit = 72;
      refresh();
    };
    search.oninput = () => {
      this.cancel();
      limit = 72;
      refresh();
    };
    more.onclick = () => {
      limit += 72;
      refresh();
    };
    panel.append(header, filters, hint, list, status, more);
    (
      document.querySelector('.studio-canvas-workspace') || h.preview.canvas.parentElement.parentElement
    ).append(panel);
    document.addEventListener(
      'keydown',
      event => {
        if (event.key === 'Escape' && this.gesture) {
          event.preventDefault();
          this.cancel();
          h.change();
        }
      },
      { signal: this.controller.signal },
    );
    refresh();
    search.focus();
    return panel;
  }
}
