import { spriteFrameAt, flipbookVertical, nativeFrameStep } from './sprite-resource.js';
// Tira de quadros quadrados: o lado maior é múltiplo (2 vezes ou mais) do menor. Devolve o quadro, a
// quantidade e se a tira é vertical, ou null quando a imagem não é tira ou ainda não carregou (ANIM-36).
function stripFrames(image) {
  const w = Number(image?.naturalWidth),
    h = Number(image?.naturalHeight);
  if (!(w > 0 && h > 0) || w === h) return null;
  const side = Math.min(w, h),
    count = Math.max(w, h) / side;
  return Number.isInteger(count) && count >= 2 ? { size: [side, side], count, vertical: h > w } : null;
}
// Tamanho do quadro de partida: o uv_size numérico do controle, o primeiro quadro dos metadados, o quadro
// de uma tira (image é a textura já carregada) ou 16x16.
export function initialFrameSize(target, metadata, image) {
  const written = target?.value?.uv_size,
    first = Array.isArray(metadata?.frames) ? metadata.frames[0]?.frame : null;
  return Array.isArray(written) && written.length === 2 && written.every(Number.isFinite)
    ? [...written]
    : first
      ? [first.w, first.h]
      : stripFrames(image)?.size || [16, 16];
}
// Rascunho de faixa de sprite: sem keyframes, com tamanho de quadro e frame_step numérico desde o início.
// O uv_size só vai ao controle quando ele ainda não tem um valor numérico. Numa tira sem uv_size nem
// metadados, quantidade e orientação também vêm da tira; senão a quantidade começa em 4.
export function spriteDraft(type, target, metadata, image) {
  const frameSize = initialFrameSize(target, metadata, image),
    written = target?.value?.uv_size,
    numeric = Array.isArray(written) && written.length === 2 && written.every(Number.isFinite),
    strip = !numeric && !Array.isArray(metadata?.frames) ? stripFrames(image) : null;
  return {
    points: [],
    frameSize,
    spriteEdited: !numeric,
    flipbook:
      type === 'aseprite_flip_book'
        ? { initial_uv: [0, 0] }
        : {
            initial_uv: [0, 0],
            frame_count: strip?.count || 4,
            fps: 8,
            frame_step: frameSize[strip?.vertical ? 1 : 0],
            ...(strip?.vertical ? { orientation: 'vertical' } : {}),
          },
  };
}
export function spriteInspector(workspace, track) {
  const w = workspace,
    assets = w.host.assets,
    texture = track.texture || track.target?.value.texture || '',
    fields = (track.model.flipbook ??= { initial_uv: [0, 0] }),
    el = (tag, text) => {
      const n = document.createElement(tag);
      if (text) n.textContent = text;
      return n;
    };
  const select = w.field(
    'Textura da spritesheet',
    texture,
    value => {
      track.texture = value;
      track.spriteEdited = true;
      track.frames = null;
      // A textura só vai ao JSON com a próxima gravação da faixa: até lá conta como não salvo (ANIM-37).
      w.setSpritePending(track, true);
      w.renderInspector();
      w.host.changedPreview();
    },
    'text',
    [...assets.paths.keys()],
  );
  w.inspector.append(select.wrap);
  const image = assets.images.get(texture);
  if (!image) {
    w.inspector.append(el('p', 'Carregando spritesheet e metadados…'));
    if (!track.loadingTexture) {
      track.loadingTexture = texture;
      assets.load(texture).then(img => {
        track.loadingTexture = null;
        if (img && w.active && w.track === track) w.renderInspector();
        else if (!img && w.active)
          w.message(assets.imageStatus.get(texture)?.reason || 'Textura não disponível.');
      });
    }
    return;
  }
  const metadata = assets.textureMetadata(texture),
    first = Array.isArray(metadata.frames) ? metadata.frames[0]?.frame : null;
  track.frameSize ??= initialFrameSize(track.target, metadata, image);
  // Os campos dependem uns dos outros (quadro, quantidade e imagem): uma combinação ainda incompleta fica
  // no rascunho da faixa e só vai ao JSON quando os quadros cabem na imagem.
  const commit = () => {
    try {
      w.loadSprite(track);
    } catch (error) {
      track.frames = null;
      // A combinação inválida fica no rascunho da faixa e conta como trabalho não salvo (ANIM-37, D3).
      w.setSpritePending(track, true);
      w.renderInspector();
      w.message(error.message + ' Ajuste os outros campos; o JSON muda quando a configuração ficar válida.');
      return;
    }
    w.commit();
    w.renderInspector();
    w.host.changedPreview();
  };
  // `current` lê o valor na hora da mudança: o campo vizinho pode ter mudado sem nova renderização.
  const pair = (label, current, set) => {
    for (const [axis, index] of [
      ['X', 0],
      ['Y', 1],
    ]) {
      const field = w.field(
        label + ' ' + axis,
        Number(current()[index]) || 0,
        next => {
          if (!Number.isFinite(next)) throw Error('Use um valor numérico finito.');
          const result = [...current()];
          result[index] = next;
          set(result);
          commit();
        },
        'number',
      );
      field.input.step = '1';
      w.inspector.append(field.wrap);
    }
  };
  pair(
    'UV inicial',
    () => fields.initial_uv || [0, 0],
    value => (fields.initial_uv = value),
  );
  if (track.model.type === 'flip_book') {
    pair(
      'Tamanho do quadro',
      () => track.frameSize,
      value => {
        if (!value.every(n => n > 0)) throw Error('Tamanho do quadro precisa ser positivo.');
        // frame_step que acompanhava o quadro continua igual a ele, como nos exemplos oficiais.
        const axis = flipbookVertical(fields) ? 1 : 0;
        if (typeof fields.frame_step === 'number' && fields.frame_step === track.frameSize?.[axis])
          fields.frame_step = value[axis];
        track.frameSize = value;
        track.spriteEdited = true;
      },
    );
    // Vetor antigo vira número no eixo dele; o eixo vertical vai para orientation (D19).
    const normalizeStep = () => {
      if (Array.isArray(fields.frame_step)) Object.assign(fields, nativeFrameStep(fields));
    };
    const direction = w.field(
      'Direção dos quadros',
      flipbookVertical(fields) ? 'vertical' : 'horizontal',
      value => {
        normalizeStep();
        if (value === 'vertical') fields.orientation = 'vertical';
        else delete fields.orientation;
        commit();
      },
      'text',
      ['horizontal', 'vertical'],
    );
    for (const option of direction.input.options)
      option.textContent =
        option.value === 'vertical' ? 'Vertical (um abaixo do outro)' : 'Horizontal (lado a lado)';
    w.inspector.append(direction.wrap);
    const stepValue = Array.isArray(fields.frame_step)
        ? Number(fields.frame_step[flipbookVertical(fields) ? 1 : 0]) || 0
        : fields.frame_step,
      step = w.field(
        'Passo UV (frame_step)',
        stepValue ?? '',
        value => {
          if (!Number.isFinite(value) || value < 0) throw Error('Use um número igual ou maior que 0.');
          normalizeStep();
          fields.frame_step = value;
          commit();
        },
        'number',
      );
    step.input.step = '1';
    w.inspector.append(
      step.wrap,
      el(
        'p',
        'A prévia avança um quadro pelo tamanho do quadro (uv_size), como indicam os exemplos oficiais. frame_step fica gravado como número.',
      ),
    );
    for (const [key, label] of [
      ['fps', 'FPS da spritesheet'],
      ['frame_count', 'Quantidade de quadros'],
    ]) {
      const field = w.field(
        label,
        fields[key] || 1,
        value => {
          fields[key] = value;
          commit();
        },
        'number',
      );
      field.input.min = '1';
      field.input.step = '1';
      w.inspector.append(field.wrap);
    }
  } else {
    w.inspector.append(
      el('p', 'Quadros e duração vêm do JSON Aseprite ao lado da imagem. Exporte como Array.'),
    );
    if (first) track.frameSize = [first.w, first.h];
    if (metadata.frames && !Array.isArray(metadata.frames))
      w.inspector.append(
        el('p', 'Metadados Hash disponíveis somente para inspeção; exporte Array para vincular ao JSON UI.'),
      );
  }
  const loopLabel = el('label', ' Loop da spritesheet'),
    loop = el('input'),
    self = '@' + w.owner.data.namespace + '.' + track.name;
  loop.type = 'checkbox';
  loop.setAttribute('aria-label', 'Loop da spritesheet');
  // Flipbook repete por padrão; parar no último quadro é looping:false, como nos samples. Um next para a
  // própria definição, gravado por versões antigas, também conta como repetição.
  loop.checked = fields.looping !== false && (!fields.next || fields.next === self);
  loop.disabled = !!fields.next && fields.next !== self;
  loop.onchange = () => {
    if (loop.checked) delete fields.looping;
    else {
      fields.looping = false;
      if (fields.next === self) delete fields.next;
    }
    commit();
  };
  loopLabel.prepend(loop);
  w.inspector.append(loopLabel);
  try {
    w.loadSprite(track);
  } catch (error) {
    w.inspector.append(el('p', error.message));
    return;
  }
  if (!track.frames) return;
  const canvas = el('canvas'),
    scale = Math.min(1, 300 / image.naturalWidth, 220 / image.naturalHeight),
    readout = el('output');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.className = 'animation-sprite-sheet';
  canvas.setAttribute('aria-label', 'Spritesheet com quadro ativo');
  readout.className = 'animation-sprite-readout';
  w.inspector.append(canvas, readout);
  track.spriteView = { canvas, image, scale, readout, index: -1 };
  paintSpriteFrame(w, track);
  const strip = el('div');
  strip.className = 'animation-sprite-frames';
  for (const [index, frame] of track.frames.entries()) {
    const cell = el('button'),
      thumb = el('canvas');
    cell.type = 'button';
    cell.title = index + 1 + ' · ' + frame.duration + ' ms';
    cell.setAttribute('aria-label', 'Quadro ' + (index + 1));
    thumb.width = thumb.height = 48;
    const ctx = thumb.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, frame.x, frame.y, frame.w, frame.h, 0, 0, 48, 48);
    cell.append(thumb);
    cell.onclick = () => w.scrub(track.frames.slice(0, index).reduce((sum, f) => sum + f.duration, 0) / 1000);
    strip.append(cell);
  }
  w.inspector.append(strip);
  const advanced = el('details'),
    summary = el('summary', 'Propriedades nativas avançadas');
  advanced.append(summary);
  for (const key of track.model.type === 'flip_book'
    ? ['fps', 'frame_count', 'frame_step', 'initial_uv']
    : ['initial_uv'])
    advanced.append(
      w.field('Flipbook ' + key, fields[key] === undefined ? '' : JSON.stringify(fields[key]), value => {
        if (value.trim()) fields[key] = JSON.parse(value);
        else delete fields[key];
        commit();
      }).wrap,
    );
  w.inspector.append(advanced);
}
export function paintSpriteFrame(workspace, track) {
  const view = track?.spriteView;
  if (!view?.canvas.isConnected || !track.frames?.length) return;
  const index = spriteFrameAt(track.frames, workspace.host.playback.time * 1000);
  if (index === view.index) return;
  view.index = index;
  const frame = track.frames[index],
    ctx = view.canvas.getContext('2d');
  ctx.clearRect(0, 0, view.canvas.width, view.canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(view.image, 0, 0, view.canvas.width, view.canvas.height);
  ctx.strokeStyle = '#8fdb62';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    frame.x * view.scale + 0.5,
    frame.y * view.scale + 0.5,
    Math.max(1, frame.w * view.scale - 1),
    Math.max(1, frame.h * view.scale - 1),
  );
  view.readout.textContent = index + 1 + ' / ' + track.frames.length;
}
