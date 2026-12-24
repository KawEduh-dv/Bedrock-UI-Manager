// Editor organization only. Groups never merge native animation definitions.
export function animationTrackGroups(tracks) {
  const groups = new Map();
  for (const track of tracks) {
    const key = track.target?.key || 'unlinked';
    if (!groups.has(key))
      groups.set(key, {
        key,
        target: track.target,
        label: track.target?.runtimeName || track.target?.name || 'Sem controle',
        tracks: [],
      });
    groups.get(key).tracks.push(track);
  }
  return [...groups.values()];
}
export function animationChannels(type, points = []) {
  if (type === 'color')
    return [
      'R',
      'G',
      'B',
      ...(points.some(point => Array.isArray(point.value) && point.value.length === 4) ? ['A'] : []),
    ];
  if (['offset', 'size', 'uv'].includes(type)) return ['X', 'Y'];
  if (['flip_book', 'aseprite_flip_book'].includes(type)) return ['Frames'];
  return [type];
}
export function groupKeyframes(group, start, end) {
  const times = new Map();
  for (const track of group.tracks)
    for (const point of track.model.points || []) {
      if (point.time < start || point.time > end) continue;
      if (!times.has(point.time)) times.set(point.time, { time: point.time, track, point, count: 0 });
      times.get(point.time).count++;
    }
  return [...times.values()].sort((a, b) => a.time - b.time);
}

// Alturas da timeline, as mesmas de renderTracks: régua, cabeçalho do controle, título da faixa e canal.
export const timelineRowHeights = { ruler: 34, control: 32, title: 27, channel: 42 };

/**
 * Altura do bloco de uma faixa na timeline: o título mais uma linha por canal.
 * renderTracks e trackGroupOffset usam esta conta, para a lista virtual e a rolagem concordarem.
 *
 * Exemplos:
 *   trackGroupHeight({ collapsed: false, model: { type: 'offset', points: [] } }) // 27 + 2 * 42 = 111
 *   trackGroupHeight({ collapsed: true, model: { type: 'offset', points: [] } }) // 27: só o título
 *
 * Avisos:
 *   - Lê timelineRowHeights na hora; mudou o CSS das linhas, mude ali também.
 *
 * @param {{ collapsed?: boolean, model: { type: string, points?: object[] } }} track faixa da timeline
 * @returns {number}
 */
export function trackGroupHeight(track) {
  const { title, channel } = timelineRowHeights;
  return (
    title + (track.collapsed ? 0 : animationChannels(track.model.type, track.model.points).length * channel)
  );
}

/**
 * Posição vertical da faixa `id` dentro da timeline, para rolar até ela.
 *
 * Exemplos:
 *   trackGroupOffset(this.tracks.values(), this.collapsedControls, track.id) // { top: 98, height: 69 }
 *   trackGroupOffset(tracks, new Set(['controle']), id) // null: o controle está recolhido
 *
 * Avisos:
 *   - Devolve null quando a faixa não existe ou o controle dela está recolhido.
 *   - As alturas seguem timelineRowHeights; mudou o CSS das linhas, mude ali também.
 *
 * @param {Iterable<object>} tracks faixas da timeline
 * @param {Set<string>} collapsedControls chaves dos controles recolhidos
 * @param {string} id faixa procurada
 * @returns {{ top: number, height: number } | null}
 */
export function trackGroupOffset(tracks, collapsedControls, id) {
  const { ruler, control: controlHeight } = timelineRowHeights;
  let top = ruler;
  for (const control of animationTrackGroups(tracks)) {
    top += controlHeight;
    if (collapsedControls.has(control.key)) {
      if (control.tracks.some(track => track.id === id)) return null;
      continue;
    }
    for (const track of control.tracks) {
      const height = trackGroupHeight(track);
      if (track.id === id) return { top, height };
      top += height;
    }
  }
  return null;
}
