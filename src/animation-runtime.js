import { timelineSampler, animationProperty } from './timeline.js';
import { timelineDuration } from './animation-timeline.js';
import { interpolate } from './animation-interpolation.js';
import { spriteFrameAt } from './sprite-resource.js';
import { AnimationController, composeAnimationLayers } from './animation-controller.js';

function prepareTrack(track) {
  const { type, points, playback_mode } = track.model;
  const loop = ['loop', 'native-loop'].includes(playback_mode);
  const duration = timelineDuration([track]);
  if (type === 'flip_book' || type === 'aseprite_flip_book') {
    if (!track.frames?.length) return null;
    const frames = structuredClone(track.frames);
    return {
      duration,
      loop,
      sample(time) {
        // Native flipbooks cycle unless their authoring mode holds or the definition has looping:false.
        const cycle = playback_mode !== 'hold' && track.model.flipbook?.looping !== false,
          frame = frames[spriteFrameAt(frames, time * 1000, cycle)];
        return {
          uv: [frame.x, frame.y],
          uv_size: [frame.w, frame.h],
          ...(track.texture ? { texture: track.texture } : {}),
        };
      },
    };
  }
  // Copy values once. Sampling never changes the keyframes being edited.
  const sample = timelineSampler(type, structuredClone(points), { loop });
  return {
    duration,
    loop,
    sample(time) {
      const value = sample(time);
      return value === null ? null : { [animationProperty(type)]: value };
    },
  };
}

function sampleInstance(instance) {
  const values = instance.clip.sample(instance.time);
  if (!values || !instance.previous || !instance.transition) return values;
  const previous = sampleInstance(instance.previous);
  if (!previous) return values;
  const progress = Math.min(1, instance.transitionTime / instance.transition);
  return Object.fromEntries(
    Object.entries(values).map(([property, value]) => [
      property,
      property in previous ? interpolate(previous[property], value, progress) : value,
    ]),
  );
}

export class AnimationRuntime {
  constructor() {
    this.controller = new AnimationController();
    this.prepared = new Map();
  }

  synchronize(tracks, nodes) {
    const present = new Set();
    for (const track of tracks) {
      if (!track.target || !nodes.has(track.target.key)) continue;
      const id = track.id || track;
      present.add(id);
      const previous = this.prepared.get(id);
      // Existing editing commands invalidate sampler when a keyframe changes.
      if (
        previous?.track === track &&
        previous.model === track.model &&
        previous.points === track.model.points &&
        previous.frames === track.frames &&
        previous.sampler === track.sampler &&
        previous.mode === track.model.playback_mode
      )
        continue;
      try {
        const clip = prepareTrack(track);
        if (!clip) continue;
        track.sampler = clip.sample;
        this.controller.play(id, clip, { group: id, priority: track.priority || 0 });
        this.prepared.set(id, {
          track,
          model: track.model,
          points: track.model.points,
          frames: track.frames,
          sampler: track.sampler,
          mode: track.model.playback_mode,
        });
      } catch {
        // An incomplete draft retains its last valid program until the edit commits.
      }
    }
    for (const id of this.prepared.keys())
      if (!present.has(id)) {
        this.prepared.delete(id);
        this.controller.remove(id);
      }
  }

  sample(tracks, nodes, overrides, time) {
    this.synchronize(tracks, nodes);
    const layers = [];
    for (const instance of this.controller.layers()) {
      const track = this.prepared.get(instance.id)?.track;
      if (!track) continue;
      this.controller.seek(instance.id, time);
      const values = sampleInstance(instance);
      if (values) layers.push({ target: track.target.key, values, priority: instance.priority });
    }
    for (const [target, values] of overrides) layers.push({ target, values, priority: Infinity });
    return composeAnimationLayers(layers);
  }

  clear() {
    this.prepared.clear();
    this.controller.clear();
  }
}

// Compatibility for callers that evaluate a single isolated preview.
export function sampleWorkspaceProperties(tracks, nodes, overrides, time) {
  return new AnimationRuntime().sample(tracks, nodes, overrides, time);
}

export { sampleInstance };
