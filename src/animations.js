import { sceneIndex } from './scene-index.js';
import { evaluate } from './expression.js';
import { activeControl } from './interaction.js';
import { asepriteFrames, spriteFrameAt, flipbookFrame, flipbookStep } from './sprite-resource.js';
import { animationKinds } from './ui-constants.js';
import { animationLocalTime, animationEventPriority, eventOccurrence } from './animation-event-clock.js';
export const animationTypes = new Set(animationKinds);
import { ease, interpolate } from './animation-interpolation.js';
import { maxTimelineKeyframes } from './animation-data.js';
export { ease, interpolate } from './animation-interpolation.js';
// Uma faixa de até maxTimelineKeyframes keyframes vira uma cadeia de segmentos. Na cadeia que volta ao
// começo, o ciclo só é reduzido na segunda passagem, por isso o limite é o dobro.
const maxChainSteps = maxTimelineKeyframes * 2;
export function sampleAnimation(
  reference,
  time,
  registry,
  context,
  vars = {},
  warnings = new Set(),
  sprite = {},
) {
  let ref = reference,
    remaining = Math.max(0, time),
    result = null;
  const visited = new Map();
  for (let i = 0; i < maxChainSteps; i++) {
    const normalized = String(evaluate(ref, vars)).replace(/^@/, '');
    const definition = registry.lookup(normalized, context);
    if (!definition) {
      warnings.add('Animação não encontrada: ' + normalized);
      return result;
    }
    const resolved = registry.resolve(definition.name, definition.value, definition.data, new Set(), vars);
    const a = Object.fromEntries(Object.entries(resolved.value).map(([k, v]) => [k, evaluate(v, vars)]));
    if (!animationTypes.has(a.anim_type)) {
      warnings.add('Animação não implementada: ' + a.anim_type);
      return result;
    }
    let aseprite;
    try {
      if (a.anim_type === 'aseprite_flip_book')
        aseprite = asepriteFrames(
          (sprite.assets || registry.animationAssets)?.textureMetadata(sprite.texture || vars['#texture']),
        );
    } catch (error) {
      warnings.add(error.message);
      return result;
    }
    if (a.anim_type === 'aseprite_flip_book' && !aseprite) {
      warnings.add(
        'Aseprite: metadados de frames não encontrados para ' +
          (sprite.texture || vars['#texture'] || normalized),
      );
      return result;
    }
    const duration =
      a.anim_type === 'aseprite_flip_book'
        ? aseprite.reduce((sum, f) => sum + f.duration, 0) / 1000
        : a.anim_type === 'flip_book'
          ? Math.max(0.001, (Number(a.frame_count) || 1) / (Number(a.fps) || 10))
          : explicitDuration(a.duration);
    const span = duration * (a.reversible ? 2 : 1);
    if (visited.has(normalized)) {
      const cycle = visited.get(normalized) - remaining;
      if (cycle > 0 && remaining >= cycle) remaining %= cycle;
      visited.clear();
    }
    visited.set(normalized, remaining);
    // Duração 0 aplica o `to` na hora.
    let progress = duration > 0 ? Math.min(1, remaining / duration) : 1;
    if (a.reversible && duration > 0 && remaining > duration)
      progress = Math.max(0, 2 - remaining / duration);
    // Flipbook repete até o fim, salvo com looping:false; a cadeia segue por `next` como antes.
    let cycling = false;
    if (a.anim_type === 'aseprite_flip_book') {
      cycling = a.looping !== false;
      const frame = aseprite[spriteFrameAt(aseprite, remaining * 1000, cycling)],
        initial = a.initial_uv || [0, 0];
      result = {
        type: 'uv',
        value: [frame.x + initial[0], frame.y + initial[1]],
        uv_size: [frame.w, frame.h],
        definition: a,
      };
    } else if (a.anim_type === 'flip_book') {
      const { index: frame, looping } = flipbookFrame(a, remaining),
        initial = Array.isArray(a.initial_uv) ? a.initial_uv : [0, 0],
        step = flipbookStep(a, sprite.uvSize);
      cycling = looping;
      result = {
        type: 'uv',
        value: [initial[0] + frame * step[0], initial[1] + frame * step[1]],
        definition: a,
      };
    } else if (a.anim_type !== 'wait') {
      if (a.easing === 'spring')
        warnings.add('Easing spring: curva nativa não implementada; prévia linear. O JSON preserva spring.');
      result = {
        type: a.anim_type === 'clip' ? 'clip_ratio' : a.anim_type,
        value: interpolate(a.from, a.to, ease(a.easing, progress)),
        definition: a,
      };
    }
    if (remaining < span || !a.next) {
      const active = remaining < span || !!a.next || cycling;
      return result ? { ...result, active } : { type: 'wait', value: null, active };
    }
    remaining -= span;
    ref = a.next;
    context = definition.data;
  }
  warnings.add('Cadeia de animações excede ' + maxChainSteps + ' etapas.');
  return result;
}
// Só valor não numérico usa o padrão de 0,3 s; 0 é duração válida.
function explicitDuration(value) {
  const number =
    typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  return Number.isFinite(number) ? Math.max(0, number) : 0.3;
}
export function animationEventMatches(definition, playback) {
  const event = definition.play_event;
  if (!event) return true;
  if (playback?.eventClocks) return !!eventOccurrence(playback, event);
  if (event === playback?.event) return true;
  const batch = playback?.eventBatch;
  return batch?.primary === playback?.event && Array.isArray(batch?.events) && batch.events.includes(event);
}
export function animationResetMatches(definition, playback) {
  if (definition.resettable === false || !definition.reset_event) return false;
  if (playback?.eventClocks) {
    const reset = eventOccurrence(playback, definition.reset_event),
      start = eventOccurrence(playback, definition.play_event);
    return !!reset && (!start || reset.sequence >= start.sequence);
  }
  return animationEventMatches({ play_event: definition.reset_event }, playback);
}
export function applyAnimations(value, context, vars, registry, playback, warnings, tracks, ownerKey) {
  const v = { ...value },
    refs = [],
    priorities = new Map();
  for (const key of ['alpha', 'offset', 'size', 'color', 'uv', 'clip_ratio'])
    if (typeof v[key] === 'string' && v[key].startsWith('@')) refs.push({ key, ref: v[key] });
  if (Array.isArray(v.anims))
    refs.push(...v.anims.filter(r => typeof r === 'string' && r.startsWith('@')).map(ref => ({ ref })));
  for (const { key, ref } of refs) {
    const found = registry.lookup(ref.slice(1), context);
    if (!found) continue;
    const def = registry.resolve(found.name, found.value, found.data, new Set(), vars).value;
    if (!key && !playback?.enabled && !/screen\.(enter|entrance)/.test(def.play_event || '')) continue;
    const reset = playback?.enabled && animationResetMatches(def, playback);
    if (playback?.enabled && !reset && !animationEventMatches(def, playback)) {
      if (key) {
        const initial = playback.eventClocks ? def.from : def.to;
        if (initial !== undefined) v[key] = evaluate(initial, vars);
      }
      continue;
    }
    const uvSize = evaluate(v.uv_size, vars);
    tracks?.push({ ref, context, vars, key, ownerKey, texture: evaluate(v.texture, vars), uvSize });
    // Em Design, o que espera um evento próprio fica no from, como o In Game antes do evento.
    const designValue = playback?.enabled ? undefined : waitsForOwnEvent(def) ? def.from : def.to;
    const sample =
      designValue !== undefined
        ? {
            type: def.anim_type === 'clip' ? 'clip_ratio' : def.anim_type,
            value: evaluate(designValue, vars),
          }
        : sampleAnimation(
            ref,
            reset ? 0 : playback?.enabled ? animationLocalTime(def, playback) : 0,
            registry,
            context,
            vars,
            warnings,
            { texture: evaluate(v.texture, vars), uvSize },
          );
    const channel = key || sample?.type,
      priority = animationEventPriority(def, playback);
    if (sample && sample.type !== 'wait' && priority >= (priorities.get(channel) ?? -Infinity)) {
      priorities.set(channel, priority);
      v[channel] = sample.value;
      if (sample.uv_size) v.uv_size = sample.uv_size;
    }
  }
  return v;
}

function waitsForOwnEvent(definition) {
  const event = definition.play_event;
  return typeof event === 'string' && !!event && !/screen\.(enter|entrance)/.test(event);
}
function visibleTracks(scene) {
  const nodes = sceneIndex(scene).nodes;
  return track => {
    if (track.ownerKey === undefined) return true;
    let node = nodes.get(track.ownerKey);
    if (!node || node.hidden) return false;
    if (['alpha', 'uv', 'color', 'clip_ratio'].includes(track.key)) {
      const clip = node.clip || scene.viewport;
      if (
        node.w <= 0 ||
        node.h <= 0 ||
        (clip &&
          (node.x + node.w <= clip.x ||
            node.y + node.h <= clip.y ||
            node.x >= clip.x + clip.w ||
            node.y >= clip.y + clip.h))
      )
        return false;
      if (track.key !== 'alpha' && node.alpha <= 0) return false;
    }
    for (; node; node = node.parent) {
      const branch = node.stateBranch;
      if (branch) {
        const owner = branch.owner,
          state = scene.interactionStates?.get(owner.key) || owner.interaction,
          active = activeControl(owner.value, {
            ...state,
            checked: state.checked ?? owner.vars['#toggle_state'],
          });
        if (branch.name !== active) return false;
      }
    }
    return true;
  };
}
export function animationSnapshot(scene, registry, playback) {
  if (!playback.enabled) return null;
  const visible = visibleTracks(scene);
  return (scene?.animationTracks || []).map(t => {
    if (!visible(t)) return null;
    const found = registry.lookup(t.ref.replace(/^@/, ''), t.context);
    if (!found) return null;
    const def = registry.resolve(found.name, found.value, found.data, new Set(), t.vars).value;
    if (!animationEventMatches(def, playback)) return null;
    const sample = sampleAnimation(
      t.ref,
      animationResetMatches(def, playback) ? 0 : animationLocalTime(def, playback),
      registry,
      t.context,
      t.vars,
      new Set(),
      { texture: t.texture, uvSize: t.uvSize },
    );
    return (
      sample &&
      (['alpha', 'uv', 'color', 'clip_ratio'].includes(t.key || sample.type)
        ? ['paint', t.key || sample.type]
        : [sample.type, sample.value])
    );
  });
}
export function animationsActive(scene, registry, playback) {
  const visible = visibleTracks(scene);
  return (
    playback.enabled &&
    (scene?.animationTracks || []).some(t => {
      if (!visible(t)) return false;
      const found = registry.lookup(t.ref.replace(/^@/, ''), t.context);
      if (!found) return false;
      const def = registry.resolve(found.name, found.value, found.data, new Set(), t.vars).value;
      if (animationResetMatches(def, playback) || !animationEventMatches(def, playback)) return false;
      return sampleAnimation(
        t.ref,
        animationLocalTime(def, playback),
        registry,
        t.context,
        t.vars,
        new Set(),
        { texture: t.texture, uvSize: t.uvSize },
      )?.active;
    })
  );
}

export function updatePaintAnimations(scene, registry, playback) {
  if (!playback.enabled) return false;
  const visible = visibleTracks(scene),
    nodes = sceneIndex(scene).nodes,
    candidates = new Map();
  let changed = false,
    alpha = false;
  for (const track of scene?.animationTracks || []) {
    const found = registry.lookup(track.ref.replace(/^@/, ''), track.context);
    if (!found) continue;
    const def = registry.resolve(found.name, found.value, found.data, new Set(), track.vars).value;
    const reset = animationResetMatches(def, playback);
    if (!reset && (!visible(track) || !animationEventMatches(def, playback))) continue;
    const sample = sampleAnimation(
        track.ref,
        reset ? 0 : animationLocalTime(def, playback),
        registry,
        track.context,
        track.vars,
        new Set(),
        { texture: track.texture, uvSize: track.uvSize },
      ),
      key = track.key || sample?.type,
      node = nodes.get(track.ownerKey);
    if (!node || !sample || sample.type === 'wait' || !['alpha', 'uv', 'color', 'clip_ratio'].includes(key))
      continue;
    let channels = candidates.get(node);
    if (!channels) candidates.set(node, (channels = new Map()));
    const priority = animationEventPriority(def, playback);
    if (priority >= (channels.get(key)?.priority ?? -Infinity)) channels.set(key, { sample, priority });
  }
  for (const [node, channels] of candidates)
    for (const [key, { sample }] of channels) {
      if (JSON.stringify(node.value[key]) === JSON.stringify(sample.value)) continue;
      node.value[key] = sample.value;
      if (sample.uv_size) node.value.uv_size = sample.uv_size;
      changed = true;
      alpha ||= key === 'alpha';
    }
  if (alpha)
    for (const node of sceneIndex(scene).depth) {
      const inherited = node.parent?.childAlpha ?? 1;
      node.alpha =
        inherited * (typeof node.value.alpha === 'number' ? Math.max(0, Math.min(1, node.value.alpha)) : 1);
      node.childAlpha = node.value.propagate_alpha === true ? node.alpha : inherited;
    }
  return changed;
}
