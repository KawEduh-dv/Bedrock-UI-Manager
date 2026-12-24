import { decodeImage } from './texture-failure.js';
export class ReferenceTools {
  constructor(preview, change, selection = () => null) {
    this.selection = selection;
    this.crop = { x: 0, y: 0, w: 0, h: 0 };
    this.preview = preview;
    this.change = change;
    this.state = { enabled: false, opacity: 0.5, x: 0, y: 0, scale: 1, mode: 'overlay' };
  }
  draw() {
    if (!this.image || !this.state.enabled) return;
    const c = this.preview.canvas,
      ctx = c.getContext('2d'),
      s = this.state;
    ctx.save();
    ctx.scale(this.preview.options.zoom * devicePixelRatio, this.preview.options.zoom * devicePixelRatio);
    ctx.globalAlpha = s.opacity;
    ctx.globalCompositeOperation = s.mode === 'difference' ? 'difference' : 'source-over';
    const r = this.crop;
    if (r.w > 0 && r.h > 0)
      ctx.drawImage(this.image, r.x, r.y, r.w, r.h, s.x, s.y, r.w * s.scale, r.h * s.scale);
    else
      ctx.drawImage(
        this.image,
        s.x,
        s.y,
        this.image.naturalWidth * s.scale,
        this.image.naturalHeight * s.scale,
      );
    ctx.restore();
  }
  open() {
    const dialog = document.createElement('dialog');
    dialog.className = 'symbol-browser';
    const title = document.createElement('h2');
    title.textContent = 'Comparar captura de referência';
    dialog.append(title);
    const error = document.createElement('p'),
      button = (label, run) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = async () => {
          try {
            await run();
            this.change();
          } catch (e) {
            error.textContent = e.message;
          }
        };
        return b;
      };
    dialog.append(
      button('Importar captura PNG', async () => {
        const asset = await window.studio.entityAsset('reference');
        if (!asset) return;
        const image = new Image();
        image.src = asset.image;
        await decodeImage(image);
        this.image = image;
        this.state.enabled = true;
        this.state.scale = this.preview.options.width / image.naturalWidth;
        dialog.close();
        dialog.remove();
        this.open();
      }),
    );
    for (const [name, key, step] of [
      ['Opacidade', 'opacity', 0.05],
      ['Deslocamento X', 'x', 1],
      ['Deslocamento Y', 'y', 1],
      ['Escala da referência', 'scale', 0.01],
    ]) {
      const label = document.createElement('label'),
        input = document.createElement('input');
      input.type = 'number';
      input.step = step;
      input.value = this.state[key];
      input.setAttribute('aria-label', name);
      input.oninput = () => {
        this.state[key] = Number(input.value);
        this.change();
      };
      label.append(name, input);
      dialog.append(label, document.createElement('br'));
    }
    const note = document.createElement('p');
    note.textContent =
      'Área da janela na captura (pixels). Selecione o painel no preview antes de abrir esta ferramenta para alinhar pela largura, preservando a proporção.';
    dialog.append(note);
    for (const key of ['x', 'y', 'w', 'h']) {
      const label = document.createElement('label'),
        input = document.createElement('input');
      input.type = 'number';
      input.min = 0;
      input.value = this.crop[key];
      input.setAttribute('aria-label', 'Área de referência ' + key);
      input.oninput = () => {
        this.crop[key] = Math.max(0, Number(input.value) || 0);
        this.change();
      };
      label.append('Área ' + key, input);
      dialog.append(label);
    }
    dialog.append(
      button('Alinhar área ao painel selecionado', () => {
        const n = this.selection();
        if (!n || !this.crop.w || !this.crop.h)
          throw Error('Selecione um painel e informe a área da janela na captura.');
        this.state.scale = n.w / this.crop.w;
        this.state.x = n.x;
        this.state.y = n.y;
        this.state.enabled = true;
        dialog.close();
        dialog.remove();
        this.open();
      }),
    );
    const mode = document.createElement('select');
    mode.setAttribute('aria-label', 'Modo de comparação');
    mode.append(new Option('Sobrepor', 'overlay'), new Option('Diferença visual', 'difference'));
    mode.value = this.state.mode;
    mode.onchange = () => {
      this.state.mode = mode.value;
      this.change();
    };
    dialog.append(
      mode,
      button('Alternar referência / preview', () => {
        this.state.enabled = !this.state.enabled;
      }),
      error,
      button('Fechar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
}
