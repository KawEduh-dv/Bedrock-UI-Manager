// Sprite descriptions are preview data; these functions never rewrite Minecraft definitions.
export function graphicalTargets(scene, selected) {
  const keys = new Set(selected);
  return scene.items
    .filter(n => {
      if (n.value?.type !== 'image' && typeof n.value?.texture !== 'string') return false;
      for (let p = n; p?.key; p = p.parent) if (keys.has(p.key)) return true;
      return false;
    })
    .slice(0, 128);
}
// Regras de flip_book compartilhadas pela prévia nativa, pela timeline e pelo Inspector de sprite.
// O passo entre quadros vem do uv_size do controle no eixo de orientation. É conclusão dos samples, sem
// teste no jogo: smithing_table_2_screen marca "frame_step": 0 como "Unused", o sino da tela inicial tem
// frame_step 8 com quadros de 16 px numa imagem de 448 px (28 quadros) e csb_banner usa frame_step 1 numa
// tira vertical de 32 px. Sem uv_size, vale frame_step: número no eixo de orientation ou o vetor [x, y]
// gravado por versões antigas do app.
export function flipbookVertical(definition) {
  if (definition?.orientation !== undefined) return definition.orientation === 'vertical';
  const step = definition?.frame_step;
  return Array.isArray(step) && !Number(step[0]) && !!Number(step[1]);
}
export function flipbookStep(definition, uvSize) {
  const vertical = flipbookVertical(definition),
    axis = vertical ? 1 : 0,
    size = Array.isArray(uvSize) ? Number(uvSize[axis]) : NaN;
  if (Number.isFinite(size) && size > 0) return vertical ? [0, size] : [size, 0];
  const step = definition?.frame_step;
  if (Array.isArray(step)) return [Number(step[0]) || 0, Number(step[1]) || 0];
  const value = Number(step) || 0;
  return vertical ? [0, value] : [value, 0];
}
// Forma gravada no JSON: frame_step é número, como nos samples e na wiki (D19). O vetor antigo vira o
// número do seu eixo, e o eixo vertical vai para orientation.
export function nativeFrameStep(definition) {
  const step = definition?.frame_step;
  if (!Array.isArray(step)) return { frame_step: step };
  const [x, y] = step.map(n => Number(n) || 0);
  if (x && y)
    throw Error('frame_step em diagonal não existe no formato do jogo: use um passo horizontal ou vertical.');
  return y && !x ? { frame_step: y, orientation: definition.orientation ?? 'vertical' } : { frame_step: x };
}
// Quadro mostrado em `seconds`. Repete por padrão; com looping:false para no último quadro (no primeiro,
// depois da volta, se for reversible).
export function flipbookFrame(definition, seconds) {
  const count = Math.max(1, Math.floor(Number(definition?.frame_count)) || 1),
    fps = Number(definition?.fps) > 0 ? Number(definition.fps) : 10,
    period = definition?.reversible ? Math.max(1, count * 2 - 2) : count,
    looping = definition?.looping !== false;
  let raw = Math.floor(Math.max(0, seconds) * fps);
  if (!looping) raw = Math.min(raw, definition?.reversible ? period : count - 1);
  const cycle = raw % period;
  return {
    index: definition?.reversible ? count - 1 - Math.abs(count - 1 - cycle) : cycle,
    looping,
  };
}
export function asepriteFrames(metadata) {
  const values = Array.isArray(metadata?.frames)
    ? metadata.frames
    : metadata?.frames && typeof metadata.frames === 'object'
      ? Object.values(metadata.frames)
      : [];
  if (!values.length) return null;
  if (values.length > 4096) throw Error('Spritesheet excede 4096 frames.');
  return values.map((value, index) => {
    const f = value.frame;
    if (value.rotated)
      throw Error('Atlas Aseprite com frames rotacionados ainda não é suportado; exporte sem rotação.');
    if (!f || ![f.x, f.y, f.w, f.h].every(Number.isFinite) || f.x < 0 || f.y < 0 || f.w <= 0 || f.h <= 0)
      throw Error('Frame Aseprite inválido: ' + index);
    return {
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      duration: Math.max(1, Number(value.duration) || 100),
      source: value.spriteSourceSize || { x: 0, y: 0, w: f.w, h: f.h },
      size: value.sourceSize || { w: f.w, h: f.h },
    };
  });
}
export function spriteFrames({ width, height, uvSize, definition, metadata, block, manual }) {
  if (manual)
    ((definition = {
      anim_type: 'flip_book',
      frame_count: manual.count,
      initial_uv: [0, 0],
      ...(manual.orientation === 'vertical' ? { orientation: 'vertical' } : {}),
      fps: manual.fps,
    }),
      (uvSize = [manual.width, manual.height]));
  let frames = definition?.anim_type === 'flip_book' ? null : asepriteFrames(metadata);
  if (frames && definition?.initial_uv) {
    const initial = definition.initial_uv;
    frames = frames.map(f => ({
      ...f,
      x: f.x + (Number(initial[0]) || 0),
      y: f.y + (Number(initial[1]) || 0),
    }));
  }
  let kind = frames ? 'Aseprite (prévia dos metadados)' : 'Imagem estática';
  if (!frames && definition?.anim_type === 'flip_book') {
    const count = Number(definition.frame_count),
      fps = Number(definition.fps),
      step = flipbookStep(definition, uvSize),
      start = definition.initial_uv || [0, 0];
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 4096 ||
      !(fps > 0) ||
      !uvSize?.every(v => Number.isFinite(v) && v > 0) ||
      !step.every(Number.isFinite)
    )
      throw Error('Flipbook precisa de frame_count, fps e uv_size válidos.');
    frames = Array.from({ length: count }, (_, i) => ({
      x: Number(start[0]) + step[0] * i,
      y: Number(start[1]) + step[1] * i,
      w: uvSize[0],
      h: uvSize[1],
      duration: 1000 / fps,
    }));
    kind = manual ? 'Configuração manual (somente prévia)' : 'JSON UI · flip_book';
    if (definition.reversible && frames.length > 1) frames = [...frames, ...frames.slice(1, -1).reverse()];
  }
  if (!frames && block) {
    const count = height / width;
    if (!Number.isInteger(count) || count < 1)
      throw Error('Flipbook de bloco não possui frames quadrados verticais válidos.');
    const indices = block.frames || Array.from({ length: count }, (_, i) => i);
    if (
      !indices.length ||
      indices.length > 4096 ||
      !indices.every(i => Number.isInteger(i) && i >= 0 && i < count)
    )
      throw Error('Índices de frames inválidos.');
    frames = indices.map(i => ({
      x: 0,
      y: i * width,
      w: width,
      h: width,
      duration: 50 * (Number(block.ticks_per_frame) || 1),
    }));
    kind = 'Minecraft · flipbook_textures (blocos)';
  }
  if (!frames) frames = [{ x: 0, y: 0, w: width, h: height, duration: 100 }];
  if (frames.some(f => f.x < 0 || f.y < 0 || f.x + f.w > width || f.y + f.h > height))
    throw Error('Os frames ultrapassam a spritesheet. Verifique UV e metadados.');
  return { frames, kind, looping: definition?.looping !== false };
}
export function spriteFrameAt(frames, time, loop = true) {
  const total = frames.reduce((sum, f) => sum + f.duration, 0);
  let remaining = loop ? Math.max(0, time) % total : Math.min(Math.max(0, time), total - 0.001);
  for (let i = 0; i < frames.length; i++) {
    remaining -= frames[i].duration;
    if (remaining < 0) return i;
  }
  return frames.length - 1;
}
