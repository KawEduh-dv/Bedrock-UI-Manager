import { chooseTexturePath } from './texture-save-dialog.js';
import {
  effectiveImageMode,
  imageBounds,
  imageFit,
  imageMatrix,
  imageRegion,
  tilePattern,
  imageTiles,
} from './image-fit.js';
export function textureControls(host, node) {
  const section = document.createElement('details');
  section.className = 'ins-group';
  const summary = document.createElement('summary');
  summary.textContent = 'Transformações · imagem';
  section.append(summary);
  const note = document.createElement('p');
  note.textContent =
    'Prévia temporária. Para salvar flip/rotação no jogo, gere uma textura derivada; o original é preservado. Ao aplicar, o tamanho calculado é salvo em pixels.';
  section.append(note);
  const button = (label, run) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => host.error(e.message));
    section.append(b);
  };
  const set = (k, v) => host.set(node, k, v);
  const sizing = document.createElement('select');
  sizing.setAttribute('aria-label', 'Dimensionamento da imagem');
  for (const [label, value] of [
    ['Automático / Minecraft', 'auto'],
    ['Preservar proporção e centralizar', 'contain'],
    ['Preencher sem deformar', 'cover'],
    ['Esticar', 'stretch'],
    ['Nine-slice (metadados)', 'nine'],
  ])
    sizing.append(new Option(label, value));
  sizing.value = node.value._editorSizing || 'auto';
  sizing.onchange = () => set('_editorSizing', sizing.value);
  section.append(sizing);
  const lock = document.createElement('input');
  lock.type = 'checkbox';
  lock.checked = true;
  lock.setAttribute('aria-label', 'Bloquear proporção da transformação');
  section.append(' Proporção bloqueada ', lock);
  for (const [label, key] of [
    ['Escala X', '_editorScaleX'],
    ['Escala Y', '_editorScaleY'],
  ]) {
    const field = document.createElement('input');
    field.type = 'number';
    field.min = '.1';
    field.max = '8';
    field.step = '.1';
    field.value = node.value[key] || 1;
    field.setAttribute('aria-label', label);
    field.onchange = () => {
      const scale = Math.max(0.1, Math.min(8, Number(field.value) || 1));
      set(key, scale);
      if (lock.checked) set(key === '_editorScaleX' ? '_editorScaleY' : '_editorScaleX', scale);
    };
    section.append(label, field);
  }
  for (const [i, label] of ['Pivô X (0–1)', 'Pivô Y (0–1)'].entries()) {
    const field = document.createElement('input');
    field.type = 'number';
    field.min = 0;
    field.max = 1;
    field.step = '.1';
    field.value = (node.value._editorPivot || [0.5, 0.5])[i];
    field.setAttribute('aria-label', label);
    field.onchange = () => {
      const pivot = [...(node.value._editorPivot || [0.5, 0.5])];
      pivot[i] = Math.max(0, Math.min(1, Number(field.value)));
      set('_editorPivot', pivot);
    };
    section.append(label, field);
  }
  for (const [label, key] of [
    ['Espelhar horizontalmente', '_editorFlipX'],
    ['Espelhar verticalmente', '_editorFlipY'],
  ])
    button(label, () => set(key, !node.value[key]));
  for (const angle of [90, 180, 270]) button('Girar ' + angle + '°', () => set('_editorRotation', angle));
  button('Restaurar transformação', () => {
    for (const k of [
      '_editorFlipX',
      '_editorFlipY',
      '_editorRotation',
      '_editorSizing',
      '_editorScaleX',
      '_editorScaleY',
      '_editorPivot',
    ])
      host.set(node, k, undefined);
  });
  button('Aplicar à textura e ao JSON', async () => {
    const entries = await Promise.all(
      (host.targets?.() || [node]).map(async node => {
        await host.assets.load(node.value.texture);
        return {
          node,
          bitmap: host.assets.images.get(node.value.texture),
          metadata: host.assets.textureMetadata(node.value.texture),
        };
      }),
    );
    let destination = host.assets.project;
    for (const entry of entries) {
      const { node, bitmap, metadata } = entry,
        v = node.value;
      if (!bitmap?.naturalWidth) throw Error('Textura ainda não carregada.');
      const source = imageRegion(v, bitmap.naturalWidth, bitmap.naturalHeight),
        sw = source.w,
        sh = source.h,
        bounds = imageBounds(node),
        density = Math.max(1, sw / Math.max(1, node.w), sh / Math.max(1, node.h));
      if (
        ['stack_panel', 'grid'].includes(node.parent?.value?.type) &&
        (Math.abs(bounds.w - node.w) > 0.01 || Math.abs(bounds.h - node.h) > 0.01)
      )
        throw Error(
          'Desacople este controle do layout automático antes de exportar uma transformação que muda suas dimensões.',
        );
      const canvas = document.createElement('canvas'),
        border = v.nineslice_size ?? metadata.nineslice_size,
        angle = (((Number(v._editorRotation) || 0) % 360) + 360) % 360;
      let nine;
      if (border !== undefined) {
        if (angle % 90) throw Error('Nine-slice persistente aceita rotações de 90 graus.');
        let edges =
          typeof border === 'number'
            ? [border, border, border, border]
            : border.length === 2
              ? [border[0], border[1], border[0], border[1]]
              : [...border];
        if (edges.length !== 4) throw Error('Bordas nine-slice inválidas.');
        const sx = Number(v._editorScaleX) || 1,
          sy = Number(v._editorScaleY) || 1;
        edges = edges.map((x, i) => Number(x) * (i % 2 ? sy : sx));
        let base = [...(v.base_size || metadata.base_size || [sw, sh])].map((x, i) => x * (i ? sy : sx));
        if (v._editorFlipX) edges = [edges[2], edges[1], edges[0], edges[3]];
        if (v._editorFlipY) edges = [edges[0], edges[3], edges[2], edges[1]];
        for (let i = 0; i < angle / 90; i++) {
          edges = [edges[3], edges[0], edges[1], edges[2]];
          base = [base[1], base[0]];
        }
        nine = { edges, base };
        canvas.width = angle % 180 ? sh : sw;
        canvas.height = angle % 180 ? sw : sh;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.scale(v._editorFlipX ? -1 : 1, v._editorFlipY ? -1 : 1);
        ctx.drawImage(bitmap, source.x, source.y, sw, sh, -sw / 2, -sh / 2, sw, sh);
      } else {
        canvas.width = Math.max(1, Math.round(bounds.w * density));
        canvas.height = Math.max(1, Math.round(bounds.h * density));
        if (canvas.width > 4096 || canvas.height > 4096)
          throw Error('Textura derivada excede 4096 pixels. Reduza a escala.');
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.scale(density, density);
        ctx.translate(-bounds.x, -bounds.y);
        ctx.transform(...imageMatrix(node));
        if (imageTiles(v)) {
          ctx.translate(node.x, node.y);
          ctx.fillStyle = tilePattern(ctx, bitmap, v, source, node.w, node.h);
          ctx.fillRect(0, 0, node.w, node.h);
        } else {
          const mode = effectiveImageMode(v),
            fit = imageFit(node.w, node.h, sw, sh, mode);
          if (mode === 'cover') {
            ctx.beginPath();
            ctx.rect(node.x, node.y, node.w, node.h);
            ctx.clip();
          }
          ctx.drawImage(bitmap, source.x, source.y, sw, sh, node.x + fit.x, node.y + fit.y, fit.w, fit.h);
        }
      }
      const relative = await chooseTexturePath({ reference: v.texture, root: destination });
      if (!relative) break;
      const result = await window.studio.derivedTexture({
        png: canvas.toDataURL(),
        root: destination,
        relative,
      });
      if (!result) break;
      destination = result.destination;
      await host.apply(node, { ...result, bounds, nine });
    }
  });
  return section;
}
