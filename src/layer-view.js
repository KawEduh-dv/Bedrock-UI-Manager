import { Preview } from './renderer.js';
import { commandIcon } from './workspace-chrome.js';
import { drawingRect, contains } from './geometry.js';
import { layerPlanes, layerMatrix, projectLayer, unprojectLayer, layerVisible } from './layer-view-model.js';
import './layer-view.css';
const PAGE = 12,
  ROW = 34;
const element = (tag, cls) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
};
export class LayerView {
  constructor(host) {
    this.host = host;
    this.metrics = { paints: 0, snapshots: 0, cached: 0, cacheBytes: 0 };
  }
  open() {
    if (this.dialog?.isConnected) {
      this.dialog.focus();
      return;
    }
    this.restore = this.host.prepare?.();
    this.includeHidden = false;
    this.invertX = this.host.settings?.values.layerInvertX ?? true;
    this.invertY = this.host.settings?.values.layerInvertY ?? true;
    const t = text => this.host.translate?.(text) || text;
    this.t = t;
    this.yaw = -0.55;
    this.pitch = 0.8;
    this.gap = 35;
    this.zoom = 1;
    this.page = 0;
    this.cache = new Map();
    this.selected = this.host.selected?.()?.key;
    this.abort = new AbortController();
    const d = element('dialog', 'layer-view');
    this.dialog = d;
    d.setAttribute('aria-label', t('Camadas 3D'));
    const header = element('div', 'layer-view-header'),
      title = element('strong');
    title.textContent = t('Camadas 3D');
    const note = element('span');
    note.textContent = t('Ordem do preview · não altera o JSON');
    header.append(title, note);
    this.iconButton = (label, icon, action) => {
      const b = element('button');
      b.type = 'button';
      b.title = t(label);
      b.setAttribute('aria-label', t(label));
      b.append(commandIcon(icon));
      b.onclick = action;
      return b;
    };
    header.append(
      this.iconButton('Atualizar camadas', 'refresh', () => this.refresh()),
      this.iconButton('Ajustar enquadramento', 'fit', () => {
        this.yaw = -0.55;
        this.pitch = 0.8;
        this.zoom = 1;
        this.paint();
      }),
      this.iconButton('Fechar', 'close', () => this.close()),
    );
    const toolbar = element('div', 'layer-view-toolbar');
    this.mode = element('select');
    this.mode.setAttribute('aria-label', t('Separação das camadas'));
    this.mode.append(new Option(t('Por camada'), 'layer'), new Option(t('Por controle'), 'element'));
    this.mode.onchange = () => {
      this.page = 0;
      this.rebuild();
    };
    const hiddenLabel = element('label'),
      hidden = element('input');
    hidden.type = 'checkbox';
    hidden.setAttribute('aria-label', t('Mostrar ocultos'));
    hiddenLabel.append(hidden, document.createTextNode(t('Mostrar ocultos')));
    hidden.onchange = () => {
      this.includeHidden = hidden.checked;
      this.page = 0;
      this.rebuild();
    };
    const gapLabel = element('label');
    gapLabel.textContent = t('Separação');
    const gap = element('input');
    gap.type = 'range';
    gap.min = 0;
    gap.max = 120;
    gap.value = this.gap;
    gap.setAttribute('aria-label', t('Distância entre camadas'));
    gap.oninput = () => {
      this.gap = Number(gap.value);
      this.paint();
    };
    gapLabel.append(gap);
    this.previous = this.iconButton('Camadas anteriores', 'previous', () => {
      this.page--;
      this.pageChanged();
    });
    this.next = this.iconButton('Próximas camadas', 'next', () => {
      this.page++;
      this.pageChanged();
    });
    this.pageLabel = element('output');
    const axisButton = (axis, icon, label) => {
      const key = 'invert' + axis,
        setting = 'layerInvert' + axis;
      const button = this.iconButton(label, icon, () => {
        this[key] = !this[key];
        button.setAttribute('aria-pressed', String(this[key]));
        this.host.settings?.set(setting, this[key]);
      });
      button.setAttribute('aria-pressed', String(this[key]));
      return button;
    };
    toolbar.append(
      this.mode,
      hiddenLabel,
      gapLabel,
      axisButton('X', 'flipX', 'Inverter movimento horizontal em 3D'),
      axisButton('Y', 'flipY', 'Inverter movimento vertical em 3D'),
      this.previous,
      this.pageLabel,
      this.next,
    );
    const body = element('div', 'layer-view-body'),
      surface = element('div', 'layer-view-surface'),
      canvas = element('canvas');
    this.surface = surface;
    this.canvas = canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', t('Pilha de camadas · arraste para girar, roda para aproximar'));
    surface.append(canvas);
    const aside = element('aside', 'layer-view-aside');
    this.search = element('input');
    this.search.type = 'search';
    this.search.placeholder = t('Buscar controle ou camada');
    this.search.setAttribute('aria-label', t('Buscar controle ou camada'));
    this.search.oninput = () => {
      this.list.scrollTop = 0;
      this.renderList();
    };
    this.list = element('div', 'layer-view-list');
    this.list.tabIndex = 0;
    this.list.setAttribute('role', 'listbox');
    this.list.setAttribute('aria-label', t('Controles na ordem de desenho'));
    this.list.onscroll = () => this.renderList();
    this.details = element('output', 'layer-view-details');
    aside.append(this.search, this.list, this.details);
    body.append(surface, aside);
    this.status = element('output', 'layer-view-status');
    d.append(header, toolbar, body, this.status);
    document.body.append(d);
    this.raster = new Preview(document.createElement('canvas'), this.host.preview.assets);
    this.raster.entityStudio = this.host.preview.entityStudio;
    this.raster.tints = this.host.preview.tints;
    this.raster.pixels = this.host.preview.pixels;
    const signal = this.abort.signal;
    canvas.addEventListener(
      'pointerdown',
      e => {
        if (e.button !== 0) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        this.gesture = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch, moved: false };
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      e => {
        const g = this.gesture;
        if (!g) return;
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4 && !g.moved) return;
        g.moved = true;
        this.yaw = g.yaw + (e.clientX - g.x) * 0.008 * (this.invertX ? -1 : 1);
        this.pitch = Math.max(
          0.15,
          Math.min(1.35, g.pitch + (e.clientY - g.y) * 0.006 * (this.invertY ? -1 : 1)),
        );
        this.paint();
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerup',
      e => {
        const g = this.gesture;
        this.gesture = null;
        if (g && !g.moved) this.pick(e);
      },
      { signal },
    );
    canvas.addEventListener('pointercancel', () => (this.gesture = null), { signal });
    canvas.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.zoom = Math.max(0.3, Math.min(4, this.zoom * Math.exp(-e.deltaY * 0.001)));
        this.paint();
      },
      { passive: false, signal },
    );
    canvas.addEventListener(
      'keydown',
      e => {
        const moves = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
        if (moves[e.key]) {
          e.preventDefault();
          this.yaw += moves[e.key][0];
          this.pitch = Math.max(0.15, Math.min(1.35, this.pitch + moves[e.key][1]));
          this.paint();
        }
        if (e.key === '+' || e.key === '-') {
          e.preventDefault();
          this.zoom = Math.max(0.3, Math.min(4, this.zoom * (e.key === '+' ? 1.15 : 1 / 1.15)));
          this.paint();
        }
      },
      { signal },
    );
    this.list.addEventListener(
      'keydown',
      e => {
        const rows = this.filtered || [],
          at = rows.findIndex(row => row.node.key === this.selected);
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          const index =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? rows.length - 1
                : Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
          if (rows[index]) {
            this.choose(rows[index]);
            this.list.scrollTop = index * ROW;
          }
        }
      },
      { signal },
    );
    d.addEventListener('keydown', e => e.stopPropagation(), { signal });
    d.addEventListener(
      'cancel',
      e => {
        e.preventDefault();
        this.close();
      },
      { signal },
    );
    d.addEventListener(
      'close',
      () => {
        if (this.dialog === d) this.close();
      },
      { signal },
    );
    this.observer = new ResizeObserver(() => this.paint());
    this.observer.observe(surface);
    this.observer.observe(this.list);
    d.showModal();
    this.refresh();
    canvas.focus();
  }
  refresh() {
    const snapshot = this.host.scene();
    this.items = snapshot.items.map(n => ({ ...n, value: { ...n.value } }));
    this.options = { ...this.host.preview.options };
    this.rebuild();
  }
  rebuild() {
    this.releaseCache();
    this.planes = layerPlanes(this.items, { mode: this.mode.value, includeHidden: this.includeHidden });
    this.rows = this.planes.flatMap((plane, planeIndex) =>
      plane.nodes.map((node, index) => ({ node, planeIndex, ordinal: plane.ordinals[index] })),
    );
    const at = this.rows.find(row => row.node.key === this.selected);
    if (at) this.page = Math.floor(at.planeIndex / PAGE);
    this.page = Math.max(0, Math.min(Math.max(0, Math.ceil(this.planes.length / PAGE) - 1), this.page));
    this.pageChanged();
  }
  releaseCache() {
    for (const canvas of this.cache?.values() || []) {
      canvas.width = canvas.height = 1;
    }
    this.cache?.clear();
    this.metrics.cached = 0;
    this.metrics.cacheBytes = 0;
  }
  pageChanged() {
    this.releaseCache();
    this.previous.disabled = this.page === 0;
    this.next.disabled = (this.page + 1) * PAGE >= this.planes.length;
    this.pageLabel.textContent = this.page + 1 + ' / ' + Math.max(1, Math.ceil(this.planes.length / PAGE));
    this.renderList();
    this.paint();
  }
  snapshot(plane) {
    let canvas = this.cache.get(plane.id);
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    this.raster.canvas = canvas;
    const { width, height } = this.options,
      zoom = Math.min(1, 512 / Math.max(width, height)) / devicePixelRatio;
    this.raster.draw(
      { items: plane.nodes },
      {
        ...this.options,
        width,
        height,
        zoom,
        selected: null,
        grid: false,
        debug: false,
        clean: true,
        transparent: true,
        overlays: false,
      },
    );
    this.cache.set(plane.id, canvas);
    this.metrics.snapshots++;
    this.metrics.cached = this.cache.size;
    this.metrics.cacheBytes += canvas.width * canvas.height * 4;
    return canvas;
  }
  paint() {
    if (!this.dialog?.isConnected || !this.options) return;
    const w = this.surface.clientWidth,
      h = this.surface.clientHeight;
    if (w < 20 || h < 20) return;
    const canvas = this.canvas,
      dpr = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = getComputedStyle(this.dialog).getPropertyValue('--code-bg').trim() || '#151a1e';
    ctx.fillRect(0, 0, w, h);
    const planes = this.planes.slice(this.page * PAGE, (this.page + 1) * PAGE),
      { width, height } = this.options;
    this.projected = [];
    planes.forEach((plane, index) => {
      const matrix = layerMatrix({
          width,
          height,
          viewWidth: w,
          viewHeight: h,
          index,
          count: planes.length,
          yaw: this.yaw,
          pitch: this.pitch,
          gap: this.gap,
          zoom: this.zoom,
        }),
        active = plane.nodes.some(n => n.key === this.selected);
      this.projected.push({ plane, matrix });
      ctx.save();
      ctx.transform(...matrix);
      ctx.fillStyle = active ? '#8ed65618' : '#63b6ce0b';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = active ? '#a1e469' : '#6b8e9b88';
      ctx.lineWidth = 1 / Math.max(0.01, Math.hypot(matrix[0], matrix[1]));
      ctx.strokeRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.snapshot(plane), 0, 0, width, height);
      for (const node of plane.nodes) {
        if (
          node.key !== this.selected &&
          !['panel', 'stack_panel', 'grid', 'input_panel'].includes(node.value.type) &&
          layerVisible(node)
        )
          continue;
        ctx.strokeStyle =
          node.key === this.selected ? '#ffe46b' : !layerVisible(node) ? '#ec9cdb' : '#6fbcda66';
        ctx.setLineDash(node.key === this.selected ? [] : [3, 3]);
        ctx.strokeRect(node.x, node.y, node.w, node.h);
      }
      ctx.restore();
      const label = projectLayer(matrix, { x: 0, y: 0 });
      ctx.fillStyle = active ? '#b9ee85' : '#b1c7d2';
      ctx.font = '11px Segoe UI';
      ctx.fillText(String(plane.layer) + ' · #' + (plane.first + 1), label.x + 4, label.y - 5);
    });
    this.metrics.paints++;
    this.status.textContent =
      this.planes.length +
      ' ' +
      this.t('Camadas') +
      ' · ' +
      this.rows.length +
      ' ' +
      this.t('Controles') +
      ' · ' +
      (this.metrics.cacheBytes / 1048576).toFixed(1) +
      ' MB · ' +
      this.t('Arraste para girar · roda para zoom');
  }
  pick(event) {
    const r = this.canvas.getBoundingClientRect(),
      point = { x: event.clientX - r.left, y: event.clientY - r.top };
    for (const { plane, matrix } of [...this.projected].reverse()) {
      const p = unprojectLayer(matrix, point);
      if (!p) continue;
      for (const node of [...plane.nodes].reverse()) {
        const bounds = drawingRect(node) || node;
        if (!contains(bounds, p) || (node.clip && !contains(node.clip, p))) continue;
        if (layerVisible(node) && !this.raster.painted(node, p)) continue;
        this.choose(
          {
            node,
            planeIndex: this.planes.indexOf(plane),
            ordinal: this.items.findIndex(n => n.key === node.key),
          },
          event,
        );
        return;
      }
    }
  }
  choose(row, event) {
    const listFocused = this.list.contains(document.activeElement);
    this.selected = row.node.key;
    const page = Math.floor(row.planeIndex / PAGE);
    if (page !== this.page) {
      this.page = page;
      this.pageChanged();
    }
    this.host.select(row.node, event || {});
    this.details.dataset.userContent = '';
    this.details.textContent =
      (row.node.runtimeName || row.node.name) +
      '\n' +
      this.t('Camada efetiva') +
      ': ' +
      row.node.layer +
      ' · ' +
      this.t('Ordem') +
      ': ' +
      (row.ordinal + 1) +
      '\n' +
      row.node.path.join(' / ');
    this.renderList();
    if (listFocused) this.list.focus();
    this.paint();
  }
  renderList() {
    if (!this.rows) return;
    const q = (this.search.value || '')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
    this.filtered = this.rows.filter(({ node }) =>
      ((node.runtimeName || node.name) + ' ' + node.layer)
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .includes(q),
    );
    const first = Math.max(0, Math.floor(this.list.scrollTop / ROW) - 2),
      last = Math.min(this.filtered.length, first + Math.ceil((this.list.clientHeight || 400) / ROW) + 5),
      body = element('div', 'layer-view-list-body');
    body.style.height = this.filtered.length * ROW + 'px';
    for (let i = first; i < last; i++) {
      const row = this.filtered[i],
        button = element('button', 'layer-view-row');
      button.type = 'button';
      button.style.top = i * ROW + 'px';
      button.dataset.userContent = '';
      button.textContent =
        '#' + (row.ordinal + 1) + ' · ' + row.node.layer + ' · ' + (row.node.runtimeName || row.node.name);
      button.title = row.node.path.join(' / ');
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(row.node.key === this.selected));
      button.onclick = e => this.choose(row, e);
      body.append(button);
    }
    this.list.replaceChildren(body);
  }
  close() {
    if (!this.dialog) return;
    this.abort.abort();
    this.observer.disconnect();
    this.releaseCache();
    this.raster.canvas.width = this.raster.canvas.height = 1;
    this.raster.items = [];
    this.canvas.width = this.canvas.height = 1;
    this.dialog.close();
    this.dialog.remove();
    this.dialog = null;
    this.items = this.planes = this.rows = this.projected = [];
    this.restore?.();
    this.restore = null;
    this.host.closed?.();
  }
}
