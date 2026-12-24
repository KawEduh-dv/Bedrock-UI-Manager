// TEX-20: quem abre um pack com pasta em junção fica sabendo, e com um clique vê os arquivos dela.
// A junção é de verdade, e a imagem alterada do outro lado aparece sem nenhum clique.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  createPack,
  image,
  isErrorTile,
  launch,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  tempDir,
  until,
  write,
  writeAtomic,
} from './resource-watch-fixture.js';

const root = await fs.realpath(await tempDir('link')),
  outside = await fs.realpath(await tempDir('link-fora')),
  gone = await fs.realpath(await tempDir('link-sumiu'));
await createPack(
  root,
  'link',
  {
    'main.json': {
      namespace: 'link',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('junc', 'textures/ligada/junc', 10, 10),
          image('boa', 'textures/ui/boa', 60, 10),
          image('falta', 'textures/ui/falta', 110, 10),
        ],
      },
    },
  },
  { 'textures/ui/boa.png': png(GREEN) },
);
const target = await write(outside, 'junc.png', png(BLUE));
await fs.symlink(outside, path.join(root, 'textures', 'ligada'), 'junction');
await fs.symlink(root, path.join(root, 'textures', 'volta'), 'junction');
await fs.symlink(path.join(root, 'textures', 'ui'), path.join(root, 'textures', 'atalho'), 'junction');
await fs.symlink(gone, path.join(root, 'textures', 'quebrado'), 'junction');
await fs.rm(gone, { recursive: true });

const session = await launch('link'),
  { p } = session;
const issues = () =>
  p.evaluate(() => [...document.querySelectorAll('#issues button')].map(row => row.textContent));
const dialogText = () => p.locator('#source-list').innerText();

try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'boa', GREEN, 6000), 'a imagem do pack não apareceu');

  // O aviso aparece sem precisar procurar, e diz qual pasta ficou de fora.
  const notice = p.locator('#explorer-links');
  await notice.waitFor({ timeout: 4000 });
  assert.match(await notice.textContent(), /^Links não lidos: .*textures\/ligada/);
  assert.match(await notice.textContent(), /Veja em Recursos/);
  const row = await until(async () => (await issues()).find(text => /fica em textures\/ligada/.test(text)));
  assert.ok(row, 'textura atrás do link sem explicação: ' + (await issues()).join(' | '));
  assert.match(row, /link para outra pasta/);
  assert.match(row, /Veja o que fazer em Recursos/);
  assert.equal(
    (await issues()).some(text => /textures\/ui\/falta.*link/.test(text)),
    false,
    'textura ausente sem link não pode culpar um link',
  );
  assert.ok(isErrorTile((await pixel(p, 'junc')).rgba), 'o app não pode fingir que leu a pasta');

  // A janela Recursos explica cada link e só oferece adicionar o que dá para adicionar.
  await notice.click();
  await p.locator('#resource-dialog[open]').waitFor();
  const text = await dialogText();
  assert.match(text, /Links não lidos · 4/);
  assert.match(text, /textures\/ligada é um link para .*não lê links/);
  assert.match(text, /textures\/volta é um link para .*contém o próprio pack/);
  assert.match(text, /textures\/atalho é um link para .*dentro do próprio pack/);
  assert.match(text, /textures\/quebrado é um link quebrado/);
  assert.equal(await p.getByRole('button', { name: 'Adicionar esta pasta' }).count(), 1);

  // Um clique: a pasta entra como fonte somente leitura, com o prefixo certo.
  await p.getByRole('button', { name: 'Adicionar esta pasta' }).click();
  assert.ok(await showsColor(p, 'junc', BLUE, 6000), 'a imagem da pasta adicionada não apareceu');
  const source = await p.evaluate(root => {
    const row = window.studioTest.assets.sources.get(root);
    return row && { role: row.role, mount: row.mount, files: row.files.length };
  }, outside);
  assert.deepEqual(source, { role: 'extra', mount: 'textures/ligada', files: 1 });
  assert.ok(
    await until(async () => !(await issues()).some(text => /fica em textures\/ligada/.test(text))),
    'o aviso da textura não saiu',
  );
  assert.doesNotMatch(await dialogText(), /textures\/ligada é um link/);
  assert.match(await dialogText(), /Links não lidos · 3/);
  await p.locator('#close-resources').click();
  assert.doesNotMatch(await notice.textContent(), /textures\/ligada/);

  // Do outro lado do link, a vigilância da fonte acompanha o arquivo.
  await writeAtomic(target, png(RED));
  assert.ok(await showsColor(p, 'junc', RED, 6000), 'a mudança na pasta do link não apareceu');

  // Em inglês os avisos também saem traduzidos.
  await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
  assert.ok(await until(async () => /^Unread links: /.test(await notice.textContent())), 'aviso sem tradução');
  assert.deepEqual(session.errors, [], 'erro de página');
  console.log('ok: junção não é lida em silêncio, e a pasta dela entra com um clique');
} finally {
  await session.close();
  for (const name of ['ligada', 'volta', 'atalho', 'quebrado'])
    await fs.rm(path.join(root, 'textures', name), { force: true, recursive: false }).catch(() => {});
  for (const folder of [root, outside])
    await fs.rm(folder, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
