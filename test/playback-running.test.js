import test from 'node:test';
import assert from 'node:assert/strict';
import { replacePlayback, watchPlaybackRunning } from '../src/playback-running.js';

// ANIM-42: o botão global de animações observa playback.running em vez de mudar só no próprio clique.
test('ANIM-42: avisa cada troca de playback.running, venha de onde vier', () => {
  const playback = { enabled: false, running: false, time: 0 },
    seen = [];
  watchPlaybackRunning(playback, running => seen.push(running));
  playback.running = true;
  playback.running = true;
  Object.assign(playback, { time: 2 }, { running: false });
  playback.running = 0;
  assert.deepEqual(seen, [true, false]);
  assert.equal(playback.running, 0);
});

test('ANIM-42: cópias do estado continuam com o valor, sem o acessor', () => {
  const playback = { running: true, speed: 1 };
  watchPlaybackRunning(playback, () => {});
  const copy = { ...playback };
  assert.deepEqual(copy, { running: true, speed: 1 });
  assert.deepEqual(structuredClone(playback), { running: true, speed: 1 });
  assert.equal(Object.getOwnPropertyDescriptor(copy, 'running').writable, true);
});

test('ANIM-42: desfazer a observação mantém o valor atual', () => {
  const playback = { running: false },
    seen = [],
    stop = watchPlaybackRunning(playback, running => seen.push(running));
  playback.running = true;
  stop();
  playback.running = false;
  assert.deepEqual(seen, [true]);
  assert.equal(playback.running, false);
});

test('ANIM-42: trocar o estado inteiro mantém a observação de running', () => {
  const playback = { running: false, time: 3, loop: true },
    seen = [];
  watchPlaybackRunning(playback, running => seen.push(running));
  playback.running = true;
  replacePlayback(playback, { time: 0, running: false });
  assert.deepEqual({ ...playback }, { running: false, time: 0 });
  playback.running = true;
  assert.deepEqual(seen, [true, false, true]);
});
