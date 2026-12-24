import { CanvasCamera } from './canvas-camera.js';
import { shortcutAction, texturePanButton } from './editor-controls.js';
import { chooseTexturePath } from './texture-save-dialog.js';
import { colorGradientPicker } from './texture-color-picker.js';
import { texturePalette } from './texture-palette.js';
import { NineSliceViewer } from './nineslice-viewer.js';
import { textureOutputPath } from '../texture-output-path.mjs';
import './texture-editor.css';
import './texture-palette-panel.css';
import { PixelDocument, pixelDocumentChanges, rgbaWord, wordRGBA } from './pixel-document.js';
import { nineSlices } from './nineslice.js';
import { commandIcon } from './workspace-chrome.js';
import { patientRead } from './resources.js';
import { decodeImage, imageFailure, readableError } from './texture-failure.js';
import { draftAction } from './texture-draft.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
};
const download = (blob, name) => {
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
export class TextureEditor {
  constructor(host) {
    this.host = host;
    this.drafts = new Map();
    this.tool = 'brush';
    this.zoom = 16;
    this.color = '#71b83b';
    this.alpha = 255;
    this.brushSize = 1;
    this.metrics = { paints: 0, gestures: 0 };
    pixelDocumentChanges.add(() => this.host.changed?.());
    this.syncing = Promise.resolve();
    host.assets.onFileChange?.(changes => this.filesChanged(changes));
  }
  // Rascunhos que se perdem se a janela fechar: alterados ou com gesto em andamento.
  unsavedDrafts() {
    return [...this.drafts.values()].filter(entry => entry.model.dirty || entry.model.transaction);
  }
  // Rascunho recuperado segue alterado: só sai da proteção quando for salvo ou descartado.
  restoreDrafts(rows) {
    const restored = [];
    for (const { key: stored, reference, outputPath, project } of rows) {
      if (this.drafts.size >= 3) break;
      try {
        const key = this.drafts.has(stored) ? 'new:' + crypto.randomUUID() : stored,
          model = PixelDocument.fromProject(project),
          entry = { key, reference, outputPath, model };
        model.savedRevision = -1;
        this.drafts.set(key, entry);
        restored.push(entry);
      } catch (error) {
        console.error(error);
      }
    }
    return restored;
  }
  async open({ reference = '', create = false, apply, metadata, project } = {}) {
    const file = create ? undefined : this.host.assets.texturePath(reference),
      key = create ? 'new:' + crypto.randomUUID() : file || reference || 'new:default',
      source = metadata || this.host.assets.textureMetadata(reference);
    let entry = this.drafts.get(key);
    if (entry) {
      entry.apply = apply;
      entry.project = project;
      await this.syncDraft(entry, source);
      if (this.diverged(entry)) entry.conflict ??= entry.hash;
    } else {
      for (const [id, draft] of this.drafts)
        if (!draft.model.dirty && id !== this.currentKey) this.drafts.delete(id);
      if (this.drafts.size >= 3) throw Error('Salve ou feche um rascunho antes de abrir outra textura.');
      entry = {
        key,
        reference,
        file,
        apply,
        project,
        ...(reference && !create
          ? await this.readDraft(reference, file, source)
          : { model: new PixelDocument(16, 16, { name: 'Nova textura' }) }),
      };
      this.drafts.set(key, entry);
    }
    return this.show(entry);
  }
  openDraft(key) {
    return this.show(this.drafts.get(key));
  }
  show(entry) {
    if (this.dialog?.open) this.close();
    this.currentKey = entry.key;
    this.entry = entry;
    this.model = entry.model;
    this.mount();
    this.fit();
    return this.dialog;
  }
  // Always from the file, never from the preview cache: that one follows the disk a moment later.
  async readDraft(reference, file, metadata) {
    if (!file) throw Error('Textura não resolvida.');
    const snapshot = await patientRead(async () =>
      window.studio.imageSnapshot
        ? window.studio.imageSnapshot(file)
        : { data: await window.studio.image(file), hash: null },
    ).catch(error => {
      throw Error(imageFailure(error, { name: reference, file }));
    });
    if (!snapshot?.data) throw Error('Textura não resolvida.');
    const image = new Image();
    image.src = snapshot.data;
    await image.decode().catch(() => {
      throw Error('A imagem não pôde ser lida. O arquivo pode estar incompleto ou corrompido.');
    });
    const width = image.naturalWidth,
      height = image.naturalHeight;
    if (width * height > 1048576 || width > 4096 || height > 4096)
      throw Error(
        'Esta imagem tem ' +
          width +
          ' × ' +
          height +
          ' px e passa do limite de 1 milhão de pixels do editor interno. Use Abrir no editor externo. O arquivo não foi alterado.',
      );
    const canvas = el('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    const model = new PixelDocument(width, height, {
      name: reference.split('/').at(-1),
      pixels: canvas.getContext('2d').getImageData(0, 0, width, height).data,
      metadata,
    });
    canvas.width = canvas.height = 0;
    return { model, metadata, hash: snapshot.hash };
  }
  // One at a time, in order: a reload in flight ends before the next look at the disk.
  syncDraft(entry, metadata = entry.metadata) {
    const run = () => this.reconcile(entry, metadata);
    return (this.syncing = this.syncing.then(run, run));
  }
  async reconcile(entry, metadata) {
    if (!entry.file || !window.studio.imageHash) return;
    let disk;
    try {
      disk = await patientRead(() => window.studio.imageHash(entry.file));
    } catch {
      return;
    }
    const action = draftAction({
      baseline: entry.hash,
      disk,
      dirty: entry.model.dirty || this.diverged(entry),
      painting: entry === this.entry && !!this.gesture,
      stale: JSON.stringify(metadata) !== JSON.stringify(entry.metadata),
    });
    if (action === 'reload') await this.reloadDraft(entry, metadata);
    else if (action === 'later') entry.recheck = true;
    else if (action === 'conflict') entry.conflict = disk;
    else if (action === 'same' && !this.diverged(entry)) entry.conflict = null;
    this.showConflict();
  }
  // Saved as a copy, a draft is clean and holds pixels its own file does not have. It stays this
  // file's draft, because its layers exist nowhere else, and whoever opens it again has to know.
  diverged(entry) {
    return !!entry?.savedAs && entry.model.revision !== 0;
  }
  // For the moments nobody is waiting on the answer: a file that cannot be read keeps the draft.
  followDisk(entry) {
    void this.syncDraft(entry).catch(error => {
      if (entry === this.entry) this.message(readableError(error));
    });
  }
  // `chosen` means the person asked for the file. Otherwise it is the app following the disk, and
  // what the person did while the bytes were on their way is never replaced in silence.
  async reloadDraft(entry, metadata = entry.metadata, { chosen = false } = {}) {
    const { model } = entry,
      { width, height, revision } = model,
      fresh = await this.readDraft(entry.reference, entry.file, metadata);
    if (!chosen && entry.model === model) {
      if (entry === this.entry && this.gesture) {
        entry.recheck = true;
        return;
      }
      if (model.revision !== revision) {
        entry.conflict = fresh.hash;
        return;
      }
    }
    Object.assign(entry, fresh, { conflict: null, savedAs: null });
    if (entry !== this.entry) return;
    this.model = entry.model;
    if (!this.dialog?.open) return;
    if (width !== this.model.width || height !== this.model.height) this.fit();
    this.refresh();
    this.message('Rascunho atualizado com o arquivo do disco.');
  }
  keepDraft() {
    const { entry } = this;
    entry.hash = entry.conflict;
    entry.conflict = entry.savedAs = null;
    this.showConflict();
  }
  showConflict() {
    if (!this.conflictBar) return;
    const { entry } = this;
    this.conflictBar.hidden = !entry?.conflict;
    this.conflictText.textContent = this.diverged(entry)
      ? 'Este rascunho foi salvo como cópia em ' + entry.savedAs + ' e é diferente deste arquivo.'
      : 'O arquivo desta imagem mudou fora do app, e este rascunho tem alterações não salvas.';
  }
  // A draft follows its reference: a copy in the pack now answers for what was a protected file.
  rebind(entry, file) {
    if (this.drafts.has(file)) return;
    this.drafts.delete(entry.key);
    entry.key = entry.file = file;
    this.drafts.set(file, entry);
    if (this.entry === entry) this.currentKey = file;
    if (this.dialog?.open) this.showDrafts();
  }
  filesChanged(changes) {
    for (const entry of [...this.drafts.values()]) {
      const file = entry.file && this.host.assets.texturePath(entry.reference);
      if (file && file !== entry.file) this.rebind(entry, file);
    }
    const open = this.dialog?.open && this.entry?.file?.toLowerCase();
    if (open && changes.some(change => change.path.toLowerCase() === open)) this.followDisk(this.entry);
  }
  action(label, icon, run) {
    const button = el('button');
    button.type = 'button';
    button.title = button.ariaLabel = label;
    button.append(commandIcon(icon));
    button.onclick = () => this.run(run);
    return button;
  }
  run(fn) {
    try {
      const value = fn();
      if (value?.catch) value.catch(error => this.message(readableError(error)));
      return value;
    } catch (error) {
      this.model?.cancel();
      this.gesture = null;
      this.message(readableError(error));
    }
  }
  message(text) {
    this.notice = text;
    if (this.status) this.status.textContent = text;
  }
  mount() {
    const dialog = (this.dialog = el('dialog'));
    dialog.className = 'texture-editor';
    dialog.ariaLabel = 'Editor de texturas';
    const header = el('header'),
      title = el('h2', 'Editor de texturas'),
      drafts = (this.draftSelect = el('select'));
    drafts.ariaLabel = 'Rascunho de textura';
    drafts.dataset.userContent = '';
    drafts.onchange = () => {
      const key = drafts.value;
      this.finishGesture();
      this.currentKey = key;
      this.entry = this.drafts.get(key);
      this.model = this.entry.model;
      this.fit();
      this.refresh();
      this.followDisk(this.entry);
    };
    header.append(
      title,
      drafts,
      this.action('Nova textura', 'new', () => this.dimensionsDialog(true)),
      this.action('Importar imagem', 'folder', () => this.importImage()),
      this.action('Abrir projeto de textura', 'file', () => this.importProject()),
      (this.externalButton = this.action('Abrir no editor externo', 'external', () => this.openExternal())),
      (this.changeExternalButton = this.action('Trocar editor externo', 'settings', () =>
        this.changeExternal(),
      )),
      this.action('Fechar rascunho', 'fileClose', () => this.closeDraft()),
      this.action('Fechar editor', 'close', () => this.close()),
    );
    const conflict = (this.conflictBar = el('div')),
      choice = (label, run) => {
        const button = el('button', label);
        button.type = 'button';
        button.onclick = () => this.run(run);
        return button;
      };
    conflict.className = 'texture-editor-conflict';
    conflict.setAttribute('role', 'alert');
    conflict.hidden = true;
    conflict.append(
      (this.conflictText = el('p')),
      choice('Recarregar do disco', () => this.reloadDraft(this.entry, undefined, { chosen: true })),
      choice('Manter rascunho', () => this.keepDraft()),
    );
    const body = el('div');
    body.className = 'texture-editor-body';
    const tools = (this.tools = el('nav'));
    tools.ariaLabel = 'Ferramentas de textura';
    tools.className = 'texture-editor-tools';
    for (const [id, label, icon, key] of [
      ['selection', 'Seleção retangular', 'region', 'M'],
      ['brush', 'Pincel', 'brush', 'B'],
      ['eraser', 'Borracha', 'eraser', 'E'],
      ['fill', 'Preenchimento', 'fill', 'F'],
      ['picker', 'Conta-gotas', 'picker', 'I'],
      ['line', 'Linha', 'line', 'L'],
      ['rectangle', 'Retângulo · Shift preenche', 'panel', 'R'],
      ['nine', 'Guias nine-slice', 'nine', 'N'],
    ]) {
      const button = this.action(label + ' · ' + key, icon, () => {
        this.finishGesture();
        this.tool = id;
        if (id === 'nine' && !this.model.nine)
          this.model.setNine(
            [1, 1, 1, 1].map((n, i) =>
              Math.min(n, Math.floor((i % 2 ? this.model.height : this.model.width) / 2)),
            ),
          );
        this.refresh();
      });
      button.dataset.textureTool = id;
      tools.append(button);
    }
    const selectionActions = el('div');
    selectionActions.className = 'texture-selection-actions';
    selectionActions.setAttribute('role', 'toolbar');
    selectionActions.ariaLabel = 'Seleção de pixels';
    for (const [label, icon, operation] of [
      ['Selecionar tudo · Ctrl+A', 'region', 'all'],
      ['Remover seleção · Esc', 'close', 'none'],
      ['Copiar região · Ctrl+C', 'duplicate', 'copy'],
      ['Recortar região · Ctrl+X', 'cut', 'cut'],
      ['Colar região · Ctrl+V', 'paste', 'paste'],
      ['Apagar região · Delete', 'trash', 'delete'],
      ['Espelhar horizontalmente', 'flipX', 'flipX'],
      ['Espelhar verticalmente', 'flipY', 'flipY'],
      ['Girar região 90°', 'rotate', 'rotate'],
    ])
      selectionActions.append(this.action(label, icon, () => this.editRegion(operation)));
    const divider = el('hr');
    tools.append(
      divider,
      this.action('Desfazer · Ctrl+Z', 'undo', () => {
        this.model.undo();
        this.refresh();
      }),
      this.action('Refazer · Ctrl+Y', 'redo', () => {
        this.model.redo();
        this.refresh();
      }),
    );
    const color = (this.colorInput = el('input'));
    color.type = 'color';
    color.value = this.color;
    color.title = color.ariaLabel = 'Cor do pincel';
    color.oninput = () => (this.color = color.value);
    tools.append(color);
    this.viewport = el('div');
    this.viewport.className = 'texture-editor-viewport';
    this.viewport.tabIndex = 0;
    this.viewport.ariaLabel = 'Tela de edição da textura';
    this.surface = el('div');
    this.surface.className = 'texture-editor-surface';
    this.canvas = el('canvas');
    this.canvas.ariaLabel = 'Pixels da textura';
    this.overlay = el('div');
    this.overlay.className = 'texture-editor-overlay';
    this.surface.append(this.canvas, this.overlay);
    this.viewport.append(this.surface);
    this.camera = new CanvasCamera({ zoom: this.zoom });
    this.viewport.addEventListener(
      'wheel',
      event => {
        event.preventDefault();
        if (this.gesture) return;
        const r = this.viewport.getBoundingClientRect(),
          delta =
            event.deltaY *
            (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.viewport.clientHeight : 1);
        this.setZoom(this.zoom * Math.exp(-delta * 0.002), {
          x: event.clientX - r.left,
          y: event.clientY - r.top,
        });
      },
      { passive: false },
    );
    const right = el('aside');
    right.className = 'texture-editor-inspector';
    const layerHeader = el('div');
    layerHeader.className = 'texture-editor-layer-actions';
    layerHeader.append(
      el('h3', 'Camadas'),
      this.action('Adicionar camada', 'new', () => {
        this.model.addLayer();
        this.refresh();
      }),
      this.action('Duplicar camada', 'duplicate', () => {
        this.model.addLayer({ duplicate: true });
        this.refresh();
      }),
      this.action('Subir camada', 'up', () => {
        this.model.moveLayer(1);
        this.refresh();
      }),
      this.action('Descer camada', 'down', () => {
        this.model.moveLayer(-1);
        this.refresh();
      }),
      this.action('Excluir camada', 'trash', () => {
        this.model.removeLayer();
        this.refresh();
      }),
    );
    this.layers = el('div');
    this.layers.className = 'texture-editor-layers';
    const name = (this.layerName = el('input'));
    name.ariaLabel = 'Nome da camada';
    name.onchange = () => {
      this.model.layerChange('name', name.value);
      this.refresh();
    };
    this.layerOpacity = this.numberField(right, 'Opacidade da camada', 100, 0, 100, 1, value => {
      this.model.layerChange('opacity', value / 100);
      this.refresh();
    });
    right.prepend(layerHeader, this.layers, name);
    this.alphaInput = this.numberField(
      right,
      'Alpha do pincel',
      this.alpha,
      0,
      255,
      1,
      value => (this.alpha = value),
    );
    this.sizeInput = this.numberField(
      right,
      'Tamanho do pincel',
      this.brushSize,
      1,
      64,
      1,
      value => (this.brushSize = value),
    );
    const nine = el('details');
    nine.className = 'texture-editor-nine';
    this.nineSettings = nine;
    nine.append(el('summary', 'Nine-slice'));
    const enabled = (this.nineEnabled = el('input'));
    enabled.type = 'checkbox';
    enabled.ariaLabel = 'Ativar nine-slice';
    enabled.onchange = () => {
      this.model.setNine(
        enabled.checked
          ? [1, 1, 1, 1].map((n, i) =>
              Math.min(n, Math.floor((i % 2 ? this.model.height : this.model.width) / 2)),
            )
          : null,
      );
      this.refresh();
    };
    const enabledLabel = el('label', 'Ativar nine-slice');
    enabledLabel.prepend(enabled);
    nine.append(enabledLabel);
    this.edgeInputs = ['Esquerda', 'Topo', 'Direita', 'Base'].map((label, i) =>
      this.numberField(nine, label, 0, 0, 4096, 1, value => {
        const next = [...(this.model.nine || [0, 0, 0, 0])];
        next[i] = value;
        this.model.setNine(next);
        this.refresh();
      }),
    );
    this.ninePreviews = el('div');
    this.ninePreviews.className = 'texture-editor-nine-previews';
    this.previewCanvases = [el('canvas'), el('canvas'), el('canvas')];
    this.previewCanvases.forEach((canvas, i) => {
      canvas.ariaLabel = 'Prévia nine-slice ' + (i + 1);
      this.ninePreviews.append(canvas);
    });
    nine.append(
      this.ninePreviews,
      this.action('Testar nine-slice em outros tamanhos', 'maximize', () => {
        this.png();
        return new NineSliceViewer().open(this.canvas, this.model.nine, this.model.nativeMetadata());
      }),
    );
    const selectionPanel = el('details');
    selectionPanel.className = 'texture-selection-panel';
    selectionPanel.open = true;
    selectionPanel.append(el('summary', 'Seleção'), selectionActions);
    right.append(
      selectionPanel,
      nine,
      this.action('Tamanho da textura', 'resize', () => this.dimensionsDialog(false)),
    );
    const palette = texturePalette({
      colors: this.paletteColors,
      pixels: () => this.model.composite(),
      current: () => wordRGBA(this.selectedColor()),
      change: colors => (this.paletteColors = colors),
      pick: rgba => {
        this.color =
          '#' +
          rgba
            .slice(0, 3)
            .map(n => n.toString(16).padStart(2, '0'))
            .join('');
        this.alpha = rgba[3];
        this.colorInput.value = this.color;
        this.alphaInput.value = this.alpha;
        this.colorPicker?.sync();
      },
    });
    this.colorPicker = colorGradientPicker({
      get: () => wordRGBA(this.selectedColor()),
      pick: rgba => {
        this.color =
          '#' +
          rgba
            .slice(0, 3)
            .map(n => n.toString(16).padStart(2, '0'))
            .join('');
        this.alpha = rgba[3];
        this.colorInput.value = this.color;
        this.alphaInput.value = this.alpha;
      },
    });
    palette.appendColorPicker(this.colorPicker);
    body.append(tools, palette, this.viewport, right);
    const footer = el('footer'),
      zoomLabel = el('label');
    zoomLabel.title = 'Zoom da textura';
    zoomLabel.append(commandIcon('fit'));
    const zoom = (this.zoomInput = el('input'));
    zoom.type = 'range';
    zoom.min = 0.0625;
    zoom.max = 128;
    zoom.step = 0.0625;
    zoom.value = this.zoom;
    zoom.ariaLabel = 'Zoom da textura';
    zoom.oninput = () => this.setZoom(Number(zoom.value));
    zoomLabel.append(zoom);
    const grid = (this.grid = el('input'));
    grid.type = 'checkbox';
    grid.checked = true;
    grid.ariaLabel = 'Grade de pixels';
    grid.onchange = () => this.paint();
    const gridLabel = el('label');
    gridLabel.title = 'Grade de pixels';
    gridLabel.append(commandIcon('grid'), grid);
    const savePath = (this.savePath = el('input'));
    savePath.type = 'text';
    savePath.ariaLabel = 'Nome e caminho da imagem no pack';
    savePath.placeholder = 'textures/ui/minha_imagem.png';
    savePath.title =
      'Nome e caminho dentro do pack · vazio abre a escolha de destino · não substitui arquivos';
    savePath.value = this.entry.outputPath || '';
    savePath.oninput = () => (this.entry.outputPath = savePath.value);
    this.status = el('output');
    this.status.setAttribute('role', 'status');
    footer.append(
      zoomLabel,
      gridLabel,
      this.action('Ajustar textura', 'fit', () => this.fit()),
      this.status,
      savePath,
      this.action('Salvar projeto com camadas', 'file', () => this.saveProject()),
      this.action('Exportar PNG', 'image', () => this.exportPNG()),
      this.action('Salvar cópia no pack', 'save', () => this.save(false)),
      (this.applyButton = this.action('Salvar cópia e aplicar ao controle', 'apply', () => this.save(true))),
    );
    dialog.append(header, conflict, body, footer);
    document.body.append(dialog);
    dialog.oncancel = e => {
      e.preventDefault();
      this.close();
    };
    dialog.addEventListener('keydown', e => this.keydown(e));
    dialog.addEventListener('keyup', e => {
      if (e.code === 'Space') this.panKey = false;
      if (e.key === 'Alt') {
        e.preventDefault();
        this.releaseTemporaryPicker();
      }
    });
    this.onWindowBlur = () => {
      this.releaseTemporaryPicker();
      this.panKey = false;
    };
    window.addEventListener('blur', this.onWindowBlur);
    this.viewport.onpointerdown = e => this.run(() => this.down(e));
    this.viewport.onpointermove = e => this.run(() => this.move(e));
    this.viewport.onpointerup = e => this.run(() => this.up(e));
    this.viewport.onpointercancel = () => this.finishGesture(true);
    this.viewport.oncontextmenu = e => e.preventDefault();
    dialog.showModal();
    this.refresh();
    this.viewport.focus();
    window.studio
      .externalTexture?.({ action: 'status' })
      .then(editor => {
        this.externalLabel = editor?.label;
        this.labelExternal();
      })
      .catch(() => {});
  }
  numberField(parent, label, value, min, max, step, change) {
    const wrap = el('label', label),
      input = el('input');
    wrap.className = 'texture-editor-field';
    input.type = 'number';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.ariaLabel = label;
    input.onchange = () =>
      this.run(() => {
        const next = Number(input.value);
        if (!Number.isFinite(next) || next < min || next > max || (step === 1 && !Number.isInteger(next)))
          throw Error('Valor fora do intervalo.');
        change(next);
      });
    wrap.append(input);
    parent.append(wrap);
    return input;
  }
  setZoom(value, point) {
    if (!this.camera) return;
    this.zoom = this.camera.zoomAt(
      value,
      point || { x: this.viewport.clientWidth / 2, y: this.viewport.clientHeight / 2 },
    );
    this.zoomInput.value = this.zoom;
    this.zoomInput.title = Math.round(this.zoom * 10000) / 100 + '%';
    this.paint();
  }
  placeSurface() {
    if (this.surface && this.camera)
      this.surface.style.transform = 'translate(' + this.camera.x + 'px,' + this.camera.y + 'px)';
  }
  fit() {
    if (!this.viewport) return;
    this.camera.fit(
      this.viewport.clientWidth,
      this.viewport.clientHeight,
      this.model.width,
      this.model.height,
    );
    this.zoom = this.camera.zoom;
    this.zoomInput.value = this.zoom;
    this.paint();
  }
  point(event) {
    const r = this.surface.getBoundingClientRect();
    return {
      x: Math.floor((event.clientX - r.left) / this.zoom),
      y: Math.floor((event.clientY - r.top) / this.zoom),
    };
  }
  selectedColor() {
    return rgbaWord(
      parseInt(this.color.slice(1, 3), 16),
      parseInt(this.color.slice(3, 5), 16),
      parseInt(this.color.slice(5, 7), 16),
      this.alpha,
    );
  }
  down(event) {
    if (event.button > 2) return;
    this.viewport.focus();
    if (texturePanButton(event.button) || (event.button === 0 && this.panKey)) {
      this.gesture = {
        pan: true,
        x: event.clientX,
        y: event.clientY,
        left: this.camera.x,
        top: this.camera.y,
      };
      this.viewport.classList.add('panning');
      this.viewport.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    const p = this.point(event);
    if (this.model.index(p.x, p.y) < 0) return;
    this.viewport.setPointerCapture(event.pointerId);
    event.preventDefault();
    if (
      this.temporaryPicker ||
      (event.altKey && !event.ctrlKey && !event.metaKey) ||
      this.tool === 'picker'
    ) {
      const data = this.model.composite(),
        i = this.model.index(p.x, p.y) * 4;
      this.color =
        '#' + [data[i], data[i + 1], data[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
      this.alpha = data[i + 3];
      this.colorInput.value = this.color;
      this.alphaInput.value = this.alpha;
      this.colorPicker?.sync();
      return;
    }
    if (this.tool === 'selection') {
      const r = this.model.selection,
        moving = r && this.model.selected(p.x, p.y) && !event.shiftKey;
      this.gesture = {
        selection: true,
        start: p,
        from: r && { ...r },
        moving,
        source: moving ? this.model.copyRegion() : null,
      };
      if (moving) this.model.begin();
      else this.model.selection = this.model.selectionRect(p);
      this.paint();
      return;
    }
    if (this.tool === 'nine') {
      const edges = this.model.nine || [0, 0, 0, 0],
        lines = [
          { i: 0, d: Math.abs(p.x - edges[0]) },
          { i: 2, d: Math.abs(p.x - (this.model.width - edges[2])) },
          { i: 1, d: Math.abs(p.y - edges[1]) },
          { i: 3, d: Math.abs(p.y - (this.model.height - edges[3])) },
        ].sort((a, b) => a.d - b.d);
      this.gesture = { nine: true, index: lines[0].i, from: [...edges], edges: [...edges] };
      return;
    }
    this.model.begin();
    this.gesture = {
      start: p,
      last: p,
      tool: this.tool,
      color: this.tool === 'eraser' ? 0 : this.selectedColor(),
      size: this.brushSize,
    };
    if (this.tool === 'fill') {
      this.model.fill(p.x, p.y, this.gesture.color);
      this.finishGesture();
      return;
    }
    if (['brush', 'eraser'].includes(this.tool))
      this.model.paint(p.x, p.y, this.gesture.color, this.brushSize);
    this.paint();
  }
  move(event) {
    const p = this.point(event),
      g = this.gesture;
    if (!g) {
      if (this.status && !this.notice)
        this.status.textContent = this.model.width + ' × ' + this.model.height + ' px · ' + p.x + ', ' + p.y;
      return;
    }
    if (g.pan) {
      this.camera.x = g.left + event.clientX - g.x;
      this.camera.y = g.top + event.clientY - g.y;
      this.placeSurface();
      return;
    }
    if (g.selection) {
      if (g.moving) {
        this.model.layer.pixels.set(this.model.transaction.pixels);
        this.model.selection = { ...g.from };
        this.model.clearRegion();
        const x = Math.max(0, Math.min(this.model.width - g.source.width, g.from.x + p.x - g.start.x)),
          y = Math.max(0, Math.min(this.model.height - g.source.height, g.from.y + p.y - g.start.y));
        this.model.writeRegion(g.source, x, y);
      } else this.model.selection = this.model.selectionRect(g.start, p);
      this.queuePaint();
      return;
    }
    if (g.nine) {
      const next = [...g.from],
        i = g.index,
        limit = i % 2 ? this.model.height : this.model.width,
        at = i % 2 ? p.y : p.x;
      next[i] = Math.max(0, Math.min(limit - next[(i + 2) % 4], i >= 2 ? limit - at : at));
      g.edges = next;
      this.paint();
      return;
    }
    if (['brush', 'eraser'].includes(g.tool)) this.model.line(g.last.x, g.last.y, p.x, p.y, g.color, g.size);
    else {
      this.model.layer.pixels.set(this.model.transaction.pixels);
      if (g.tool === 'line') this.model.line(g.start.x, g.start.y, p.x, p.y, g.color, g.size);
      else if (g.tool === 'rectangle')
        this.model.rectangle(g.start, p, g.color, { filled: event.shiftKey, size: g.size });
    }
    g.last = p;
    this.queuePaint();
  }
  up(event) {
    if (this.gesture && !this.gesture.pan) this.move(event);
    this.finishGesture();
  }
  finishGesture(cancel = false) {
    const g = this.gesture;
    if (!g) return;
    if (g.pan) {
      if (cancel) {
        this.camera.x = g.left;
        this.camera.y = g.top;
        this.placeSurface();
      }
      this.gesture = null;
      this.viewport.classList.remove('panning');
      this.afterGesture();
      return;
    }
    if (g.selection && cancel) {
      this.model.cancel();
      this.model.selection = g.from;
    } else if (g.nine && !cancel) this.model.setNine(g.edges);
    else if (cancel) this.model.cancel();
    else this.model.commit();
    this.gesture = null;
    this.metrics.gestures++;
    this.refresh();
    this.afterGesture();
  }
  // The disk may have changed while the stroke was in progress.
  afterGesture() {
    if (!this.entry?.recheck) return;
    this.entry.recheck = false;
    this.followDisk(this.entry);
  }
  queuePaint() {
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        if (this.dialog?.open) this.paint();
      });
  }
  paint() {
    if (!this.canvas) return;
    this.placeSurface();
    const { width, height } = this.model;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.canvas.getContext('2d').putImageData(new ImageData(this.model.composite(), width, height), 0, 0);
    this.surface.style.width = width * this.zoom + 'px';
    this.surface.style.height = height * this.zoom + 'px';
    this.canvas.style.width = width * this.zoom + 'px';
    this.canvas.style.height = height * this.zoom + 'px';
    this.overlay.replaceChildren();
    this.overlay.classList.toggle('pixel-grid', this.grid.checked && this.zoom >= 6);
    this.overlay.style.backgroundSize = this.zoom + 'px ' + this.zoom + 'px';
    const edges = this.gesture?.nine ? this.gesture.edges : this.model.nine;
    if (edges) {
      for (const [i, edge] of edges.entries()) {
        const line = el('div');
        line.className = 'texture-nine-guide ' + (i % 2 ? 'horizontal' : 'vertical');
        line.dataset.edge = String(i);
        line.style[i % 2 ? 'top' : 'left'] =
          (i >= 2 ? (i % 2 ? height : width) - edge : edge) * this.zoom + 'px';
        this.overlay.append(line);
      }
      this.paintNine(edges);
    }
    const region = this.model.selection;
    if (region) {
      const box = el('div');
      box.className = 'texture-pixel-selection';
      Object.assign(box.style, {
        left: region.x * this.zoom + 'px',
        top: region.y * this.zoom + 'px',
        width: region.width * this.zoom + 'px',
        height: region.height * this.zoom + 'px',
      });
      this.overlay.append(box);
    }
    this.metrics.paints++;
  }
  paintNine(edges = this.model.nine) {
    if (!edges) return;
    const w = this.model.width,
      h = this.model.height,
      metadata =
        JSON.stringify(edges) === JSON.stringify(this.model.nine)
          ? this.model.nativeMetadata()
          : { nineslice_size: edges, base_size: [w, h] };
    for (const [i, canvas] of this.previewCanvases.entries()) {
      canvas.width = [96, 180, 96][i];
      canvas.height = [40, 40, 100][i];
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      for (const part of nineSlices(
        w,
        h,
        canvas.width,
        canvas.height,
        metadata.nineslice_size ?? edges,
        metadata.base_size || [w, h],
      ) || [])
        ctx.drawImage(this.canvas, part.sx, part.sy, part.sw, part.sh, part.dx, part.dy, part.dw, part.dh);
    }
  }
  refresh() {
    if (!this.dialog?.open) return;
    this.notice = '';
    const model = this.model;
    this.showDrafts();
    if (this.savePath && document.activeElement !== this.savePath)
      this.savePath.value = this.entry.outputPath || '';
    this.refreshToolState();
    this.layers.replaceChildren();
    for (const layer of [...model.layers].reverse()) {
      const row = el('div');
      row.className = 'texture-editor-layer';
      const visible = el('input');
      visible.type = 'checkbox';
      visible.checked = layer.visible;
      visible.ariaLabel = 'Visibilidade · ' + layer.name;
      visible.onchange = () =>
        this.run(() => {
          model.active = layer.id;
          model.layerChange('visible', visible.checked);
          this.refresh();
        });
      const select = el('button', layer.name);
      select.dataset.userContent = '';
      select.setAttribute('aria-pressed', String(layer.id === model.active));
      select.onclick = () => {
        this.finishGesture();
        model.active = layer.id;
        this.refresh();
      };
      row.append(visible, select);
      this.layers.append(row);
    }
    this.layerName.value = model.layer.name;
    this.layerOpacity.value = Math.round(model.layer.opacity * 100);
    this.nineEnabled.checked = !!model.nine;
    this.edgeInputs.forEach((input, i) => {
      input.disabled = !model.nine;
      input.max = i % 2 ? model.height : model.width;
      input.value = model.nine?.[i] || 0;
    });
    this.ninePreviews.hidden = !model.nine;
    if (this.tool === 'nine') this.nineSettings.open = true;
    this.applyButton.disabled = !this.entry.apply;
    this.labelExternal();
    this.showConflict();
    this.status.textContent =
      model.width + ' × ' + model.height + ' px · ' + model.layers.length + ' camada(s)';
    this.paint();
  }
  showDrafts() {
    this.draftSelect.replaceChildren(
      ...[...this.drafts].map(
        ([key, entry]) => new Option((entry.model.dirty ? '• ' : '') + entry.model.name, key),
      ),
    );
    this.draftSelect.value = this.currentKey;
  }
  labelExternal() {
    if (!this.externalButton) return;
    const available = typeof window.studio.externalTexture === 'function',
      label = this.externalLabel;
    this.externalButton.disabled = this.changeExternalButton.disabled = !available;
    this.externalButton.title =
      (this.host.translate?.('Abrir no editor externo') || 'Abrir no editor externo') +
      (label ? ' · ' + label : '');
    this.externalButton.setAttribute('aria-description', label || '');
    this.externalButton.classList.add('texture-editor-external');
  }
  editRegion(operation) {
    this.finishGesture();
    const model = this.model;
    if (operation === 'all') {
      model.selection = { x: 0, y: 0, width: model.width, height: model.height };
    } else if (operation === 'none') model.selection = null;
    else if (operation === 'copy') this.clipboard = model.copyRegion();
    else {
      if (operation === 'paste' && !this.clipboard) return;
      model.begin();
      try {
        if (operation === 'cut') {
          this.clipboard = model.copyRegion();
          model.clearRegion();
        } else if (operation === 'delete') model.clearRegion();
        else if (operation === 'paste') {
          const r = model.selection;
          model.writeRegion(this.clipboard, r?.x || 0, r?.y || 0);
        } else model.transformRegion(operation);
        model.commit();
      } catch (error) {
        model.cancel();
        throw error;
      }
    }
    this.refresh();
  }
  nudgeRegion(dx, dy) {
    if (!this.model.selection) return;
    this.finishGesture();
    const model = this.model,
      region = model.copyRegion(),
      x = region.x + dx,
      y = region.y + dy;
    if (x < 0 || y < 0 || x + region.width > model.width || y + region.height > model.height) return;
    model.begin();
    try {
      model.clearRegion();
      model.writeRegion(region, x, y);
      model.commit();
    } catch (error) {
      model.cancel();
      throw error;
    }
    this.refresh();
  }
  keydown(event) {
    event.stopPropagation();
    const typing = event.target.matches('input,select,textarea');
    const action = shortcutAction(event);
    if (!typing && ['undo', 'redo', 'save', 'saveAs'].includes(action)) {
      event.preventDefault();
      if (action === 'save' || action === 'saveAs') this.run(() => this.save(false));
      else {
        this.finishGesture();
        this.model[action]();
        this.refresh();
      }
      return;
    }
    if (typing) return;
    if (event.key === 'Alt' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      this.temporaryPicker = true;
      this.refreshToolState();
      return;
    }
    const region = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' ? 'all' : action;
    if (['all', 'copy', 'cut', 'paste'].includes(region)) {
      event.preventDefault();
      this.run(() => this.editRegion(region));
      return;
    }
    if (action === 'remove' && this.model.selection) {
      event.preventDefault();
      this.run(() => this.editRegion('delete'));
      return;
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (step && this.model.selection) {
      event.preventDefault();
      this.run(() => this.nudgeRegion(step[0], step[1]));
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      this.panKey = true;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.gesture) this.finishGesture(true);
      else if (this.model.selection) {
        this.model.selection = null;
        this.paint();
      } else this.close();
    }
    const tool = {
      m: 'selection',
      b: 'brush',
      e: 'eraser',
      f: 'fill',
      i: 'picker',
      l: 'line',
      r: 'rectangle',
      n: 'nine',
    }[event.key.toLowerCase()];
    if (tool) {
      event.preventDefault();
      this.tools.querySelector('[data-texture-tool="' + tool + '"]').click();
    }
  }
  dimensionsDialog(create) {
    const dialog = el('dialog');
    dialog.className = 'texture-editor-dimensions';
    dialog.ariaLabel = create ? 'Nova textura' : 'Tamanho da textura';
    dialog.append(el('h2', dialog.ariaLabel));
    let width = this.model.width,
      height = this.model.height,
      scale = false;
    this.numberField(dialog, 'Largura', create ? 16 : width, 1, 4096, 1, v => (width = v));
    this.numberField(dialog, 'Altura', create ? 16 : height, 1, 4096, 1, v => (height = v));
    if (create) width = height = 16;
    else {
      const check = el('input');
      check.type = 'checkbox';
      check.ariaLabel = 'Redimensionar pixels';
      const label = el('label', 'Redimensionar pixels');
      label.prepend(check);
      check.onchange = () => (scale = check.checked);
      dialog.append(label);
    }
    const error = el('p'),
      apply = this.action(create ? 'Criar textura' : 'Aplicar tamanho', 'apply', () => {
        try {
          this.finishGesture();
          if (create) {
            if (this.drafts.size >= 3)
              throw Error('Salve ou feche um rascunho antes de criar outra textura.');
            const key = 'new:' + crypto.randomUUID(),
              model = new PixelDocument(width, height, { name: 'Nova textura' });
            this.entry = { key, model };
            this.drafts.set(key, this.entry);
            this.currentKey = key;
            this.model = model;
          } else this.model.resize(width, height, { scale });
          dialog.close();
          dialog.remove();
          this.fit();
          this.refresh();
        } catch (e) {
          error.textContent = e.message;
        }
      });
    dialog.append(
      error,
      apply,
      this.action('Cancelar', 'close', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
  async importImage() {
    if (this.localImageImport) return this.localImageImport();
    const input = el('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg';
    input.onchange = () =>
      this.run(async () => {
        const file = input.files[0];
        if (!file) return;
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 16 * 1048576)
          throw Error('Escolha PNG/JPEG de até 16 MiB.');
        const image = new Image();
        image.src = await new Promise(resolve => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.readAsDataURL(file);
        });
        await decodeImage(image);
        if (image.naturalWidth * image.naturalHeight > 1048576)
          throw Error('A imagem excede 1 milhão de pixels.');
        const canvas = el('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        const model = new PixelDocument(canvas.width, canvas.height, {
          name: file.name,
          pixels: canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
        });
        this.addDraft(model);
      });
    input.click();
  }
  addDraft(model) {
    if (this.drafts.size >= 3) throw Error('Salve ou feche um rascunho antes de abrir outra textura.');
    const key = 'new:' + crypto.randomUUID();
    this.entry = { key, model };
    this.drafts.set(key, this.entry);
    this.currentKey = key;
    this.model = model;
    this.fit();
    this.refresh();
  }
  async importProject() {
    const input = el('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = () =>
      this.run(async () => {
        const file = input.files[0];
        if (!file) return;
        if (file.size > 32 * 1048576) throw Error('Projeto de textura maior que 32 MiB.');
        this.addDraft(PixelDocument.fromProject(JSON.parse(await file.text())));
      });
    input.click();
  }
  // Devolve false se a pessoa cancelou o destino: o rascunho segue alterado.
  async saveProject(entry = this.entry) {
    if (entry === this.entry) this.finishGesture();
    const { model } = entry,
      revision = model.revision,
      text = JSON.stringify(model.project());
    if (text.length > 32 * 1048576)
      throw Error('Projeto de textura maior que 32 MiB. Exporte o PNG ou reduza camadas.');
    if (!window.studio.saveTextureProject)
      download(new Blob([text], { type: 'application/json' }), model.name + '.bedrock-ui-texture.json');
    else if (!(await window.studio.saveTextureProject({ name: model.name, text }))) return false;
    if (model.revision === revision) model.markSaved();
    this.refresh();
    return true;
  }
  png() {
    this.finishGesture();
    this.paint();
    return this.canvas.toDataURL('image/png');
  }
  async exportPNG() {
    const data = this.png();
    if (window.studio.renderExport) await window.studio.renderExport({ format: 'png', data });
    else {
      const bytes = Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0));
      download(new Blob([bytes], { type: 'image/png' }), this.model.name + '.png');
    }
    this.message('PNG exportado · rascunho com camadas preservado.');
  }
  async openExternal() {
    if (this.externalBusy) return;
    this.externalBusy = true;
    try {
      this.finishGesture();
      const { entry } = this;
      if (!entry.reference && (!(await this.save(true)) || this.entry !== entry)) return;
      const unsaved = entry.model.dirty || this.diverged(entry),
        opened = await this.host.external(entry.reference);
      if (!opened) return;
      this.externalLabel = opened.label;
      this.labelExternal();
      if (this.entry !== entry) return;
      this.message(
        unsaved
          ? 'O editor externo recebeu o arquivo salvo, sem as alterações deste rascunho · ' + opened.label
          : opened.message,
      );
    } finally {
      this.externalBusy = false;
    }
  }
  // A new texture has no file until it is saved. From then on it is that file's draft, so opening
  // it in the external editor again does not save another copy.
  async adoptSaved(entry, saved) {
    const file = this.host.assets.texturePath(saved.texture);
    entry.reference = saved.texture;
    entry.metadata = this.host.assets.textureMetadata(saved.texture);
    entry.model.name = saved.texture.split('/').at(-1);
    if (!file) return;
    entry.hash = await patientRead(async () => (await window.studio.imageHash?.(file)) ?? null).catch(
      () => null,
    );
    entry.file = file;
    this.rebind(entry, file);
  }
  async changeExternal() {
    const editor = await window.studio.externalTexture({ action: 'choose' });
    if (!editor) return;
    this.externalLabel = editor.label;
    this.labelExternal();
    this.message('Editor externo trocado · ' + editor.label);
  }
  async chooseSavePath() {
    const path = await chooseTexturePath({
      reference: this.entry.reference,
      current: this.savePath.value,
      root: this.host.assets.project,
    });
    if (!path) return false;
    this.savePath.value = path;
    this.entry.outputPath = path;
    return true;
  }
  async save(apply) {
    if (this.saving) return;
    this.saving = true;
    try {
      if (!this.savePath.value.trim() && !(await this.chooseSavePath())) return;
      const { entry } = this;
      // The copy must not be born from pixels the file left behind.
      await this.syncDraft(entry);
      const png = this.png(),
        model = this.model,
        revision = model.revision,
        result = await window.studio.derivedTexture({
          png,
          metadata: model.nativeMetadata(),
          root: this.host.assets.project,
          relative: textureOutputPath(this.savePath.value.trim()) + '.png',
        });
      if (!result) return;
      await this.host.adopt(result.folder);
      if (this.entry !== entry || this.model !== model || model.revision !== revision)
        throw Error('A textura mudou durante o salvamento; a cópia foi preservada.');
      if (apply && entry.apply) await entry.apply({ ...result, nineChanged: model.nineChanged });
      model.markSaved();
      // A copy saved where the reference now resolves is no copy: it is the draft's own file.
      const { assets } = this.host;
      if (entry.file && assets.texturePath(entry.reference) !== assets.texturePath(result.texture))
        entry.savedAs = result.texture;
      else await this.adoptSaved(entry, result);
      this.refresh();
      this.message('Cópia salva · ' + result.texture);
      return result;
    } finally {
      this.saving = false;
    }
  }
  closeDraft() {
    const remove = () => {
      this.drafts.delete(this.currentKey);
      this.host.changed?.();
      const next = this.drafts.values().next().value;
      if (!next) {
        this.close();
        return;
      }
      this.entry = next;
      this.currentKey = next.key;
      this.model = next.model;
      this.fit();
      this.refresh();
    };
    if (!this.model.dirty) return remove();
    const dialog = el('dialog');
    dialog.className = 'texture-editor-confirm';
    dialog.ariaLabel = 'Fechar rascunho';
    dialog.append(
      el('h2', 'Rascunho não salvo'),
      el('p', 'Salve o projeto com camadas ou descarte este rascunho.'),
      this.action('Salvar projeto e fechar', 'save', async () => {
        if (!(await this.saveProject())) return;
        dialog.close();
        dialog.remove();
        remove();
      }),
      this.action('Descartar rascunho', 'trash', () => {
        dialog.close();
        dialog.remove();
        remove();
      }),
      this.action('Continuar editando', 'close', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
  refreshToolState() {
    const active = this.temporaryPicker ? 'picker' : this.tool;
    for (const button of this.tools?.querySelectorAll('[data-texture-tool]') || [])
      button.setAttribute('aria-pressed', String(button.dataset.textureTool === active));
    this.viewport?.classList.toggle('temporary-picker', !!this.temporaryPicker);
  }
  releaseTemporaryPicker() {
    this.temporaryPicker = false;
    this.refreshToolState();
  }
  close() {
    this.releaseTemporaryPicker();
    if (this.onWindowBlur) window.removeEventListener('blur', this.onWindowBlur);
    this.onWindowBlur = null;
    this.finishGesture();
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.dialog) {
      this.dialog.close();
      this.dialog.remove();
    }
    this.dialog = null;
    this.canvas = null;
    this.panKey = false;
  }
}
