// TEX-22: custo de reagir a uma imagem alterada num documento pesado. Mudança só de pixels
// repinta o canvas: sem novo layout, sem refazer o grafo e sem reconstruir o Inspector.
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
  tga,
  until,
  writeAtomic,
} from './resource-watch-fixture.js';

const root = await tempDir('custo'),
  count = 2500;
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
  'custo',
  {
    'main.json': {
      namespace: 'custo',
      main: { type: 'panel', size: [320, 200], controls: [image('alvo', 'textures/ui/alvo', 10, 10), ...labels] },
    },
  },
  { 'textures/ui/alvo.png': png(RED), 'textures/ui/grande.tga': tga(BLUE, 2048, 2048) },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');

const session = await launch('custo'),
  { app, p } = session;
const counters = () =>
  p.evaluate(() => {
    const t = window.studioTest;
    return {
      misses: t.performanceStats.misses,
      builds: t.dependencyIndex.builds,
      revision: t.assets.revision,
      inspector: document.getElementById('inspector').firstElementChild,
    };
  });
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await until(async () => near((await pixel(p, 'alvo')).rgba, RED), 15000, 100), 'textura inicial');
  await p.waitForFunction(() => window.studioTest.preparation.pending === 0, null, { timeout: 30000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'alvo'));
  });
  await sleep(800);
  await p.evaluate(() => {
    window.__inspector = document.getElementById('inspector').firstElementChild;
  });
  const before = await counters(),
    times = [];
  for (const color of [GREEN, BLUE, RED, GREEN, BLUE]) {
    const started = performance.now();
    await writeAtomic(alvo, png(color));
    assert.ok(
      await until(async () => near((await pixel(p, 'alvo')).rgba, color), 8000, 15),
      'a edição não chegou à prévia',
    );
    times.push(Math.round(performance.now() - started));
    await sleep(500);
  }
  const after = await counters();
  assert.equal(after.misses, before.misses, 'mudança só de imagem refez o layout');
  assert.equal(after.builds, before.builds, 'mudança só de imagem refez o grafo de dependências');
  assert.equal(after.revision, before.revision, 'mudança só de imagem reconstruiu o índice de recursos');
  assert.ok(
    await p.evaluate(() => window.__inspector === document.getElementById('inspector').firstElementChild),
    'mudança só de imagem reconstruiu o Inspector',
  );
  const median = [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)];
  console.log('Reação com ' + count + ' controles: ' + times.join(', ') + ' ms, mediana ' + median + ' ms');
  assert.ok(median < 900, 'reação lenta: mediana de ' + median + ' ms');
  assert.deepEqual(session.errors, []);

  // TGA grande: o processo principal atende toda a janela e não pode parar para decodificar.
  // Outros programas atrasam o relógio sem aviso: o menor de três mostra o custo da decodificação.
  const stalls = [];
  for (let round = 0; round < 3; round++) {
    await app.evaluate(() => {
      let last = performance.now();
      globalThis.__stall = 0;
      globalThis.__probe = setInterval(() => {
        const now = performance.now();
        globalThis.__stall = Math.max(globalThis.__stall, now - last);
        last = now;
      }, 4);
    });
    const url = await p.evaluate(
      file => window.studio.image(file),
      path.join(root, 'textures', 'ui', 'grande.tga'),
    );
    assert.match(url, /^data:image\/png;base64,/);
    stalls.push(
      await app.evaluate(() => {
        clearInterval(globalThis.__probe);
        return Math.round(globalThis.__stall);
      }),
    );
  }
  console.log('Maior parada do processo principal com TGA de 2048x2048: ' + stalls.join(', ') + ' ms');
  assert.ok(Math.min(...stalls) < 120, 'o processo principal parou decodificando TGA: ' + stalls.join(', '));
  console.log('PASS imagem alterada repinta sem layout, grafo ou Inspector novos');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
