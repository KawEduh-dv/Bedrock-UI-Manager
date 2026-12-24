// TEX-07: duas gravações seguidas com um documento de 300 controles. O canvas sempre termina
// igual ao disco, em qualquer intervalo entre elas.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  createPack,
  image,
  launch,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  sleep,
  tempDir,
  until,
} from './resource-watch-fixture.js';

const root = await tempDir('duas'),
  count = 300;
const labels = Array.from({ length: count }, (_, i) => ({
  ['t' + i]: {
    type: 'label',
    text: 'x' + i,
    size: [20, 10],
    offset: [(i % 30) * 10, 60 + Math.floor(i / 30)],
    anchor_from: 'top_left',
    anchor_to: 'top_left',
  },
}));
await createPack(
  root,
  'duas',
  {
    'main.json': {
      namespace: 'duas',
      main: { type: 'panel', size: [320, 200], controls: [image('alvo', 'textures/ui/alvo', 10, 10), ...labels] },
    },
  },
  { 'textures/ui/alvo.png': png(RED) },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');

const session = await launch('duas'),
  { p } = session;
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await until(async () => near((await pixel(p, 'alvo')).rgba, RED), 8000), 'textura inicial');
  await sleep(1200);
  const gaps = [];
  for (let gap = 180; gap <= 900; gap += gap < 380 ? 15 : 40) gaps.push(gap);
  const stale = [];
  for (const gap of gaps) {
    await fs.writeFile(alvo, png(RED));
    await until(async () => near((await pixel(p, 'alvo')).rgba, RED), 4000, 40);
    await sleep(500);
    await fs.writeFile(alvo, png(GREEN));
    await sleep(gap);
    await fs.writeFile(alvo, png(BLUE));
    if (!(await until(async () => near((await pixel(p, 'alvo')).rgba, BLUE), 3500, 40)))
      stale.push({ gap, canvas: (await pixel(p, 'alvo')).rgba?.join() });
  }
  assert.deepEqual(stale, [], 'segunda gravação perdida em ' + stale.length + ' de ' + gaps.length + ' rodadas');
  assert.deepEqual(session.errors, []);
  console.log('PASS ' + gaps.length + ' pares de gravações de 180 a 900 ms terminam iguais ao disco');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
