const MAX_PIXELS = 1048576,
  MAX_SIDE = 4096,
  MAX_LAYERS = 8,
  HISTORY_BYTES = 24 * 1024 * 1024;
const dimensions = (w, h) => {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w > MAX_SIDE ||
    h > MAX_SIDE ||
    w * h > MAX_PIXELS
  )
    throw Error('Use dimensões de 1 a 4096 px e até 1 milhão de pixels.');
};
let serial = 0;
export const rgbaWord = (r, g, b, a = 255) =>
  (Math.round(r) & 255) |
  ((Math.round(g) & 255) << 8) |
  ((Math.round(b) & 255) << 16) |
  ((Math.round(a) & 255) << 24);
export const wordRGBA = word => [word & 255, (word >>> 8) & 255, (word >>> 16) & 255, word >>> 24];
export function sliceEdges(border, w, h, base = [w, h]) {
  const b =
    typeof border === 'number'
      ? [border, border, border, border]
      : Array.isArray(border) && border.length === 2
        ? [...border, ...border]
        : border;
  if (!Array.isArray(b) || b.length !== 4 || b.some(v => !Number.isFinite(Number(v)) || Number(v) < 0))
    return [0, 0, 0, 0];
  const bw = Number(base?.[0]) || w,
    bh = Number(base?.[1]) || h;
  return b.map((v, i) => Math.max(0, Math.round(Number(v) * (i % 2 ? h / bh : w / bw))));
}
// Avisa de forma síncrona quando um rascunho muda, como documentChanges faz com o JSON.
export const pixelDocumentChanges = new Set();
export class PixelDocument {
  constructor(width = 16, height = 16, { pixels, name = 'Textura', metadata = {} } = {}) {
    dimensions(width, height);
    if (pixels && pixels.length !== width * height * 4) throw Error('Dados da textura incompletos.');
    this.width = width;
    this.height = height;
    this.name = name;
    this.metadata = structuredClone(metadata);
    this.layers = [
      {
        id: 'pixel_' + ++serial,
        name: 'Camada 1',
        visible: true,
        opacity: 1,
        pixels: pixels ? new Uint32Array(new Uint8Array(pixels).buffer) : new Uint32Array(width * height),
      },
    ];
    this.active = this.layers[0].id;
    this.nine = Object.hasOwn(metadata, 'nineslice_size')
      ? sliceEdges(metadata.nineslice_size, width, height, metadata.base_size)
      : null;
    this.past = [];
    this.future = [];
    this.historyBytes = 0;
    this.revision = 0;
    this.savedRevision = 0;
  }
  get layer() {
    return this.layers.find(l => l.id === this.active) || this.layers[0];
  }
  selectionRect(a, b = a) {
    const x = Math.max(0, Math.min(this.width - 1, Math.floor(Math.min(a.x, b.x)))),
      y = Math.max(0, Math.min(this.height - 1, Math.floor(Math.min(a.y, b.y))));
    return {
      x,
      y,
      width: Math.max(1, Math.min(this.width - 1, Math.floor(Math.max(a.x, b.x))) - x + 1),
      height: Math.max(1, Math.min(this.height - 1, Math.floor(Math.max(a.y, b.y))) - y + 1),
    };
  }
  selected(x, y) {
    const r = this.selection;
    return !r || (x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height);
  }
  copyRegion() {
    const r = this.selection || { x: 0, y: 0, width: this.width, height: this.height },
      pixels = new Uint32Array(r.width * r.height);
    for (let y = 0; y < r.height; y++)
      pixels.set(
        this.layer.pixels.subarray((r.y + y) * this.width + r.x, (r.y + y) * this.width + r.x + r.width),
        y * r.width,
      );
    return { ...r, pixels };
  }
  writeRegion(region, x, y) {
    if (!this.layer.visible) throw Error('Ative a visibilidade da camada antes de editar.');
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      y < 0 ||
      x + region.width > this.width ||
      y + region.height > this.height
    )
      throw Error('A região deve caber inteiramente na textura.');
    for (let yy = 0; yy < region.height; yy++)
      this.layer.pixels.set(
        region.pixels.subarray(yy * region.width, (yy + 1) * region.width),
        (y + yy) * this.width + x,
      );
    this.selection = { x, y, width: region.width, height: region.height };
  }
  clearRegion() {
    if (!this.layer.visible) throw Error('Ative a visibilidade da camada antes de editar.');
    const r = this.selection || { x: 0, y: 0, width: this.width, height: this.height };
    for (let y = r.y; y < r.y + r.height; y++)
      this.layer.pixels.fill(0, y * this.width + r.x, y * this.width + r.x + r.width);
  }
  transformRegion(kind) {
    const source = this.copyRegion(),
      rotate = kind === 'rotate',
      width = rotate ? source.height : source.width,
      height = rotate ? source.width : source.height;
    if (!['flipX', 'flipY', 'rotate'].includes(kind)) throw Error('Transformação inválida.');
    if (source.x + width > this.width || source.y + height > this.height)
      throw Error('A região girada não cabe na textura. Mova a seleção antes de girar.');
    const pixels = new Uint32Array(width * height);
    for (let y = 0; y < source.height; y++)
      for (let x = 0; x < source.width; x++) {
        const xx = rotate ? source.height - 1 - y : kind === 'flipX' ? source.width - 1 - x : x,
          yy = rotate ? x : kind === 'flipY' ? source.height - 1 - y : y;
        pixels[yy * width + xx] = source.pixels[y * source.width + x];
      }
    this.clearRegion();
    this.writeRegion({ width, height, pixels }, source.x, source.y);
  }
  get dirty() {
    return this.revision !== this.savedRevision;
  }
  markSaved() {
    this.savedRevision = this.revision;
    this.changed();
  }
  changed() {
    for (const changed of pixelDocumentChanges) changed(this);
  }
  index(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    return x >= 0 && y >= 0 && x < this.width && y < this.height ? y * this.width + x : -1;
  }
  begin() {
    if (this.transaction) return;
    this.transaction = { layer: this.layer.id, pixels: this.layer.pixels.slice() };
    this.changed();
  }
  commit() {
    const tx = this.transaction;
    if (!tx) return false;
    this.transaction = null;
    const layer = this.layers.find(l => l.id === tx.layer);
    let count = 0;
    for (let i = 0; i < tx.pixels.length; i++) if (tx.pixels[i] !== layer.pixels[i]) count++;
    if (!count) {
      this.changed();
      return false;
    }
    const indices = new Uint32Array(count),
      from = new Uint32Array(count),
      to = new Uint32Array(count);
    for (let i = 0, k = 0; i < tx.pixels.length; i++)
      if (tx.pixels[i] !== layer.pixels[i]) {
        indices[k] = i;
        from[k] = tx.pixels[i];
        to[k++] = layer.pixels[i];
      }
    this.record({ kind: 'pixels', layer: layer.id, indices, from, to, bytes: count * 12 });
    return true;
  }
  cancel() {
    const tx = this.transaction;
    if (!tx) return;
    const layer = this.layers.find(l => l.id === tx.layer);
    if (layer) layer.pixels.set(tx.pixels);
    this.transaction = null;
    this.changed();
  }
  record(command) {
    this.future = [];
    command.before = this.revision;
    command.after = ++serial;
    this.revision = command.after;
    this.past.push(command);
    this.historyBytes += command.bytes || 256;
    while (this.historyBytes > HISTORY_BYTES && this.past.length > 1) {
      const old = this.past.shift();
      this.historyBytes -= old.bytes || 256;
    }
    this.changed();
  }
  paint(x, y, color, size = 1) {
    const layer = this.layer;
    if (!layer.visible) throw Error('Ative a visibilidade da camada antes de desenhar.');
    const radius = Math.floor(Math.max(1, Math.min(64, size)) / 2);
    for (let yy = Math.floor(y) - radius; yy < Math.floor(y) - radius + size; yy++)
      for (let xx = Math.floor(x) - radius; xx < Math.floor(x) - radius + size; xx++) {
        const i = this.index(xx, yy);
        if (i >= 0 && this.selected(xx, yy)) layer.pixels[i] = color >>> 0;
      }
  }
  line(x0, y0, x1, y1, color, size = 1) {
    x0 = Math.floor(x0);
    y0 = Math.floor(y0);
    x1 = Math.floor(x1);
    y1 = Math.floor(y1);
    let dx = Math.abs(x1 - x0),
      sx = x0 < x1 ? 1 : -1,
      dy = -Math.abs(y1 - y0),
      sy = y0 < y1 ? 1 : -1,
      error = dx + dy;
    for (let guard = 0; guard < MAX_SIDE * 4; guard++) {
      this.paint(x0, y0, color, size);
      if (x0 === x1 && y0 === y1) break;
      const e = error * 2;
      if (e >= dy) {
        error += dy;
        x0 += sx;
      }
      if (e <= dx) {
        error += dx;
        y0 += sy;
      }
    }
  }
  rectangle(a, b, color, { filled = false, size = 1 } = {}) {
    const x0 = Math.floor(Math.min(a.x, b.x)),
      x1 = Math.floor(Math.max(a.x, b.x)),
      y0 = Math.floor(Math.min(a.y, b.y)),
      y1 = Math.floor(Math.max(a.y, b.y));
    if (filled) {
      for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++)
        for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) this.paint(x, y, color, 1);
    } else {
      this.line(x0, y0, x1, y0, color, size);
      this.line(x0, y1, x1, y1, color, size);
      this.line(x0, y0, x0, y1, color, size);
      this.line(x1, y0, x1, y1, color, size);
    }
  }
  fill(x, y, color) {
    if (!this.layer.visible) throw Error('Ative a visibilidade da camada antes de desenhar.');
    const first = this.index(x, y),
      pixels = this.layer.pixels;
    if (first < 0 || !this.selected(Math.floor(x), Math.floor(y)) || pixels[first] === color >>> 0) return;
    const target = pixels[first],
      queue = new Uint32Array(pixels.length);
    let start = 0,
      end = 1;
    queue[0] = first;
    pixels[first] = color >>> 0;
    while (start < end) {
      const i = queue[start++],
        col = i % this.width;
      for (const next of [
        col ? i - 1 : -1,
        col < this.width - 1 ? i + 1 : -1,
        i - this.width,
        i + this.width,
      ])
        if (
          next >= 0 &&
          next < pixels.length &&
          this.selected(next % this.width, Math.floor(next / this.width)) &&
          pixels[next] === target
        ) {
          pixels[next] = color >>> 0;
          queue[end++] = next;
        }
    }
  }
  composite() {
    const out = new Uint8ClampedArray(this.width * this.height * 4),
      words = new Uint32Array(out.buffer);
    for (const layer of this.layers) {
      if (!layer.visible || layer.opacity <= 0) continue;
      for (let i = 0; i < words.length; i++) {
        const word = layer.pixels[i],
          alpha = ((word >>> 24) / 255) * layer.opacity;
        if (!alpha) continue;
        if (alpha === 1) {
          words[i] = word;
          continue;
        }
        const p = i * 4,
          prior = out[p + 3] / 255,
          next = alpha + prior * (1 - alpha),
          keep = prior * (1 - alpha);
        out[p] = ((word & 255) * alpha + out[p] * keep) / next;
        out[p + 1] = (((word >>> 8) & 255) * alpha + out[p + 1] * keep) / next;
        out[p + 2] = (((word >>> 16) & 255) * alpha + out[p + 2] * keep) / next;
        out[p + 3] = next * 255;
      }
    }
    return out;
  }
  layerChange(property, value) {
    if (!['name', 'visible', 'opacity'].includes(property)) throw Error('Propriedade da camada inválida.');
    if (property === 'opacity' && (!Number.isFinite(value) || value < 0 || value > 1))
      throw Error('Opacidade deve estar entre 0 e 1.');
    if (property === 'name') value = String(value).trim().slice(0, 100) || 'Camada';
    const layer = this.layer,
      from = layer[property];
    if (from === value) return;
    layer[property] = value;
    this.record({ kind: 'layer-property', layer: layer.id, property, from, to: value });
  }
  addLayer({ duplicate = false } = {}) {
    if (this.layers.length >= MAX_LAYERS) throw Error('Limite de 8 camadas por textura.');
    const from = this.active,
      index = this.layers.findIndex(l => l.id === from) + 1,
      layer = {
        id: 'pixel_' + ++serial,
        name: duplicate ? this.layer.name + ' · cópia' : 'Camada ' + (this.layers.length + 1),
        visible: true,
        opacity: duplicate ? this.layer.opacity : 1,
        pixels: duplicate ? this.layer.pixels.slice() : new Uint32Array(this.width * this.height),
      };
    this.layers.splice(index, 0, layer);
    this.active = layer.id;
    this.record({ kind: 'layer-add', layer, index, previous: from, bytes: layer.pixels.byteLength });
    return layer;
  }
  removeLayer() {
    if (this.layers.length === 1) throw Error('Mantenha ao menos uma camada.');
    const layer = this.layer,
      index = this.layers.indexOf(layer);
    this.layers.splice(index, 1);
    this.active = this.layers[Math.max(0, index - 1)].id;
    this.record({ kind: 'layer-remove', layer, index, next: this.active, bytes: layer.pixels.byteLength });
  }
  moveLayer(delta) {
    const from = this.layers.indexOf(this.layer),
      to = Math.max(0, Math.min(this.layers.length - 1, from + delta));
    if (from === to) return;
    const [layer] = this.layers.splice(from, 1);
    this.layers.splice(to, 0, layer);
    this.record({ kind: 'layer-order', layer: layer.id, from, to });
  }
  setNine(next) {
    if (
      next !== null &&
      (!Array.isArray(next) ||
        next.length !== 4 ||
        next.some((n, i) => !Number.isInteger(n) || n < 0 || n > (i % 2 ? this.height : this.width)))
    )
      throw Error('Guias nine-slice inválidas.');
    if (next && (next[0] + next[2] > this.width || next[1] + next[3] > this.height))
      throw Error('As guias opostas não podem se cruzar.');
    const from = this.nine && [...this.nine],
      to = next && [...next];
    if (JSON.stringify(from) === JSON.stringify(to)) return;
    this.nine = to;
    this.record({ kind: 'nine', from, to });
  }
  resize(width, height, { scale = false } = {}) {
    dimensions(width, height);
    if (width === this.width && height === this.height) return;
    if (this.metadata.frames)
      throw Error(
        'Redimensionar um atlas com frames exige ajustar seus recortes; preserve o tamanho ou exporte uma textura estática.',
      );
    const required = (this.width * this.height + width * height) * this.layers.length * 4;
    if (required > HISTORY_BYTES)
      throw Error('Reduza o tamanho ou as camadas antes de redimensionar com Undo.');
    const before = { width: this.width, height: this.height, layers: this.layers, nine: this.nine },
      after = {
        width,
        height,
        layers: this.layers.map(layer => {
          const pixels = new Uint32Array(width * height);
          for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
              const xx = scale ? Math.floor((x * this.width) / width) : x,
                yy = scale ? Math.floor((y * this.height) / height) : y;
              if (xx < this.width && yy < this.height)
                pixels[y * width + x] = layer.pixels[yy * this.width + xx];
            }
          return { ...layer, pixels };
        }),
        nine:
          this.nine?.map((v, i) =>
            Math.min(
              i % 2 ? height : width,
              Math.round(v * (scale ? (i % 2 ? height / this.height : width / this.width) : 1)),
            ),
          ) || null,
      };
    if (after.nine) {
      after.nine[2] = Math.min(after.nine[2], width - after.nine[0]);
      after.nine[3] = Math.min(after.nine[3], height - after.nine[1]);
    }
    const bytes = (this.width * this.height + width * height) * this.layers.length * 4;
    if (bytes > HISTORY_BYTES) throw Error('Reduza o tamanho ou as camadas antes de redimensionar com Undo.');
    this.selection = null;
    Object.assign(this, after);
    this.record({ kind: 'resize', from: before, to: after, bytes });
  }
  apply(command, redo) {
    const value = redo ? command.to : command.from;
    if (command.kind === 'pixels') {
      const layer = this.layers.find(l => l.id === command.layer);
      for (let i = 0; i < command.indices.length; i++) layer.pixels[command.indices[i]] = value[i];
    } else if (command.kind === 'layer-property')
      this.layers.find(l => l.id === command.layer)[command.property] = value;
    else if (command.kind === 'nine') this.nine = value && [...value];
    else if (command.kind === 'resize') {
      Object.assign(this, value);
      this.selection = null;
    } else if (command.kind === 'layer-order') {
      const index = this.layers.findIndex(l => l.id === command.layer),
        [layer] = this.layers.splice(index, 1);
      this.layers.splice(redo ? command.to : command.from, 0, layer);
    } else {
      const add = command.kind === 'layer-add' ? redo : !redo;
      if (add) this.layers.splice(command.index, 0, command.layer);
      else
        this.layers.splice(
          this.layers.findIndex(l => l.id === command.layer.id),
          1,
        );
      this.active =
        command.kind === 'layer-add'
          ? redo
            ? command.layer.id
            : command.previous
          : redo
            ? command.next
            : command.layer.id;
    }
    this.revision = redo ? command.after : command.before;
    this.changed();
  }
  undo() {
    this.cancel();
    const command = this.past.pop();
    if (!command) return false;
    this.historyBytes -= command.bytes || 256;
    this.apply(command, false);
    this.future.push(command);
    return true;
  }
  redo() {
    const command = this.future.pop();
    if (!command) return false;
    this.apply(command, true);
    this.past.push(command);
    this.historyBytes += command.bytes || 256;
    return true;
  }
  // True when the slices differ from what the texture came with.
  get nineChanged() {
    const { metadata } = this,
      original = Object.hasOwn(metadata, 'nineslice_size')
        ? sliceEdges(metadata.nineslice_size, this.width, this.height, metadata.base_size)
        : null;
    return JSON.stringify(original) !== JSON.stringify(this.nine);
  }
  nativeMetadata() {
    const metadata = structuredClone(this.metadata);
    if (this.nine) {
      const unchanged =
        Object.hasOwn(metadata, 'nineslice_size') &&
        JSON.stringify(sliceEdges(metadata.nineslice_size, this.width, this.height, metadata.base_size)) ===
          JSON.stringify(this.nine);
      if (!unchanged) {
        metadata.nineslice_size = [...this.nine];
        metadata.base_size = [this.width, this.height];
      }
    } else if (Object.hasOwn(metadata, 'nineslice_size')) {
      delete metadata.nineslice_size;
      delete metadata.base_size;
    }
    return metadata;
  }
  // binary guarda bytes em vez de lista de números: é a forma barata para a recuperação.
  project({ binary = false } = {}) {
    return {
      format: 'bedrock-studio-texture',
      version: 1,
      width: this.width,
      height: this.height,
      name: this.name,
      active: this.active,
      nine: this.nine,
      metadata: this.metadata,
      layers: this.layers.map(l => {
        const bytes = new Uint8Array(l.pixels.buffer);
        return { ...l, pixels: binary ? bytes.slice() : Array.from(bytes) };
      }),
    };
  }
  static fromProject(data) {
    if (
      data?.format !== 'bedrock-studio-texture' ||
      data.version !== 1 ||
      !Array.isArray(data.layers) ||
      !data.layers.length ||
      data.layers.length > MAX_LAYERS
    )
      throw Error('Projeto de textura inválido.');
    dimensions(data.width, data.height);
    const model = new PixelDocument(data.width, data.height, {
      name: String(data.name || 'Textura').slice(0, 100),
      metadata:
        data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
          ? data.metadata
          : {},
    });
    model.layers = data.layers.map(l => {
      if (
        !(Array.isArray(l.pixels) || l.pixels instanceof Uint8Array) ||
        l.pixels.length !== data.width * data.height * 4 ||
        l.pixels.some(n => !Number.isInteger(n) || n < 0 || n > 255) ||
        !Number.isFinite(l.opacity) ||
        l.opacity < 0 ||
        l.opacity > 1
      )
        throw Error('Camada de textura inválida.');
      return {
        id: 'pixel_' + ++serial,
        name: String(l.name || 'Camada').slice(0, 100),
        visible: l.visible !== false,
        opacity: l.opacity,
        pixels: new Uint32Array(new Uint8Array(l.pixels).buffer),
      };
    });
    model.active =
      model.layers[
        Math.max(
          0,
          data.layers.findIndex(l => l.id === data.active),
        )
      ].id;
    model.setNine(data.nine || null);
    model.past = [];
    model.future = [];
    model.historyBytes = 0;
    model.savedRevision = model.revision;
    return model;
  }
}
