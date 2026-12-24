import { animationEventMatches, animationResetMatches, sampleAnimation } from './animations.js';
import { projectAnimationProperties } from './layout.js';
import { bindingRows, bindingExpression } from './reactive.js';
import { evaluate } from './expression.js';
import { animationLocalTime, animationEventPriority } from './animation-event-clock.js';
const safety = new WeakMap();
// Geometry read through another control's binding requires the full resolver.
// Ordinary parent sizes, anchors, stacks, grids and clipping are rearranged by
// the same geometry engine, without rebuilding definitions or collections.
export function canProjectRuntimeAnimations(scene, registry) {
  if (!scene?.animationTracks?.length) return false;
  const cached = safety.get(scene);
  if (cached && cached.revision === registry.revision) return cached.safe;
  const safe = !(scene.bindingNodes || scene.items).some(n =>
    bindingRows(n.raw, n.vars).some(b => {
      if (!evaluate(b.source_control_name, n.vars)) return false;
      const expression = bindingExpression(b.source_property_name, n.vars);
      return /#(?:size|offset|width|height|x|y)\b/.test(String(expression));
    }),
  );
  safety.set(scene, { revision: registry.revision, safe });
  return safe;
}
export function runtimeAnimationProperties(scene, registry, playback) {
  const properties = new Map(),
    priorities = new Map();
  if (!playback.enabled) return properties;
  for (const track of scene.animationTracks || []) {
    const found = registry.lookup(track.ref.replace(/^@/, ''), track.context);
    if (!found) continue;
    const def = registry.resolve(found.name, found.value, found.data, new Set(), track.vars).value;
    const reset = animationResetMatches(def, playback);
    if (!reset && !animationEventMatches(def, playback)) continue;
    const sample = sampleAnimation(
        track.ref,
        reset ? 0 : animationLocalTime(def, playback),
        registry,
        track.context,
        track.vars,
        new Set(),
        { texture: track.texture },
      ),
      key = track.key || sample?.type;
    if (!sample || !['size', 'offset'].includes(key)) continue;
    let channels = priorities.get(track.ownerKey);
    if (!channels) priorities.set(track.ownerKey, (channels = new Map()));
    const priority = animationEventPriority(def, playback);
    if (priority < (channels.get(key) ?? -Infinity)) continue;
    channels.set(key, priority);
    properties.set(track.ownerKey, { ...properties.get(track.ownerKey), [key]: sample.value });
  }
  return properties;
}
export function projectRuntimeAnimations(scene, registry, playback, geometry) {
  if (!playback.enabled || !canProjectRuntimeAnimations(scene, registry)) return scene;
  const properties = runtimeAnimationProperties(scene, registry, playback);
  if (!properties.size) return scene;
  return projectAnimationProperties(scene, properties, geometry);
}
