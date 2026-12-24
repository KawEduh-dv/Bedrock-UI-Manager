// TEX-19 e TEX-10: a janela Recursos descreve a ordem que o app usa de verdade. Três fontes reais,
// com extensões diferentes, e o que aparece no canvas é o que a janela diz.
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
  openFromExplorer,
  openPack,
  png,
  showsColor,
  tempDir,
  tga,
  until,
  write,
} from './resource-watch-fixture.js';

const base = await tempDir('camadas-base'),
  vanilla = path.join(base, 'resource_pack'),
  extra = await tempDir('camadas-extra'),
  root = await tempDir('camadas');
await write(vanilla, 'ui/_ui_defs.json', JSON.stringify({ ui_defs: ['ui/vanilla_tela.json'] }));
await write(vanilla, 'ui/vanilla_tela.json', JSON.stringify({ namespace: 'vanilla_tela', main: { type: 'panel' } }));
await write(vanilla, 'textures/ui/tres.tga', tga(BLUE));
await write(vanilla, 'textures/ui/duas.png', png(BLUE));
await write(vanilla, 'textures/ui/uma.png', png(BLUE));
await write(extra, 'textures/ui/tres.png', png(GREEN));
await write(extra, 'textures/ui/duas.tga', tga(GREEN));
await createPack(
  root,
  'camadas',
  {
    'main.json': {
      namespace: 'camadas',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('tres', 'textures/ui/tres', 10, 10),
          image('duas', 'textures/ui/duas', 60, 10),
          image('uma', 'textures/ui/uma', 110, 10),
        ],
      },
    },
  },
  { 'textures/ui/tres.tga': tga(RED) },
);

const session = await launch('camadas'),
  { p, app } = session;
const choose = target =>
  app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] });
  }, target);
const openResources = async () => {
  await p.locator('#studio-menu-resources>summary').click();
  await p.locator('[data-command-for=resources]').click();
  await p.locator('#resource-dialog[open]').waitFor();
};

try {
  // A base vanilla entra pelo fluxo real de importação da biblioteca.
  await choose(vanilla);
  const id = await p.evaluate(async () => {
    await window.studio.vanillaLibrary({ action: 'import', kind: 'folder' });
    for (let i = 0; i < 200; i++) {
      const state = await window.studio.vanillaLibrary({ action: 'status' });
      if (state.phase === 'completed') return state.id;
      if (state.phase === 'failed') throw Error(state.error);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw Error('a importação da base não terminou');
  });
  await p.evaluate(async id => {
    await window.studioTest.assets.add(await window.studio.vanillaLibrary({ action: 'activate', id }));
  }, id);
  await openPack(session, root);
  await choose(extra);
  await openResources();
  await p.locator('#add-source').click();
  await until(() => p.evaluate(() => window.studioTest.assets.sources.size === 3), 8000);
  const roles = await p.evaluate(() => [...window.studioTest.assets.sources.values()].map(row => row.role));
  assert.equal(roles.length, 3, 'as três fontes não abriram: ' + roles);

  // A frase da janela e a ordem da lista dizem a mesma coisa.
  const text = await p.locator('#source-precedence').textContent();
  assert.match(text, /^Base vanilla → pastas extras → pack aberto\./, text);
  assert.doesNotMatch(await p.locator('#resource-dialog').innerText(), /pack aberto → pastas extras/);
  const rows = await p.locator('#source-list .source-row').allTextContents();
  // A base vanilla achada no computador (D26, de fix/infra) também é uma fonte da camada vanilla:
  // a ordem é por camada, e cada fonte aberta tem a sua linha.
  assert.equal(
    rows.length,
    await p.evaluate(() => window.studioTest.assets.sources.size),
    'a lista não tem uma linha por fonte',
  );
  assert.deepEqual(
    rows.map(row => row.split(' ')[0]).filter((layer, i, all) => layer !== all[i - 1]),
    ['VANILLA', 'EXTRA', 'PROJETO'],
    'a lista não segue a ordem da frase',
  );
  await p.locator('#close-resources').click();

  // E o canvas confirma: quem está à direita da frase vence, mesmo com outra extensão.
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'tres', RED, 6000), 'o pack aberto devia vencer as outras camadas');
  assert.ok(await showsColor(p, 'duas', GREEN, 6000), 'a pasta extra devia vencer a vanilla');
  assert.ok(await showsColor(p, 'uma', BLUE, 6000), 'só a vanilla tem esta textura');

  // Em inglês a frase também sai traduzida.
  await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
  await openResources();
  assert.ok(
    await until(async () =>
      /^Vanilla base → extra folders → open pack\./.test(await p.locator('#source-precedence').textContent()),
    ),
    'frase sem tradução',
  );
  assert.deepEqual(session.errors, [], 'erro de página');
  console.log('ok: a janela Recursos descreve a ordem real das fontes');
} finally {
  await session.close();
  for (const folder of [root, extra, base])
    await fs.rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
