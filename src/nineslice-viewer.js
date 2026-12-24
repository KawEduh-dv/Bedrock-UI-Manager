import { nineSlices } from './nineslice.js';
import { commandIcon } from './workspace-chrome.js';
const el = (tag, label) => {
  const n = document.createElement(tag);
  if (label) n.textContent = label;
  return n;
};
export class NineSliceViewer {
  open(source, edges, metadata = {}) {
    if (!edges) throw Error('Ative o nine-slice para testar as bordas.');
    const dialog = (this.dialog = el('dialog'));
    dialog.className = 'nine-slice-viewer';
    dialog.ariaLabel = 'Testar nine-slice';
    this.width = 240;
    this.height = 120;
    this.zoom = 1;
    const header = el('header'),
      close = el('button');
    close.title = close.ariaLabel = 'Fechar prévia nine-slice';
    close.append(commandIcon('close'));
    close.onclick = () => dialog.close();
    header.append(el('h2', 'Nine-slice'), close);
    const controls = el('div');
    controls.className = 'nine-view-controls';
    const render = () => {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.frame.style.width = this.width * this.zoom + 'px';
      this.frame.style.height = this.height * this.zoom + 'px';
      this.canvas.style.width = this.width * this.zoom + 'px';
      this.canvas.style.height = this.height * this.zoom + 'px';
      const ctx = this.canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      for (const part of nineSlices(
        source.width,
        source.height,
        this.width,
        this.height,
        metadata.nineslice_size ?? edges,
        metadata.base_size || [source.width, source.height],
      ) || [])
        ctx.drawImage(source, part.sx, part.sy, part.sw, part.sh, part.dx, part.dy, part.dw, part.dh);
      this.inputs[0].value = this.width;
      this.inputs[1].value = this.height;
      this.zoomInput.value = Math.round(this.zoom * 100);
      this.output.textContent =
        this.width + ' × ' + this.height + ' px · ' + Math.round(this.zoom * 100) + '%';
    };
    this.inputs = ['Largura da prévia', 'Altura da prévia'].map((name, i) => {
      const label = el('label', name),
        input = el('input');
      input.type = 'number';
      input.min = 16;
      input.max = 1024;
      input.ariaLabel = name;
      input.oninput = () => {
        const value = Number(input.value);
        if (Number.isInteger(value) && value >= 16 && value <= 1024) {
          this[i ? 'height' : 'width'] = value;
          render();
        }
      };
      label.append(input);
      controls.append(label);
      return input;
    });
    for (const [w, h] of [
      [96, 96],
      [320, 48],
      [80, 240],
      [320, 180],
    ]) {
      const button = el('button'),
        icon = commandIcon('panel'),
        rect = icon.querySelector('path');
      const scale = 18 / Math.max(w, h),
        x = (24 - w * scale) / 2,
        y = (24 - h * scale) / 2;
      rect.setAttribute('d', `M${x} ${y}h${w * scale}v${h * scale}h${-w * scale}z`);
      button.ariaLabel = button.title = w + ' × ' + h;
      button.append(icon);
      button.onclick = () => {
        this.width = w;
        this.height = h;
        render();
      };
      controls.append(button);
    }
    const stage = el('div');
    stage.className = 'nine-view-stage';
    const frame = (this.frame = el('div'));
    frame.className = 'nine-view-frame';
    const canvas = (this.canvas = el('canvas'));
    canvas.ariaLabel = 'Resultado nine-slice';
    frame.append(canvas);
    const setZoom = value => {
      if (!Number.isFinite(value)) return;
      const next = Math.max(0.25, Math.min(8, value)),
        old = this.zoom,
        cx = (stage.scrollLeft + stage.clientWidth / 2) / old,
        cy = (stage.scrollTop + stage.clientHeight / 2) / old;
      this.zoom = next;
      render();
      stage.scrollLeft = Math.max(0, cx * next - stage.clientWidth / 2);
      stage.scrollTop = Math.max(0, cy * next - stage.clientHeight / 2);
    };
    const action = (name, icon, run) => {
        const b = el('button');
        b.type = 'button';
        b.title = b.ariaLabel = name;
        b.append(commandIcon(icon));
        b.onclick = run;
        return b;
      },
      zoomLabel = el('label', 'Zoom (%)'),
      zoom = (this.zoomInput = el('input'));
    zoom.type = 'number';
    zoom.min = 25;
    zoom.max = 800;
    zoom.step = 25;
    zoom.ariaLabel = 'Zoom da prévia nine-slice';
    zoom.onchange = () => {
      setZoom(zoom.valueAsNumber / 100);
      zoom.value = Math.round(this.zoom * 100);
    };
    zoomLabel.append(zoom);
    controls.append(
      action('Diminuir zoom', 'zoomOut', () => setZoom(this.zoom - 0.25)),
      zoomLabel,
      action('Aumentar zoom', 'zoomIn', () => setZoom(this.zoom + 0.25)),
      action('Zoom real · 100%', 'actualSize', () => setZoom(1)),
      action('Ajustar nine-slice à área', 'fit', () =>
        setZoom(Math.min((stage.clientWidth - 72) / this.width, (stage.clientHeight - 72) / this.height)),
      ),
    );
    stage.title = 'Ctrl + roda do mouse para ampliar';
    stage.addEventListener(
      'wheel',
      event => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        event.stopPropagation();
        setZoom(this.zoom + (event.deltaY < 0 ? 0.25 : -0.25));
      },
      { passive: false },
    );
    for (const [axis, name] of [
      ['x', 'Alterar largura da prévia'],
      ['y', 'Alterar altura da prévia'],
      ['both', 'Redimensionar prévia nine-slice'],
    ]) {
      const handle = el('button');
      handle.type = 'button';
      handle.dataset.nineResize = axis;
      handle.title = handle.ariaLabel = name;
      handle.className = 'nine-resize-handle ' + axis;
      handle.append(commandIcon('resize'));
      let drag;
      handle.onpointerdown = event => {
        if (event.button !== 0) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        drag = { x: event.clientX, y: event.clientY, w: this.width, h: this.height, zoom: this.zoom };
      };
      handle.onpointermove = event => {
        if (!drag) return;
        event.preventDefault();
        if (axis !== 'y')
          this.width = Math.round(
            Math.max(16, Math.min(1024, drag.w + (event.clientX - drag.x) / drag.zoom)),
          );
        if (axis !== 'x')
          this.height = Math.round(
            Math.max(16, Math.min(1024, drag.h + (event.clientY - drag.y) / drag.zoom)),
          );
        render();
      };
      handle.onpointerup = handle.onpointercancel = () => (drag = null);
      frame.append(handle);
    }
    stage.append(frame);
    const output = (this.output = el('output'));
    output.setAttribute('role', 'status');
    dialog.append(header, controls, stage, output);
    dialog.onclose = () => dialog.remove();
    dialog.onkeydown = event => event.stopPropagation();
    document.body.append(dialog);
    dialog.showModal();
    render();
    return dialog;
  }
}
