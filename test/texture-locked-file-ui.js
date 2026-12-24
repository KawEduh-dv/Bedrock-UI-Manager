// TEX-06: arquivo travado por outro programa nunca derruba a imagem boa, e ela segue o disco
// sozinha quando a trava sai, mesmo que soltar a trava não gere nenhum evento.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  YELLOW,
  createPack,
  image,
  isErrorTile,
  launch,
  lockFile,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  sleep,
  tempDir,
  textureState,
  until,
} from './resource-watch-fixture.js';

const root = await tempDir('trava'),
  tools = await tempDir('trava-origem');
await createPack(
  root,
  'trava',
  {
    'main.json': {
      namespace: 'trava',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [image('alvo', 'textures/ui/alvo', 10, 10), image('viz', 'textures/ui/vizinho', 60, 10)],
      },
    },
    'tardia.json': {
      namespace: 'tardia',
      main: { type: 'panel', size: [320, 200], controls: [image('tardia', 'textures/ui/tardia', 10, 10)] },
    },
  },
  {
    'textures/ui/alvo.png': png(RED),
    'textures/ui/vizinho.png': png(YELLOW),
    'textures/ui/tardia.png': png(GREEN),
  },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png'),
  vizinho = path.join(root, 'textures', 'ui', 'vizinho.png'),
  tardia = path.join(root, 'textures', 'ui', 'tardia.png'),
  azul = path.join(tools, 'azul.png');
await fs.writeFile(azul, png(BLUE));

const session = await launch('trava'),
  { p } = session;
// Durante a trava, a prévia só pode mostrar a imagem boa.
async function watchWhile(released, color) {
  const seen = [];
  let done = false;
  released.then(() => (done = true));
  while (!done) {
    seen.push((await pixel(p, 'alvo')).rgba);
    await sleep(70);
  }
  const wrong = seen.filter(rgba => !near(rgba, color) && !near(rgba, BLUE));
  assert.deepEqual(wrong, [], 'a imagem sumiu enquanto o arquivo estava travado');
  return seen.length;
}
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // Trava sem alteração, com um vizinho mudando: a textura boa não cai.
  const hold = lockFile(alvo, { holdMs: 2500 });
  await hold.locked;
  await fs.writeFile(vizinho, png(GREEN));
  assert.ok(await showsColor(p, 'viz', GREEN, 4000), 'vizinho deveria atualizar durante a trava');
  await watchWhile(hold.released, RED);
  await sleep(1200);
  assert.ok(near((await pixel(p, 'alvo')).rgba, RED), 'a imagem caiu depois da trava sem alteração');
  assert.equal((await textureState(p, 'textures/ui/alvo')).status.state, 'ready');

  // Gravação sob trava exclusiva: a imagem boa fica e o valor final é o do disco, sem interação.
  const saving = lockFile(alvo, { holdMs: 1800, bytesFrom: azul });
  await saving.locked;
  await watchWhile(saving.released, RED);
  assert.ok(
    await showsColor(p, 'alvo', BLUE, 7000),
    'a imagem não voltou sozinha: ' +
      JSON.stringify([await pixel(p, 'alvo'), await textureState(p, 'textures/ui/alvo')]),
  );
  assert.equal((await textureState(p, 'textures/ui/alvo')).status.state, 'ready');

  // Sem imagem anterior: a primeira carga espera a trava em vez de cair em erro definitivo.
  const first = lockFile(tardia, { holdMs: 2200 });
  await first.locked;
  await openFromExplorer(session, 'tardia.json');
  await first.released;
  assert.ok(
    await until(async () => near((await pixel(p, 'tardia')).rgba, GREEN), 7000),
    'a primeira carga não se recuperou: ' +
      JSON.stringify([await pixel(p, 'tardia'), await textureState(p, 'textures/ui/tardia')]),
  );
  assert.ok(!isErrorTile((await pixel(p, 'tardia')).rgba));
  assert.deepEqual(session.errors, []);
  console.log('PASS arquivo travado mantém a imagem boa e volta sozinho quando a trava sai');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  await fs.rm(tools, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
