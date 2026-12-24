import { commandIcon } from './workspace-chrome.js';
const rounded = value => Math.round(value * 100) / 100;
// Lado mínimo, em pixels de tela, de uma área desenhada que vira controle.
const MIN_SCREEN_SIZE = 4;
export function drawnControlValue(rect, parent, preset = {}) {
  if (!parent || !(rect.w > 0 && rect.h > 0)) throw Error('Escolha um contêiner e desenhe uma área válida.');
  if (parent.value.grid_item_template || parent.value.factory)
    throw Error(
      'Este contêiner gera filhos dinâmicos. Escolha o template da célula ou um painel da composição.',
    );
  const value = { ...structuredClone(preset), size: [rounded(rect.w), rounded(rect.h)] };
  delete value.grid_position;
  if (parent.value.type === 'grid') {
    const dims = parent.value.grid_dimensions;
    if (
      !Array.isArray(dims) ||
      dims.length !== 2 ||
      !dims.every(n => Number.isInteger(n) && n > 0) ||
      !(parent.w > 0 && parent.h > 0)
    )
      throw Error('As dimensões do Grid precisam estar resolvidas para desenhar uma célula.');
    const col = Math.max(0, Math.min(dims[0] - 1, Math.floor((rect.x - parent.x) / (parent.w / dims[0])))),
      row = Math.max(0, Math.min(dims[1] - 1, Math.floor((rect.y - parent.y) / (parent.h / dims[1]))));
    if (
      parent.kids?.some(
        child => child.value.grid_position?.[0] === col && child.value.grid_position?.[1] === row,
      )
    )
      throw Error('Esta célula já está ocupada. Escolha uma célula vazia ou edite seu conteúdo.');
    delete value.offset;
    value.grid_position = [col, row];
    value.anchor_from = value.anchor_to = 'top_left';
  } else if (parent.value.type === 'stack_panel') {
    delete value.offset;
    delete value.anchor_from;
    delete value.anchor_to;
  } else {
    value.anchor_from = value.anchor_to = 'top_left';
    value.offset = [rounded(rect.x - parent.x), rounded(rect.y - parent.y)];
  }
  return value;
}
export function drawingRect(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}
/**
 * Diz qual canto da área desenhada segue o ponteiro, no formato das alças ('se', 'nw'...).
 *
 * O encaixe trata esse canto como alça: só as bordas que acompanham o ponteiro vão para a
 * guia, e o canto onde o arraste começou fica parado (DES-18).
 *
 * @param {{x:number,y:number}} start ponto do pointerdown, em coordenadas da cena
 * @param {{x:number,y:number}} pointer ponto atual do ponteiro
 * @returns {string} alça para `snapRect`: 'n' ou 's' seguido de 'w' ou 'e'
 * @example
 * drawingHandle({ x: 10, y: 10 }, { x: 50, y: 40 }); // 'se', arrastando para baixo e para a direita
 * @example
 * drawingHandle({ x: 10, y: 10 }, { x: 2, y: 3 }); // 'nw', arrastando para cima e para a esquerda
 * @warning Com o ponteiro na mesma linha ou coluna do início vale 's' ou 'e'; a área tem
 * lado zero e `snapRect` não a altera.
 */
export function drawingHandle(start, pointer) {
  return (pointer.y < start.y ? 'n' : 's') + (pointer.x < start.x ? 'w' : 'e');
}
/**
 * Leva as bordas de uma área desenhada para pixels inteiros, contados a partir do pai.
 *
 * Fora do zoom de 100% (150%, roda do mouse) o ponteiro cai entre pixels lógicos, e o
 * controle sairia com `size` e `offset` fracionários. As bordas são arredondadas, não o
 * tamanho, para que a borda encaixada numa guia continue no mesmo lugar.
 *
 * @param {{x:number,y:number,w:number,h:number}} rect área em coordenadas da cena
 * @param {{x:number,y:number}} origin canto superior esquerdo do pai, em coordenadas da cena
 * @returns {{x:number,y:number,w:number,h:number}} nova área; a original não muda
 * @example
 * wholePixelRect({ x: 10.4, y: 5.6, w: 20.3, h: 9.8 }, { x: 0, y: 0 });
 * // { x: 10, y: 6, w: 21, h: 9 }
 * @example
 * // Pai centralizado em 67,33: o offset relativo sai inteiro.
 * wholePixelRect({ x: 70.1, y: 10, w: 30, h: 30 }, { x: 67.33, y: 0 }).x - 67.33; // 3 (a menos do erro de ponto flutuante)
 * @warning Use `drawnControlValue` depois: ele ainda arredonda para duas casas, o que
 * remove o resíduo de ponto flutuante da soma com a origem do pai.
 */
export function wholePixelRect(rect, origin = { x: 0, y: 0 }) {
  const edge = (value, base) => base + Math.round(value - base),
    x = edge(rect.x, origin.x),
    y = edge(rect.y, origin.y);
  return { x, y, w: edge(rect.x + rect.w, origin.x) - x, h: edge(rect.y + rect.h, origin.y) - y };
}
export class DrawControls {
  constructor(host) {
    this.host = host;
    this.canvas = host.preview.canvas;
    this.metrics = { created: 0, cancelled: 0 };
    this.mount();
  }
  mount() {
    this.group = document.createElement('div');
    this.group.className = 'studio-draw-tools';
    this.group.setAttribute('role', 'toolbar');
    this.group.setAttribute('aria-label', 'Desenhar controles');
    const labels = {
      panel: 'Desenhar painel',
      image: 'Desenhar imagem',
      label: 'Desenhar texto',
      button: 'Desenhar botão',
      grid: 'Desenhar Grid',
      stack_panel: 'Desenhar Stack Panel',
    };
    this.buttons = new Map();
    for (const [type, label] of Object.entries(labels)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.drawControl = type;
      b.setAttribute('aria-label', label);
      b.title = label + ' · arraste no preview';
      b.setAttribute('aria-pressed', 'false');
      const icon = commandIcon(type);
      b.append(icon);
      b.onclick = () => {
        try {
          this.arm(type);
        } catch (error) {
          this.host.error(error.message);
        }
      };
      this.group.append(b);
      this.buttons.set(type, b);
    }
    const library = document.querySelector('.library'),
      views = document.querySelector('.views'),
      surface = document.createElement('div');
    surface.className = 'studio-canvas-workspace';
    views.before(surface);
    surface.append(library, views);
    library.classList.add('studio-tool-rail');
    library.setAttribute('aria-label', 'Ferramentas de criação');
    const quick = document.createElement('details'),
      summary = document.createElement('summary');
    quick.id = 'quick-insert';
    summary.textContent = 'Inserção rápida';
    quick.append(summary);
    // DES-21: nome legível no lugar do tipo cru, e o menu fecha ao inserir para não cobrir o preview.
    const names = {
      panel: 'Painel',
      label: 'Texto',
      image: 'Imagem',
      button: 'Botão',
      stack_panel: 'Stack Panel',
      grid: 'Grid',
    };
    for (const b of [...document.querySelector('#templates').children]) {
      if (b.id === 'vanilla-elements') continue;
      const type = b.textContent.trim();
      b.dataset.template = type;
      if (names[type]) {
        b.textContent = names[type];
        b.title = names[type] + ' · ' + type;
      }
      b.addEventListener('click', () => this.host.chrome.closeMenus());
      quick.append(b);
    }
    this.host.chrome.menus.get('tools').panel.append(quick);
    library.querySelector('#templates').hidden = true;
    // Lições e atalhos antigos que apontam para #templates encontram os botões no novo lugar.
    library.querySelector('#templates').dataset.relocatedTo = '#quick-insert';
    const select = document.createElement('button');
    select.type = 'button';
    select.setAttribute('aria-label', 'Selecionar e mover');
    select.title = 'Selecionar e mover · Esc';
    select.append(commandIcon('select'));
    this.selectButton = select;
    select.setAttribute('aria-pressed', 'true');
    select.onclick = () => this.cancel();
    this.group.prepend(select);
    this.group.setAttribute('aria-orientation', 'vertical');
    this.group.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = [...this.group.querySelectorAll('button:not(:disabled)')],
        at = buttons.indexOf(document.activeElement),
        next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : (at + (event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next]?.focus();
    });
    library.append(this.group);
    const vanilla = document.getElementById('vanilla-elements');
    this.host.chrome.iconize(vanilla, 'inventory', 'Presets vanilla');
    library.append(vanilla);
    const guides = document.getElementById('smart-guides-settings');
    this.host.chrome.iconize(guides, 'align', 'Alinhamento');
    library.append(guides);
    this.overlay = document.createElement('div');
    this.overlay.className = 'studio-drawing-rect';
    this.overlay.hidden = true;
    this.overlay.setAttribute('aria-hidden', 'true');
    this.dimensions = document.createElement('output');
    this.dimensions.className = 'studio-drawing-dimensions';
    this.overlay.append(this.dimensions);
    document.body.append(this.overlay);
    this.guideLayer = document.createElement('div');
    this.guideLayer.className = 'studio-drawing-guides';
    this.guideLayer.hidden = true;
    this.guideLayer.setAttribute('aria-hidden', 'true');
    document.body.append(this.guideLayer);
    const capture = (name, callback) =>
      this.canvas.addEventListener(
        name,
        event => {
          if (!this.type) return;
          // Sem desenho em andamento, outro botão (o do meio move a câmera) segue o caminho comum.
          if (name === 'pointerdown' && event.button !== 0 && !this.start) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          try {
            callback.call(this, event);
          } catch (error) {
            this.cancel();
            this.host.error(error.message);
          }
        },
        true,
      );
    capture('pointerdown', this.down);
    capture('pointermove', this.move);
    capture('pointerup', this.up);
    capture('pointercancel', () => this.cancel());
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.type) {
        event.preventDefault();
        this.cancel();
      }
    });
  }
  arm(type) {
    if (this.type === type) {
      this.cancel();
      return;
    }
    this.armPayload(this.host.target(), this.host.preset(type), type);
  }
  armPayload(selection, payload, type = 'preset') {
    this.cancel(false);
    const unavailable = this.host.unavailable?.();
    if (unavailable) throw Error(unavailable);
    this.check(selection, payload);
    this.selection = selection;
    // O pai definitivo sai no pointerdown (D15); aqui só se confere que existe um.
    this.armedDocument = this.host.document();
    this.payload = structuredClone(payload);
    this.type = type;
    this.selectButton.setAttribute('aria-pressed', 'false');
    this.canvas.style.cursor = 'crosshair';
    this.buttons.get(type)?.setAttribute('aria-pressed', 'true');
    this.announce(selection);
  }
  check(selection, payload) {
    if (!selection.document.valid) throw Error('Corrija o JSON primeiro.');
    if (!selection.node) throw Error('Escolha uma raiz ou um contêiner para desenhar.');
    drawnControlValue({ x: 0, y: 0, w: 1, h: 1 }, { ...selection.node, kids: [] }, payload.value);
  }
  announce(selection, lead = 'Arraste no preview') {
    this.announced =
      lead +
      ' · pai: ' +
      selection.node.runtimeName +
      (['grid', 'stack_panel'].includes(selection.node.value.type)
        ? ' · posição gerenciada pelo layout'
        : '');
    this.host.status(this.announced);
  }
  // Modo JSON, In Game ou outra aba: a barra acompanha, e a ferramenta armada para outro
  // contexto é desarmada antes de gravar onde a pessoa não está olhando.
  sync() {
    const unavailable = this.host.unavailable?.() || '';
    for (const b of this.buttons.values()) b.disabled = !!unavailable;
    if (this.type && (unavailable || this.host.document() !== this.armedDocument)) this.cancel();
  }
  point(event) {
    const p = this.host.preview.point(event),
      o = this.host.preview.options;
    return { x: Math.max(0, Math.min(o.width, p.x)), y: Math.max(0, Math.min(o.height, p.y)) };
  }
  down(event) {
    if (event.button !== 0) return;
    if (this.host.document() !== this.armedDocument)
      throw Error('O documento mudou. Selecione novamente a ferramenta.');
    this.canvas.focus({ preventScroll: true });
    const start = this.point(event),
      selection = this.host.target(start);
    this.check(selection, this.payload);
    this.selection = selection;
    this.announce(selection);
    this.start = start;
    this.pointer = event.pointerId;
    this.canvas.setPointerCapture(event.pointerId);
  }
  move(event) {
    if (!this.start || event.pointerId !== this.pointer) return;
    const pointer = this.point(event),
      rect = drawingRect(this.start, pointer),
      snapped = this.host.snap?.(rect, event, this.selection.node, drawingHandle(this.start, pointer));
    this.rect = snapped?.rect || rect;
    this.showGuides(snapped?.guides || []);
    // DES-17: com a opção ligada (padrão), size e offset saem em pixels inteiros em qualquer zoom.
    if (this.host.wholePixels?.() !== false) {
      const parent = this.host.scene().items.find(node => node.key === this.selection.node.key);
      this.rect = wholePixelRect(this.rect, parent || this.selection.node);
    }
    const coords = this.host.preview.coordinates(),
      a = coords.toClient({ x: this.rect.x, y: this.rect.y }),
      b = coords.toClient({ x: this.rect.x + this.rect.w, y: this.rect.y + this.rect.h });
    Object.assign(this.overlay.style, {
      left: a.x + 'px',
      top: a.y + 'px',
      width: Math.max(1, b.x - a.x) + 'px',
      height: Math.max(1, b.y - a.y) + 'px',
    });
    this.overlay.hidden = false;
    this.dimensions.textContent = rounded(this.rect.w) + ' × ' + rounded(this.rect.h);
  }
  // Linhas das guias por cima do preview, limitadas à área do canvas.
  showGuides(guides) {
    this.guideLayer.replaceChildren();
    const lines = guides.filter(g => g.axis === 'x' || g.axis === 'y');
    this.guideLayer.hidden = !lines.length;
    if (!lines.length) return;
    const coords = this.host.preview.coordinates(),
      { width, height } = this.host.preview.options,
      box = this.canvas.getBoundingClientRect();
    for (const guide of lines) {
      const vertical = guide.axis === 'x',
        a = coords.toClient(vertical ? { x: guide.position, y: 0 } : { x: 0, y: guide.position }),
        b = coords.toClient(vertical ? { x: guide.position, y: height } : { x: width, y: guide.position }),
        line = document.createElement('div');
      line.className = 'studio-drawing-guide';
      line.dataset.axis = guide.axis;
      line.dataset.position = String(guide.position);
      const from = Math.max(vertical ? box.top : box.left, vertical ? a.y : a.x),
        to = Math.min(vertical ? box.bottom : box.right, vertical ? b.y : b.x);
      Object.assign(
        line.style,
        vertical
          ? { left: a.x + 'px', top: from + 'px', width: '1px', height: Math.max(0, to - from) + 'px' }
          : { left: from + 'px', top: a.y + 'px', width: Math.max(0, to - from) + 'px', height: '1px' },
      );
      this.guideLayer.append(line);
    }
  }
  up(event) {
    if (!this.start || event.pointerId !== this.pointer) return;
    this.move(event);
    if (!this.rect || !this.largeEnough(this.rect)) {
      const selection = this.selection;
      this.release();
      this.announce(
        selection,
        'Área pequena demais para um controle. Arraste no preview para definir largura e altura',
      );
      return;
    }
    const current = this.host.scene().items.find(node => node.key === this.selection.node.key);
    if (!current) throw Error('O contêiner selecionado não existe mais nesta composição.');
    const payload = this.payload,
      value = drawnControlValue(this.rect, current, payload.value);
    this.host.insert(
      {
        ...this.selection,
        node: this.selection.runtimeNode
          ? {
              ...current,
              path: this.selection.path,
              editable: this.selection.node.editable,
              parent: this.selection.node.parent,
            }
          : current,
        runtimeNode: this.selection.runtimeNode ? current : undefined,
      },
      { ...payload, value },
    );
    this.metrics.created++;
    this.cancel(false);
  }
  // Medido em pixels de tela: um tremor do mouse no clique não vira controle de 1 px.
  largeEnough(rect) {
    const coords = this.host.preview.coordinates(),
      a = coords.toClient({ x: rect.x, y: rect.y }),
      b = coords.toClient({ x: rect.x + rect.w, y: rect.y + rect.h });
    return rect.w >= 1 && rect.h >= 1 && b.x - a.x >= MIN_SCREEN_SIZE && b.y - a.y >= MIN_SCREEN_SIZE;
  }
  release() {
    if (this.pointer !== undefined && this.canvas.hasPointerCapture(this.pointer))
      this.canvas.releasePointerCapture(this.pointer);
    this.pointer = undefined;
    this.start = this.rect = null;
    this.overlay.hidden = true;
    this.guideLayer.hidden = true;
    this.guideLayer.replaceChildren();
  }
  cancel(count = true) {
    if (count && this.type) this.metrics.cancelled++;
    if (this.type && this.announced) this.host.restoreStatus?.(this.announced);
    this.announced = null;
    this.release();
    this.selection = this.armedDocument = null;
    this.type = null;
    this.payload = null;
    this.overlay.hidden = true;
    this.canvas.style.cursor = '';
    for (const b of this.buttons.values()) b.setAttribute('aria-pressed', 'false');
    this.selectButton?.setAttribute('aria-pressed', 'true');
  }
}
