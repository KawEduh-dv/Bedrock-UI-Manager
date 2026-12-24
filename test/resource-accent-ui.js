// TEX-17: acento e espaço valem no nome da imagem. Uma textura de pasta extra com acento entra no
// pack pelo seletor visual, e uma imagem importada pode ter acento no caminho de destino.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  clickControl,
  createPack,
  image,
  launch,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  write,
} from './resource-watch-fixture.js';

const root = await tempDir('acento'),
  extra = await tempDir('acento-extra'),
  tools = await tempDir('acento-origem');
await createPack(
  root,
  'acento',
  {
    'main.json': {
      namespace: 'acento',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [image('alvo', 'textures/ui/base', 10, 10), image('segundo', 'textures/ui/base', 60, 10)],
      },
    },
  },
  { 'textures/ui/base.png': png(RED) },
);
await write(extra, 'textures/ui/botão azul.png', png(BLUE));
await write(extra, 'textures/ui/botão azul.json', '{ "nineslice_size": 2 }');
const chosen = path.join(tools, 'ícone verde.png');
await fs.writeFile(chosen, png(GREEN));

const session = await launch('acento'),
  { p, app } = session;
const choose = target =>
  app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] });
  }, target);
const textureOf = name =>
  p.evaluate(name => {
    const row = window.studioTest
      .getDocument()
      .data.main.controls.find(control => Object.keys(control)[0] === name);
    return row[name].texture;
  }, name);

const openResources = async () => {
  await p.locator('#studio-menu-resources>summary').click();
  await p.locator('[data-command-for=resources]').click();
  await p.locator('#resource-dialog[open]').waitFor();
};

try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 6000), 'a imagem inicial não apareceu');

  // Pasta extra com acento, copiada para o pack ao aplicar pelo seletor visual.
  await choose(extra);
  await openResources();
  await p.locator('#add-source').click();
  await until(() =>
    p.evaluate(() => !!window.studioTest.assets.texturePath('textures/ui/botão azul')),
  );
  await p.locator('#close-resources').click();
  await clickControl(p, 'alvo');
  await p.getByRole('button', { name: 'Escolher textura', exact: true }).click();
  const browser = p.getByRole('dialog', { name: 'Seletor visual de texturas', exact: true });
  await browser.waitFor();
  await browser.getByRole('combobox', { name: 'Referência da textura' }).fill('textures/ui/botão azul');
  await browser.getByRole('button', { name: 'Aplicar textura', exact: true }).click();
  assert.ok(
    await until(async () => (await textureOf('alvo')) === 'textures/ui/botão azul', 6000),
    'a textura com acento não foi aplicada: ' +
      (await browser
        .locator('p')
        .allTextContents()
        .catch(() => [])),
  );
  const copied = path.join(root, 'textures', 'ui', 'botão azul.png');
  assert.deepEqual(await fs.readFile(copied), png(BLUE), 'a imagem não foi copiada para o pack');
  assert.equal(
    await fs.readFile(path.join(root, 'textures', 'ui', 'botão azul.json'), 'utf8'),
    '{ "nineslice_size": 2 }',
    'o sidecar não foi copiado junto',
  );
  assert.ok(await showsColor(p, 'alvo', BLUE, 6000), 'a imagem copiada não apareceu');
  assert.equal(
    await p.evaluate(() => window.studioTest.assets.texturePath('textures/ui/botão azul')),
    copied,
    'a referência não passou a apontar para o pack',
  );

  // Importação com acento e espaço no caminho de destino.
  await clickControl(p, 'segundo');
  await choose(chosen);
  await openResources();
  await p.locator('#custom-image-path').fill('textures/ações/ícone verde.png');
  await p.locator('#import-image').click();
  assert.ok(
    await until(async () => (await textureOf('segundo')) === 'textures/ações/ícone verde', 6000),
    'a imagem com acento não foi importada: ' + (await p.locator('#toast').textContent()),
  );
  await p.locator('#close-resources').click();
  assert.deepEqual(await fs.readFile(path.join(root, 'textures', 'ações', 'ícone verde.png')), png(GREEN));
  assert.ok(await showsColor(p, 'segundo', GREEN, 6000), 'a imagem importada não apareceu');

  // O limite continua: fora de textures/ e nome inválido seguem recusados, com frase clara.
  const project = await p.evaluate(() => window.studioTest.assets.project);
  for (const [relative, reason] of [
    ['../fora.png', /Nome de arquivo ou pasta inválido|Use um caminho/],
    ['ui/botão.png', /dentro de textures/],
    ['textures/ui/nome?.png', /caminho relativo dentro do pack/],
    ['textures/ui/con.png', /inválido/],
  ]) {
    const refused = await p.evaluate(
      ([project, relative]) =>
        window.studio.importImage({ project, relative }).then(
          () => 'importou',
          error => error.message,
        ),
      [project, relative],
    );
    assert.match(refused, reason, relative);
  }
  assert.deepEqual(session.errors, [], 'erro de página');
  await sleep(100);
  console.log('ok: acentos valem na cópia de recursos e na importação');
} finally {
  await session.close();
  for (const folder of [root, extra, tools])
    await fs.rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
