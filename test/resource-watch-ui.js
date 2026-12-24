// TEX-04: a vigilância cobre a fonte inteira, não o grafo do documento ativo. Vale para
// aba de fundo, textura recém-aplicada, imagem importada e sidecar de metadados.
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
  launch,
  near,
  openFromExplorer,
  openPack,
  openTab,
  pixel,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  write,
  writeAtomic,
} from './resource-watch-fixture.js';

const root = await tempDir('vigia'),
  tools = await tempDir('vigia-origem');
const panel = (namespace, ...controls) => ({ namespace, main: { type: 'panel', size: [320, 200], controls } });
const nine = (x, y) => (x < 4 || y < 4 || x >= 12 || y >= 12 ? [0, 0, 0, 255] : [255, 255, 255, 255]);
await createPack(
  root,
  'vigia',
  {
    'main.json': panel(
      'vigia',
      image('alvo', 'textures/ui/alvo', 10, 10),
      image('nove', 'textures/ui/nove', 60, 10, { size: [96, 96] }),
      image('aplicada', 'textures/ui/aplicada', 170, 10),
      image('natural', 'textures/ui/natural', 10, 120, { size: ['default', 'default'] }),
    ),
    'outra.json': panel('vigia_outra', image('outra', 'textures/ui/so_outra', 10, 10)),
  },
  {
    'textures/ui/alvo.png': png(RED),
    'textures/ui/so_outra.png': png(YELLOW),
    'textures/ui/aplicada.png': png(RED),
    'textures/ui/nova_opcao.png': png(YELLOW),
    'textures/ui/natural.png': png(GREEN),
    'textures/ui/nove.png': png(nine),
    'textures/ui/nove.json': JSON.stringify({ nineslice_size: 4, base_size: [16, 16] }),
  },
);

const session = await launch('vigia'),
  { app, p } = session;
const texture = name => path.join(root, 'textures', 'ui', name);
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // Edição com outra aba ativa: ao voltar, a prévia segue o disco.
  await openFromExplorer(session, 'outra.json');
  await writeAtomic(texture('alvo.png'), png(GREEN));
  await openTab(session, 'main.json');
  assert.ok(
    await showsColor(p, 'alvo', GREEN, 4000),
    'edição com outra aba ativa ficou para trás: ' + JSON.stringify(await pixel(p, 'alvo')),
  );

  // Sidecar: os metadados em memória seguem o arquivo e a nine-slice muda na prévia.
  const nineRows = await p.evaluate(() => window.studioTest.assets.textureMetadata('textures/ui/nove'));
  assert.equal(nineRows.nineslice_size, 4);
  await fs.writeFile(texture('nove.json'), JSON.stringify({ nineslice_size: 2, base_size: [16, 16] }));
  assert.ok(
    await until(
      () =>
        p.evaluate(
          () => window.studioTest.assets.textureMetadata('textures/ui/nove').nineslice_size === 2,
        ),
      4000,
    ),
    'sidecar alterado não chegou aos metadados',
  );

  // Textura aplicada pelo Inspector depois da abertura do documento.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'aplicada'));
  });
  const field = p.getByRole('textbox', { name: 'Caminho da textura', exact: true });
  await field.fill('textures/ui/nova_opcao');
  await field.press('Enter');
  assert.ok(await showsColor(p, 'aplicada', YELLOW, 4000), 'textura aplicada não apareceu');
  await writeAtomic(texture('nova_opcao.png'), png(BLUE));
  assert.ok(
    await showsColor(p, 'aplicada', BLUE, 4000),
    'textura recém-aplicada não é vigiada: ' + JSON.stringify(await pixel(p, 'aplicada')),
  );

  // Imagem importada pelo app também passa a ser vigiada.
  const source = path.join(tools, 'origem.png');
  await fs.writeFile(source, png(GREEN));
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, source);
  await p.evaluate(() => {
    document.getElementById('custom-image-path').value = 'textures/ui/importada.png';
    document.getElementById('import-image').click();
  });
  assert.ok(await until(() => fs.stat(texture('importada.png')).catch(() => false), 4000), 'não importou');
  assert.ok(await showsColor(p, 'aplicada', GREEN, 4000), 'imagem importada não apareceu');
  await writeAtomic(texture('importada.png'), png(RED));
  assert.ok(
    await showsColor(p, 'aplicada', RED, 4000),
    'imagem importada não é vigiada: ' + JSON.stringify(await pixel(p, 'aplicada')),
  );

  // Imagem que muda de tamanho refaz o layout de quem depende dela, mesmo sem mudar texto.
  const width = () =>
    p.evaluate(() => window.studioTest.getScene().items.find(n => n.runtimeName === 'natural').w);
  assert.equal(await width(), 16);
  await writeAtomic(texture('natural.png'), png(RED, 48, 16));
  assert.ok(await until(async () => (await width()) === 48, 4000), 'a dimensão nova não chegou ao layout');

  // Ao ganhar foco, o app confere o disco mesmo sem nenhum evento do sistema de arquivos.
  await app.evaluate(() => {
    const { ResourceWatcher } = process.mainModule.require('./resource-watcher.cjs');
    ResourceWatcher.prototype.notice = () => {};
  });
  await writeAtomic(texture('alvo.png'), png(BLUE));
  await write(root, 'textures/ui/so_no_foco.png', png(RED));
  await sleep(2300);
  assert.ok(near((await pixel(p, 'alvo')).rgba, GREEN), 'sem evento nada deveria mudar antes do foco');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].emit('focus'));
  assert.ok(
    await showsColor(p, 'alvo', BLUE, 4000),
    'ganhar foco não encontrou a mudança: ' + JSON.stringify(await pixel(p, 'alvo')),
  );
  assert.ok(
    await until(() => p.evaluate(() => !!window.studioTest.assets.texturePath('textures/ui/so_no_foco')), 4000),
    'ganhar foco não encontrou o arquivo novo',
  );
  assert.deepEqual(session.errors, []);
  console.log('PASS a vigilância cobre aba de fundo, sidecar, textura aplicada e imagem importada');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  await fs.rm(tools, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
