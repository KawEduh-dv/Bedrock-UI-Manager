import { commandIcon } from './workspace-chrome.js';
import { spriteFrames, spriteFrameAt } from './sprite-resource.js';
import { readableError } from './texture-failure.js';
const importedMetadata = new Map();
export function textureInspector(host, node) {
  const section = document.createElement('section');
  section.className = 'ins-group texture-inspector';
  const title = document.createElement('h3');
  title.textContent = 'Textura · ' + (node.runtimeName || node.name);
  const current = document.createElement('img');
  current.alt = 'Textura atual';
  current.width = 72;
  current.height = 72;
  current.style.cssText = 'object-fit:contain;image-rendering:pixelated';
  const path = document.createElement('input');
  path.value = node.value.texture || '';
  path.setAttribute('aria-label', 'Caminho da textura');
  const note = document.createElement('p'),
    status = document.createElement('p');
  note.className = 'hint';
  status.setAttribute('role', 'status');
  let origin;
  // A copy in the pack or a file that left changes where the image comes from, with no rebuild.
  const showOrigin = () => {
    const reference = node.value.texture || '',
      file = host.assets.texturePath(reference);
    if (note.textContent && file === origin) return;
    origin = file;
    const provider = host.assets.files.find(f => f.path === file);
    note.textContent =
      'Origem: ' +
      (provider?.role || 'referência não resolvida') +
      ' · ' +
      (provider?.relative || reference) +
      (node.editable ? '' : ' · substituição local da instância');
    note.title = note.textContent;
  };
  showOrigin();
  const action = (name, run) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => (status.textContent = readableError(e)));
    return b;
  };
  const replace = async next => {
    await host.apply(node, next);
  };
  path.onchange = () => replace(path.value).catch(e => (status.textContent = readableError(e)));
  const open = action('Escolher textura', () =>
    host.browser.open({ reference: node.value.texture || '', apply: next => replace(next) }),
  );
  let opened = null;
  const viewer = action('Abrir arquivo', async () => {
    const image = await host.assets.load(path.value);
    if (!image) throw Error('Imagem não resolvida.');
    const d = document.createElement('dialog');
    d.className = 'symbol-browser';
    const heading = document.createElement('h2');
    heading.textContent = path.value;
    const img = (opened = image.cloneNode());
    img.style.cssText = 'max-width:80vw;max-height:65vh;image-rendering:pixelated';
    d.append(
      heading,
      img,
      action('Fechar imagem', () => {
        d.close();
        d.remove();
      }),
    );
    document.body.append(d);
    d.showModal();
  });
  const restore = action('Restaurar', () => host.restore(node));
  const importPNG = action(
    host.importTexture ? 'Importar imagem no controle' : 'Importar PNG no pack',
    () => {
      if (host.importTexture) return host.importTexture(node);
      const d = document.createElement('dialog');
      d.className = 'symbol-browser';
      const label = document.createElement('label'),
        destination = document.createElement('input');
      label.textContent = 'Novo caminho no pack (sem substituir arquivo existente)';
      destination.value = 'textures/ui/importada.png';
      destination.setAttribute('aria-label', 'Caminho da imagem importada');
      label.append(destination);
      d.append(
        label,
        action('Escolher PNG e importar', async () => {
          const result = await window.studio.importImage({
            project: host.assets.project,
            relative: destination.value,
          });
          if (!result) return;
          await host.assets.add(result.folder);
          d.close();
          d.remove();
          await replace(result.texture);
        }),
        action('Cancelar importação PNG', () => {
          d.close();
          d.remove();
        }),
      );
      document.body.append(d);
      d.showModal();
    },
  );
  const external =
    host.external &&
    action('Abrir no editor externo', async () => {
      const result = await host.external(node.value.texture);
      if (result) status.textContent = result.message;
    });
  section.append(title, current, path, open, viewer, restore, importPNG, note);
  if (host.edit) {
    const thumbnail = action('Editar imagem', () => host.edit(node));
    thumbnail.className = 'texture-edit-thumbnail';
    thumbnail.title = thumbnail.ariaLabel = 'Editar imagem';
    current.replaceWith(thumbnail);
    thumbnail.replaceChildren(current, commandIcon('brush'));
    for (const [control, icon] of [
      [open, 'folder'],
      [viewer, 'image'],
      [restore, 'undo'],
      [importPNG, 'new'],
      ...(external ? [[external, 'external']] : []),
    ]) {
      control.title = control.ariaLabel = control.textContent;
      control.replaceChildren(commandIcon(icon));
      control.classList.add('texture-image-action');
    }
    const actions = document.createElement('div');
    actions.className = 'texture-image-actions';
    if (host.importTexture) {
      importPNG.classList.add('texture-import-action');
      importPNG.append(document.createTextNode('Importar imagem'));
    }
    actions.setAttribute('role', 'toolbar');
    actions.ariaLabel = 'Ações da imagem';
    actions.append(open, viewer, restore, importPNG, ...(external ? [external] : []));
    section.insertBefore(actions, note);
  }
  const sprite = document.createElement('details'),
    summary = document.createElement('summary'),
    canvas = document.createElement('canvas'),
    info = document.createElement('p'),
    frame = document.createElement('input'),
    loop = document.createElement('input'),
    speed = document.createElement('input');
  summary.textContent = 'Spritesheet / animação / atlas';
  sprite.append(summary);
  canvas.width = canvas.height = 128;
  canvas.style.cssText =
    'width:128px;height:128px;image-rendering:pixelated;background:repeating-conic-gradient(#777 0 25%,#aaa 0 50%) 0/12px 12px';
  frame.type = 'range';
  frame.min = 0;
  frame.max = 0;
  frame.value = 0;
  frame.setAttribute('aria-label', 'Frame atual');
  loop.type = 'checkbox';
  loop.checked = true;
  loop.setAttribute('aria-label', 'Repetir animação');
  speed.type = 'number';
  speed.min = 0.1;
  speed.max = 8;
  speed.step = 0.1;
  speed.value = 1;
  speed.setAttribute('aria-label', 'Velocidade da prévia');
  let image,
    description,
    failed = false,
    playing = false,
    raf = 0,
    time = 0,
    at = 0,
    manual;
  const draw = index => {
    if (!image || !description) return;
    const f = description.frames[index];
    if (!f) return;
    const ctx = canvas.getContext('2d'),
      size = f.size || f,
      source = f.source || { x: 0, y: 0 };
    ctx.clearRect(0, 0, 128, 128);
    ctx.imageSmoothingEnabled = false;
    const scale = Math.min(128 / size.w, 128 / size.h),
      x = (128 - size.w * scale) / 2,
      y = (128 - size.h * scale) / 2;
    ctx.drawImage(
      image,
      f.x,
      f.y,
      f.w,
      f.h,
      x + source.x * scale,
      y + source.y * scale,
      f.w * scale,
      f.h * scale,
    );
    frame.value = index;
    info.textContent =
      description.kind +
      ' · ' +
      description.frames.length +
      ' frames · ' +
      f.w +
      '×' +
      f.h +
      ' px · frame ' +
      (index + 1) +
      ' · ' +
      Math.round(f.duration) +
      ' ms';
  };
  const stop = () => {
    playing = false;
    cancelAnimationFrame(raf);
  };
  const tick = now => {
    if (!section.isConnected || !sprite.open) {
      stop();
      return;
    }
    if (document.hidden) {
      at = now;
      raf = requestAnimationFrame(tick);
      return;
    }
    time += (now - at) * Math.max(0.1, Math.min(8, Number(speed.value) || 1));
    at = now;
    draw(spriteFrameAt(description.frames, time, loop.checked));
    if (!loop.checked && time >= description.frames.reduce((sum, f) => sum + f.duration, 0)) {
      stop();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const load = async () => {
    stop();
    image = await host.assets.load(node.value.texture);
    if (!section.isConnected) return;
    if (!image) {
      failed = true;
      current.removeAttribute('src');
      status.textContent = host.assets.imageStatus.get(node.value.texture)?.reason || 'Imagem não resolvida.';
      return;
    }
    if (failed) status.textContent = '';
    failed = false;
    current.src = image.src;
    if (opened) opened.src = image.src;
    try {
      const metadata =
        importedMetadata.get(host.assets.texturePath(node.value.texture)) ||
        host.assets.textureMetadata(node.value.texture);
      const track = host.scene().animationTracks?.find(t => t.ownerKey === node.key && t.key === 'uv');
      const found = track && host.registry.lookup(track.ref.replace(/^@/, ''), track.context);
      const definition = found
        ? host.registry.resolve(found.name, found.value, found.data, new Set(), track.vars).value
        : node.value.anim_type
          ? node.value
          : null;
      const block = host.assets.textureMetadata('textures/flipbook_textures');
      description = spriteFrames({
        width: image.naturalWidth,
        height: image.naturalHeight,
        uvSize: node.value.uv_size,
        definition,
        metadata,
        block: Array.isArray(block) ? block.find(b => b.flipbook_texture === node.value.texture) : null,
        manual,
      });
      frame.max = description.frames.length - 1;
      draw(0);
      if (
        definition?.anim_type === 'aseprite_flip_book' &&
        description.frames.length === 1 &&
        !metadata.frames
      )
        status.textContent =
          'Aseprite: metadados não encontrados. Importe o JSON ou configure a prévia manualmente.';
    } catch (e) {
      description = null;
      status.textContent = e.message;
    }
  };
  frame.oninput = () => {
    stop();
    draw(Number(frame.value));
    time = description?.frames.slice(0, Number(frame.value)).reduce((n, f) => n + f.duration, 0) || 0;
  };
  const loopLabel = document.createElement('label');
  loopLabel.append(loop, document.createTextNode('Loop'));
  const speedLabel = document.createElement('label');
  speedLabel.append(document.createTextNode('Velocidade ×'), speed);
  sprite.append(
    canvas,
    info,
    frame,
    action('Reproduzir', () => {
      if (!description) throw Error('Frames não definidos.');
      stop();
      playing = true;
      at = performance.now();
      raf = requestAnimationFrame(tick);
    }),
    action('Pausar', stop),
    action('Reiniciar', () => {
      stop();
      time = 0;
      draw(0);
    }),
    loopLabel,
    speedLabel,
    action('Importar metadados Aseprite / atlas', async () => {
      const file = await window.studio.entityAsset('model');
      if (!file) return;
      const data = JSON.parse(file.text);
      if (!data.frames) throw Error('JSON sem frames de spritesheet.');
      importedMetadata.set(host.assets.texturePath(node.value.texture), data);
      manual = undefined;
      await load();
      status.textContent = 'Metadados importados apenas para a prévia; o JSON do Minecraft foi preservado.';
    }),
  );
  const config = document.createElement('details'),
    heading = document.createElement('summary');
  heading.textContent = 'Configurar frames manualmente · apenas prévia';
  config.append(heading);
  const inputs = {};
  for (const [key, label, value] of [
    ['width', 'Largura do frame', 16],
    ['height', 'Altura do frame', 16],
    ['count', 'Quantidade de frames', 1],
    ['fps', 'FPS da prévia', 10],
  ]) {
    const row = document.createElement('label'),
      input = document.createElement('input');
    input.type = 'number';
    input.min = 1;
    input.max = key === 'count' ? 4096 : 8192;
    input.value = value;
    input.setAttribute('aria-label', label);
    row.append(document.createTextNode(label), input);
    config.append(row);
    inputs[key] = input;
  }
  const orientation = document.createElement('select');
  orientation.setAttribute('aria-label', 'Organização dos frames');
  orientation.append(new Option('Horizontal', 'horizontal'), new Option('Vertical', 'vertical'));
  config.append(
    orientation,
    action('Aplicar à prévia', async () => {
      manual = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, Number(v.value)]));
      manual.orientation = orientation.value;
      await load();
    }),
    action('Usar metadados originais', () => {
      manual = undefined;
      importedMetadata.delete(host.assets.texturePath(node.value.texture));
      return load();
    }),
  );
  sprite.append(config);
  sprite.ontoggle = () => {
    if (!sprite.open) stop();
  };
  section.append(sprite, status);
  let reading = null,
    shownRevision;
  const show = () =>
    (reading ??= load()
      .catch(e => (status.textContent = readableError(e)))
      .finally(() => {
        reading = null;
        shownRevision = host.assets.textureRevision(node.value.texture);
      }));
  void show();
  // The panel stays on screen while the file changes: only the pixels are swapped, in place,
  // so whoever is typing in a field of this panel is left alone.
  host.follow(() => {
    showOrigin();
    const next = host.assets.images.get(node.value.texture),
      state = host.assets.imageStatus.get(node.value.texture)?.state;
    if (reading || state === 'loading') return;
    // A control that is not drawn has nobody else to read its image again. An image that only left
    // the cache to save memory is the same one: reading it on each notice would just push it out.
    if (
      next
        ? next !== image
        : state
          ? !!image
          : shownRevision !== host.assets.textureRevision(node.value.texture)
    )
      void show();
  });
  return section;
}
