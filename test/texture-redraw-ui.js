// TEX-11: o canvas redesenha sozinho a cada mudança de estado da textura. Nada de interação,
// nada de draw() manual: apagar, restaurar e corromper aparecem como a pessoa espera.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  GREEN,
  RED,
  createPack,
  image,
  isErrorTile,
  launch,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  tempDir,
  textureState,
  until,
} from './resource-watch-fixture.js';

const root = await tempDir('desenho');
await createPack(
  root,
  'desenho',
  {
    'main.json': {
      namespace: 'desenho',
      main: { type: 'panel', size: [320, 200], controls: [image('alvo', 'textures/ui/alvo', 10, 10)] },
    },
  },
  { 'textures/ui/alvo.png': png(RED) },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');

const session = await launch('desenho'),
  { p } = session;
const shown = async () => (await pixel(p, 'alvo')).rgba;
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // Apagado: ladrilho de erro sem nenhuma interação, nunca o quadrado cinza de "carregando".
  await fs.rm(alvo);
  assert.ok(
    await until(async () => isErrorTile(await shown()), 4000),
    'arquivo apagado ficou sem ladrilho: ' +
      JSON.stringify([await shown(), await textureState(p, 'textures/ui/alvo')]),
  );
  assert.equal((await textureState(p, 'textures/ui/alvo')).status.state, 'missing');

  // Restaurado com outra cor.
  await fs.writeFile(alvo, png(GREEN));
  assert.ok(await showsColor(p, 'alvo', GREEN, 4000), 'arquivo restaurado não voltou à prévia');

  // Corrompido: estado e canvas concordam, e o conserto volta sozinho.
  await fs.writeFile(alvo, Buffer.from('isto nao e um png'));
  assert.ok(
    await until(async () => isErrorTile(await shown()), 4000),
    'arquivo corrompido sem ladrilho: ' + JSON.stringify(await shown()),
  );
  assert.equal((await textureState(p, 'textures/ui/alvo')).status.state, 'error');
  await fs.writeFile(alvo, png(RED));
  assert.ok(await showsColor(p, 'alvo', RED, 4000), 'arquivo consertado não voltou à prévia');
  assert.equal((await textureState(p, 'textures/ui/alvo')).status.state, 'ready');
  assert.ok(near(await shown(), RED));
  assert.deepEqual(session.errors, []);
  console.log('PASS apagar, restaurar e corromper redesenham o canvas sem interação');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
