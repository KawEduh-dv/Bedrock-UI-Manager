// Serializable event transport. It belongs to document playback, never to JSON.
// Authoring without a session retains explicit playhead sampling.
export function beginAnimationEventSession(playback, event = 'screen.enter') {
  playback.time = 0;
  playback.eventClocks = { serial: 0, events: {} };
  dispatchAnimationEvents(playback, [event]);
}

export function dispatchAnimationEvents(playback, events) {
  const names = [...new Set(events.filter(event => typeof event === 'string' && event))];
  playback.event = names[0] || 'button.click';
  playback.eventBatch = { primary: playback.event, events: names };
  const clocks = playback.eventClocks;
  if (!clocks) {
    playback.time = 0;
    return;
  }
  const sequence = ++clocks.serial;
  for (const name of names)
    Object.defineProperty(clocks.events, name, {
      value: { time: playback.time, sequence },
      enumerable: true,
      writable: true,
      configurable: true,
    });
}

export function eventOccurrence(playback, name) {
  const events = playback?.eventClocks?.events;
  return events && Object.hasOwn(events, name) ? events[name] : undefined;
}

export function animationLocalTime(definition, playback) {
  const start = eventOccurrence(playback, definition.play_event);
  return start ? Math.max(0, playback.time - start.time) : playback?.time || 0;
}

export function animationEventPriority(definition, playback) {
  const start = eventOccurrence(playback, definition.play_event);
  const reset = definition.resettable !== false && eventOccurrence(playback, definition.reset_event);
  return Math.max(start?.sequence || 0, reset?.sequence || 0);
}
