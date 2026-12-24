const clone = value => structuredClone(value),
  round = value => Number(value.toFixed(6)),
  same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const isMirroredTimeline = points =>
  Array.isArray(points) &&
  points.length > 2 &&
  points.every(point =>
    points.some(
      other =>
        Math.abs(other.time - (points.at(-1).time - point.time)) < 0.000001 && same(other.value, point.value),
    ),
  );
export function reverseEasing(value = 'linear') {
  return value.startsWith('in_out_')
    ? value
    : value.startsWith('in_')
      ? 'out_' + value.slice(3)
      : value.startsWith('out_')
        ? 'in_' + value.slice(4)
        : value;
}
export function playbackPoints(points, mode = 'hold', { editedId, entering = false } = {}) {
  const frames = clone(points).sort((a, b) => a.time - b.time);
  if (!['hold', 'loop', 'mirror', 'native-loop'].includes(mode)) throw Error('Modo de animação inválido.');
  if (frames.length < 2) return frames;
  const first = frames[0],
    last = frames.at(-1),
    duration = last.time;
  if (mode === 'hold' || mode === 'native-loop') return frames;
  if (mode === 'loop') {
    // Com 2 keyframes, copiar um extremo sobre o outro apagaria o movimento. A ida vai até a metade e a
    // volta ao primeiro valor ocupa a outra metade, mantendo a duração total, como na reversa espelhada.
    if (frames.length === 2 && !same(first.value, last.value)) {
      last.time = round(duration / 2);
      frames.push({
        id: 'return_' + last.id,
        time: duration,
        value: clone(first.value),
        easing: reverseEasing(last.easing),
      });
      return frames;
    }
    if (editedId === last.id) first.value = clone(last.value);
    else last.value = clone(first.value);
    return frames;
  }
  if (!(duration > 0)) throw Error('A reversa precisa de duração positiva.');
  const half = duration / 2,
    edited = frames.find(p => p.id === editedId),
    symmetric = frames.every(p =>
      frames.some(q => Math.abs(q.time - (duration - p.time)) < 0.000001 && same(q.value, p.value)),
    );
  let forward;
  if (entering && !symmetric)
    forward = frames.map(p => ({ ...p, time: round(p.time / 2), mirrorOf: undefined }));
  else forward = frames.filter(p => !p.mirrorOf && p.time <= half + 0.000001);
  if (!forward.length) throw Error('A reversa precisa começar em0s.');
  if (!entering && edited && (edited.mirrorOf || edited.time > half)) {
    const targetTime = round(duration - edited.time),
      paired = forward.find(p => p.id === edited.mirrorOf || Math.abs(p.time - targetTime) < 0.000001);
    if (!(targetTime >= 0 && targetTime < half))
      throw Error('O ponto espelhado precisa permanecer na segunda metade.');
    if (paired) {
      paired.time = targetTime;
      paired.value = clone(edited.value);
      const index = forward.indexOf(paired);
      if (forward[index + 1]) forward[index + 1].easing = reverseEasing(edited.easing);
    } else
      forward.push({
        ...edited,
        id: edited.mirrorOf || 'pair_' + edited.id,
        time: targetTime,
        mirrorOf: undefined,
      });
  }
  forward.sort((a, b) => a.time - b.time);
  if (!forward.some(p => Math.abs(p.time - half) < 0.000001))
    forward.push({
      id: 'midpoint_' + first.id,
      time: round(half),
      value: clone(forward.at(-1).value),
      easing: 'linear',
    });
  const reflected = forward
    .slice(0, -1)
    .reverse()
    .map(point => {
      const index = forward.indexOf(point),
        prior = frames.find(p => p.mirrorOf === point.id),
        native = { ...(point.native || {}) };
      for (const key of ['play_event', 'reset_event', 'end_event', 'destroy_at_end']) delete native[key];
      // wait:true marca o trecho que chega ao keyframe. Na volta, o trecho que chega ao espelho deste ponto
      // é o espelho do trecho que saía dele na ida, então a espera vem do ponto seguinte, como o easing.
      const { wait: _wait, ...rest } = point;
      return {
        ...rest,
        ...(forward[index + 1]?.wait ? { wait: true } : {}),
        id: prior?.id || 'mirror_' + point.id,
        mirrorOf: point.id,
        time: round(duration - point.time),
        value: clone(point.value),
        easing: reverseEasing(forward[index + 1]?.easing),
        native,
        ...(point.end_event ? { end_event: undefined } : {}),
      };
    });
  const result = [...forward, ...reflected].sort((a, b) => a.time - b.time);
  if (result.length > 512) throw Error('A reversa excede512 keyframes.');
  return result;
}
