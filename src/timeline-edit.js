import { sampleTimeline, validatePoints } from './timeline.js';
let sequence = 0;
export const frameId = () => 'frame_' + ++sequence;
export const identifyFrames = points => points.map(p => ({ ...p, id: p.id || frameId() }));
export function moveKeyframes(
  type,
  points,
  selected,
  delta,
  { fps = 60, snap = true, markers = [], threshold = 0.015, active } = {},
) {
  const original = identifyFrames(points),
    movable = original.filter((p, i) => i > 0 && selected.has(p.id));
  if (!movable.length) return original;
  const lead = movable.find(p => p.id === active) || movable[0];
  let shift = delta;
  if (snap) {
    const candidate = lead.time + shift,
      frame = Math.round(candidate * fps) / fps,
      targets = [0, ...original.filter(p => !selected.has(p.id)).map(p => p.time), ...markers];
    const match = targets
      .filter(t => Math.abs(t - candidate) < threshold)
      .sort((a, b) => Math.abs(a - candidate) - Math.abs(b - candidate))[0];
    shift = (match ?? frame) - lead.time;
  }
  // O keyframe para a 1 frame do vizinho, para não gravar segmento quase nulo. Se já estava mais
  // perto que isso, só não se aproxima mais.
  const frame = 1 / fps;
  let low = -Infinity,
    high = Infinity;
  for (const [i, p] of original.entries())
    if (i > 0 && selected.has(p.id)) {
      let prev = i - 1;
      while (prev > 0 && selected.has(original[prev].id)) prev--;
      let next = i + 1;
      while (next < original.length && selected.has(original[next].id)) next++;
      low = Math.max(low, Math.min(0, original[prev].time + frame - p.time));
      high = Math.min(high, Math.max(0, (original[next]?.time ?? 3600 + frame) - frame - p.time));
    }
  shift = Math.max(low, Math.min(high, shift));
  const moved = original.map((p, i) =>
    i > 0 && selected.has(p.id) ? { ...p, time: Number((p.time + shift).toFixed(6)) } : p,
  );
  validatePoints(type, moved);
  return moved;
}
export function insertKeyframe(type, points, time, value) {
  if (!Number.isFinite(time) || time < 0 || time > 3600) throw Error('Tempo fora do intervalo 0–3600 s.');
  const nearest = points.find(p => Math.abs(p.time - time) < 0.000001);
  if (nearest) return { points: identifyFrames(points), id: nearest.id };
  const frame = {
      id: frameId(),
      time: Number(time.toFixed(6)),
      value: structuredClone(value ?? sampleTimeline(type, points, time)),
      easing: 'linear',
    },
    next = [...identifyFrames(points), frame].sort((a, b) => a.time - b.time);
  validatePoints(type, next);
  return { points: next, id: frame.id };
}
export function deleteKeyframes(type, points, selection) {
  const next = points.filter((p, i) => i === 0 || !selection.has(p.id));
  validatePoints(type, next);
  return next;
}
export function copyKeyframes(points, selection) {
  return structuredClone(points.filter(p => selection.has(p.id)));
}
export function pasteKeyframes(type, points, clipboard, time) {
  if (!clipboard?.length) throw Error('Copie keyframes desta propriedade antes de colar.');
  let next = identifyFrames(points),
    selected = new Set();
  const first = Math.min(...clipboard.map(p => p.time));
  for (const p of clipboard) {
    let at = time + p.time - first;
    while (next.some(n => Math.abs(n.time - at) < 0.000001)) at += 1 / 60;
    const frame = { ...structuredClone(p), id: frameId(), time: Number(at.toFixed(6)) };
    next.push(frame);
    selected.add(frame.id);
  }
  next.sort((a, b) => a.time - b.time);
  validatePoints(type, next);
  return { points: next, selected };
}
export function scaleKeyframes(type, points, selection, factor) {
  if (!(factor > 0 && Number.isFinite(factor))) throw Error('Escala temporal precisa ser positiva.');
  const start = Math.min(...points.filter(p => selection.has(p.id)).map(p => p.time)),
    next = points
      .map(p => (selection.has(p.id) ? { ...p, time: start + (p.time - start) * factor } : p))
      .sort((a, b) => a.time - b.time);
  validatePoints(type, next);
  return next;
}
