import { validateGif } from './gif-limits.js';
import { Preview } from './renderer.js';
import { commandIcon } from './workspace-chrome.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
export class RenderExport {
  constructor(host) {
    this.host = host;
  }
  open() {
    if (this.dialog?.open) return;
    const dialog = el('dialog');
    dialog.className = 'render-export-dialog';
    dialog.ariaLabel = 'Exportar render';
    this.dialog = dialog;
    const title = el('h2', 'Exportar render'),
      format = el('select'),
      duration = el('input'),
      fps = el('input'),
      width = el('input');
    format.ariaLabel = 'Formato do render';
    format.append(new Option('PNG', 'png'), new Option('GIF', 'gif'));
    duration.type = fps.type = width.type = 'number';
    duration.min = '.1';
    duration.max = '60';
    duration.step = '.1';
    duration.value = '2';
    fps.min = '1';
    fps.max = '60';
    fps.value = '30';
    width.min = '64';
    width.max = '4096';
    width.value = String(Math.max(64, Math.min(4096, this.host.size().width)));
    const fields = el('section');
    for (const [label, input] of [
      ['Formato', format],
      ['Duração (s)', duration],
      ['FPS', fps],
      ['Largura', width],
    ]) {
      input.ariaLabel = label === 'Formato' ? 'Formato do render' : label;
      const wrap = el('label', label);
      wrap.append(input);
      fields.append(wrap);
    }
    const note = el(
        'p',
        'Somente a UI, sem painéis ou seleção. GIF: paleta adaptativa de até 256 cores por quadro, até 4096 px, 60 FPS e 3600 quadros. Limites de 32 MiB e 2 bilhões de pixels processados. PNG preserva as cores do render.',
      ),
      status = el('p'),
      footer = el('footer'),
      save = el('button'),
      cancel = el('button');
    save.title = save.ariaLabel = 'Exportar render';
    save.append(commandIcon('save'));
    cancel.title = cancel.ariaLabel = 'Cancelar';
    cancel.append(commandIcon('close'));
    footer.append(save, cancel);
    dialog.append(title, fields, note, status, footer);
    document.body.append(dialog);
    format.onchange = () => {
      duration.parentElement.hidden = fps.parentElement.hidden = format.value === 'png';
      width.max = '4096';
    };
    format.onchange();
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
      this.cancel();
      dialog.remove();
    };
    save.onclick = async () => {
      save.disabled = true;
      this.cancelled = false;
      try {
        const blob = await this.capture({
          format: format.value,
          duration: Number(duration.value),
          fps: Number(fps.value),
          width: Number(width.value),
          progress: text => (status.textContent = text),
        });
        if (this.cancelled) return;
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (window.studio.renderExport) await window.studio.renderExport({ format: format.value, data });
        else {
          const a = el('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'ui-render.' + format.value;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }
        if (!this.cancelled) dialog.close();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    };
    dialog.showModal();
  }
  cancel() {
    this.cancelled = true;
    this.workerReject?.(Error('Exportação cancelada.'));
    this.worker?.terminate();
    this.worker = null;
  }
  request(data, transfer = []) {
    return new Promise((resolve, reject) => {
      const worker = this.worker;
      if (!worker) return reject(Error('Exportação cancelada.'));
      this.workerReject = reject;
      worker.onmessage = ({ data }) => {
        this.workerReject = null;
        data.error ? reject(Error(data.error)) : resolve(data);
      };
      worker.onerror = e => {
        this.workerReject = null;
        reject(Error(e.message));
      };
      worker.postMessage(data, transfer);
    });
  }
  async capture({ format = 'png', duration = 2, fps = 30, width = 320, progress = () => {} } = {}) {
    if (this.busy) throw Error('Já existe uma exportação em andamento.');
    if (
      !['png', 'gif'].includes(format) ||
      !Number.isInteger(width) ||
      width < 64 ||
      width > 4096 ||
      !Number.isFinite(duration) ||
      duration < 0.1 ||
      duration > 60 ||
      !Number.isInteger(fps) ||
      fps < 1 ||
      fps > 60
    )
      throw Error('Configuração de exportação inválida.');
    const count = format === 'png' ? 1 : Math.ceil(duration * fps),
      identity = this.host.identity(),
      size = this.host.size();
    if (!(size.width > 0 && size.height > 0)) throw Error('Viewport de exportação inválido.');
    const height = Math.max(1, Math.round((width * size.height) / size.width));
    if (height > 4096 || width * height > 16_777_216) throw Error('A dimensão máxima do render é 4096 px.');
    if (format === 'gif') validateGif({ width, height, fps, count });
    const canvas = el('canvas'),
      preview = new Preview(canvas, this.host.assets),
      output = el('canvas');
    preview.entityStudio = this.host.preview()?.entityStudio;
    output.width = width;
    output.height = height;
    this.busy = true;
    this.cancelled = false;
    const started = performance.now();
    this.lastCapture = { width, height, count, frames: 0, peakInFlightFrames: 0 };
    const verify = () => {
      if (this.cancelled) throw Error('Exportação cancelada.');
      const current = this.host.size();
      if (this.host.identity() !== identity || current.width !== size.width || current.height !== size.height)
        throw Error('O documento ou viewport mudou; reinicie a exportação.');
    };
    try {
      if (format === 'gif') {
        this.worker = new Worker(new URL('./gif-worker.js', import.meta.url), { type: 'module' });
        await this.request({ type: 'start', width, height, fps, count, loop: true });
      }
      for (let i = 0; i < count; i++) {
        verify();
        const scene = this.host.frame(format === 'png' ? this.host.time() : i / fps),
          textures = [
            ...new Set(
              scene.items
                .filter(n => !n.hidden)
                .map(n => n.value.texture)
                .filter(t => typeof t === 'string' && !this.host.assets.images.has(t)),
            ),
          ];
        await Promise.allSettled(textures.slice(0, 64).map(t => this.host.assets.load(t)));
        verify();
        preview.draw(scene, {
          ...size,
          zoom: width / size.width,
          pixelRatio: 1,
          grid: false,
          debug: false,
          clean: true,
          transparent: true,
          overlays: false,
          quality: 'auto',
          interactionStates: scene.interactionStates,
        });
        const ctx = output.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(canvas, 0, 0, width, height);
        this.lastCapture.raster = [canvas.width, canvas.height];
        if (format === 'gif') {
          const frame = ctx.getImageData(0, 0, width, height).data;
          this.lastCapture.peakInFlightFrames = 1;
          const response = await this.request({ type: 'frame', frame }, [frame.buffer]);
          this.lastCapture.encodedBytes = response.bytes;
          this.lastCapture.lastColors = response.colors;
        }
        this.lastCapture.frames = i + 1;
        progress(
          i +
            1 +
            ' / ' +
            count +
            (this.lastCapture.encodedBytes
              ? ' · ' + (this.lastCapture.encodedBytes / 1048576).toFixed(1) + ' MiB'
              : ''),
        );
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      verify();
      let blob;
      if (format === 'png')
        blob = await new Promise((resolve, reject) =>
          output.toBlob(
            blob => (blob ? resolve(blob) : reject(Error('Não foi possível criar o PNG.'))),
            'image/png',
          ),
        );
      else {
        const response = await this.request({ type: 'finish' });
        blob = new Blob([response.bytes], { type: 'image/gif' });
      }
      verify();
      this.lastCapture.bytes = blob.size;
      this.lastCapture.elapsedMs = performance.now() - started;
      return blob;
    } finally {
      this.worker?.terminate();
      this.worker = null;
      this.workerReject = null;
      this.busy = false;
      canvas.width = canvas.height = output.width = output.height = 0;
    }
  }
}
