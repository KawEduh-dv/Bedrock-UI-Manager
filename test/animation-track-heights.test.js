import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { timelineRowHeights, trackGroupHeight, trackGroupOffset } from '../src/animation-track-groups.js';

// ANIM-44: renderTracks repetia à mão 34, 32, 27 e 42. Se um lado mudasse sem o
// outro, revealTrack rolava para o lugar errado. As duas contas agora saem de
// timelineRowHeights e de trackGroupHeight.

const track = (id, type, collapsed = false) => ({ id, collapsed, target: { key: 'a' }, model: { type, points: [] } });

test('trackGroupHeight soma título e canais, e só o título quando recolhida', () => {
  const { title, channel } = timelineRowHeights;
  assert.equal(trackGroupHeight(track('o', 'offset')), title + 2 * channel);
  assert.equal(trackGroupHeight(track('a', 'alpha')), title + channel);
  assert.equal(trackGroupHeight(track('c', 'offset', true)), title);
});

test('trackGroupOffset acompanha uma mudança em timelineRowHeights', () => {
  const saved = { ...timelineRowHeights };
  try {
    Object.assign(timelineRowHeights, { ruler: 10, control: 5, title: 3, channel: 7 });
    const tracks = [track('o', 'offset'), track('a', 'alpha')];
    assert.deepEqual(trackGroupOffset(tracks, new Set(), 'a'), { top: 10 + 5 + 3 + 2 * 7, height: 3 + 7 });
  } finally {
    Object.assign(timelineRowHeights, saved);
  }
});

test('renderTracks usa as mesmas alturas, sem números repetidos', () => {
  const source = readFileSync(new URL('../src/animation-workspace.js', import.meta.url), 'utf8'),
    start = source.indexOf('  renderTracks() {'),
    body = source.slice(start, source.indexOf('\n  }\n', start));
  assert.ok(start > 0);
  assert.match(body, /trackGroupHeight\(track\)/);
  assert.match(body, /timelineRowHeights/);
  assert.doesNotMatch(body, /groupTop = 34|groupTop \+= 32|27 \+ \(|\* 42\b/);
});
