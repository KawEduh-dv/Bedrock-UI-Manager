// Ação de textura que falha no disco fala em linguagem clara, também nos painéis que mostram a
// própria mensagem: Inspector, cartão de estado e Editor de texturas.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  RED,
  chooseFolder,
  clickControl,
  createPack,
  image,
  launch,
  lockFile,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  write,
} from './resource-watch-fixture.js';

const technical = /EBUSY|EEXIST|EPERM|ENOENT|copyfile|mkdir|resource busy/;
const base = await tempDir('acoes'),
  root = path.join(base, 'pack'),
  extra = path.join(base, 'extra'),
  program = await write(base, 'Programa.exe', Buffer.from('MZ fixture'));
await write(extra, 'textures/ui/baixo.png', png(BLUE));
await write(extra, 'textures/ui/estado.png', png(BLUE));
await createPack(
  root,
  'acoes',
  {
    'main.json': {
      namespace: 'acoes',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('alvo', 'textures/ui/alvo', 10, 10),
          image('baixo', 'textures/ui/baixo', 60, 10),
          {
            botao: {
              type: 'button',
              size: [60, 50],
              offset: [120, 10],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              default_control: 'normal',
              controls: [{ normal: { type: 'image', texture: 'textures/ui/estado', size: [40, 40] } }],
            },
          },
        ],
      },
    },
  },
  { 'textures/ui/alvo.png': png(RED) },
);
const session = await launch('acoes'),
  { p, app } = session;
const says = (selector, pattern, ms = 4000) =>
  until(
    () =>
      p.evaluate(
        ([selector, source]) =>
          [...document.querySelectorAll(selector)].some(row => new RegExp(source).test(row.textContent)),
        [selector, pattern.source],
      ),
    ms,
  );
const texts = selector =>
  p.evaluate(selector => [...document.querySelectorAll(selector)].map(row => row.textContent), selector);
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');
  await chooseFolder(app, extra);
  await p.evaluate(async () => {
    const t = window.studioTest;
    await t.assets.add(await window.studio.addSource({ mount: '' }));
    t.render();
  });
  assert.ok(await showsColor(p, 'baixo', BLUE, 5000), 'a fonte extra não apareceu');
  await chooseFolder(app, program);

  // Inspector: a cópia da fonte protegida não sai porque o arquivo está preso.
  await clickControl(p, 'baixo');
  let hold = lockFile(path.join(extra, 'textures', 'ui', 'baixo.png'), { holdMs: 2500 });
  await hold.locked;
  await p
    .locator('.texture-image-actions')
    .getByRole('button', { name: 'Abrir no editor externo', exact: true })
    .click();
  const status = '.texture-inspector [role=status]';
  assert.ok(await says(status, /em uso por outro programa/), 'sem frase clara: ' + (await texts(status)));
  assert.doesNotMatch((await texts(status)).join(' '), technical);
  await hold.released;

  // Cartão de estado: a mesma ação, com a mensagem no próprio cartão.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(item => item.name === 'botao'));
  });
  await sleep(300);
  hold = lockFile(path.join(extra, 'textures', 'ui', 'estado.png'), { holdMs: 2500 });
  await hold.locked;
  await p
    .locator('.state-texture-row[data-state=default_control]')
    .getByRole('button', { name: /^Abrir no editor externo/ })
    .click();
  const card = '.state-texture-row[data-state=default_control] p';
  assert.ok(await says(card, /em uso por outro programa/), 'cartão sem frase clara: ' + (await texts(card)));
  assert.doesNotMatch((await texts(card)).join(' '), technical);
  await hold.released;

  // Editor de texturas: a pasta de destino esbarra em um arquivo.
  await p.evaluate(() => window.studioTest.textureEditor.open({ reference: 'textures/ui/alvo' }));
  const dialog = p.getByRole('dialog', { name: 'Editor de texturas', exact: true });
  await dialog.waitFor();
  await dialog
    .getByRole('textbox', { name: 'Nome e caminho da imagem no pack', exact: true })
    .fill('textures/ui/alvo.png/copia.png');
  await dialog.getByRole('button', { name: 'Salvar cópia no pack', exact: true }).click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.saving);
  const message = () => p.evaluate(() => window.studioTest.textureEditor.status.textContent);
  assert.ok(
    await until(async () => /Já existe um arquivo/.test(await message()), 3000),
    'editor sem frase clara: ' + (await message()),
  );
  assert.doesNotMatch(await message(), technical);
  assert.deepEqual(session.errors, []);
  console.log('PASS Inspector, cartão de estado e Editor de texturas falam em linguagem clara quando o disco falha');
} finally {
  await session.close();
  await fs.rm(base, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
