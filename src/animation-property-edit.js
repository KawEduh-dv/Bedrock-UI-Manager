import { insertKeyframe } from './timeline-edit.js';
import { validatePoints } from './timeline.js';
export const keyframePropertyTypes = Object.freeze({
  offset: 'offset',
  size: 'size',
  alpha: 'alpha',
  color: 'color',
  uv: 'uv',
  clip_ratio: 'clip',
});
export function propertyKeyframeEdit(model, time, value, { autoKey = true } = {}) {
  if (!Number.isFinite(time) || time < 0 || time > 3600) throw Error('Tempo de keyframe inválido.');
  const points = structuredClone(model.points),
    existing = points.find(p => Math.abs(p.time - time) < 0.000001);
  if (!existing && !autoKey)
    throw Error('Não há keyframe neste tempo. Ative Auto-key ou adicione um keyframe.');
  const result = existing ? { points, id: existing.id } : insertKeyframe(model.type, points, time);
  const point = result.points.find(p => p.id === result.id);
  point.value = structuredClone(value);
  validatePoints(model.type, result.points);
  return { model: { ...model, points: result.points }, id: result.id };
}

export function animationDragStarted(start, point, origin, event) {
  const client = [origin?.clientX, origin?.clientY, event?.clientX, event?.clientY];
  return client.every(Number.isFinite)
    ? Math.hypot(event.clientX - origin.clientX, event.clientY - origin.clientY) >= 3
    : Math.hypot(point.x - start.x, point.y - start.y) >= 0.25;
}
