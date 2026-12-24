export function timelineDuration(tracks) {
  let duration = 0.01;
  for (const { model, frames } of tracks) {
    let end;
    if (frames?.length && ['flip_book', 'aseprite_flip_book'].includes(model.type)) {
      end = frames.reduce((sum, frame) => sum + frame.duration, 0) / 1000;
    } else if (model.type === 'flip_book') {
      end = model.flipbook?.frame_count / model.flipbook?.fps;
    } else {
      end = model.points?.at(-1)?.time;
    }
    duration = Math.max(duration, Number.isFinite(end) && end > 0 ? end : 1);
  }
  return duration;
}

export function snapTimelineTime(seconds, fps, enabled) {
  return enabled && fps > 0 ? Math.round(seconds * fps) / fps : seconds;
}

// One transport clock shared by preview controls and the animation workspace.
export function advanceTimeline(playback, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) throw Error('Intervalo temporal inválido.');
  if (!playback.running) return playback.time;
  const speed = Number.isFinite(playback.speed) ? playback.speed : 1;
  const next = playback.time + seconds * speed;
  playback.time =
    !playback.eventClocks && playback.loop && playback.duration > 0 ? next % playback.duration : next;
  return playback.time;
}
