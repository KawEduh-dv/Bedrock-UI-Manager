// TEX-14: tudo que mostra uma imagem acompanha o arquivo. Miniatura do Inspector, prévia do
// Explorador, miniaturas e comparação do seletor e cartões de estado mudam sem nenhum clique.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  YELLOW,
  clickControl,
  createPack,
  expandExplorer,
  image,
  imagePixel,
  launch,
  near,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  showsImage,
  sleep,
  tempDir,
  until,
  writeAtomic,
} from './resource-watch-fixture.js';

const CYAN = [0, 255, 255],
  MAGENTA = [255, 0, 255];
const root = await tempDir('superficies');
await createPack(
  root,
  'superficies',
  {
    'main.json': {
      namespace: 'superficies',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('alvo', 'textures/ui/alvo', 10, 10),
          {
            botao: {
              type: 'button',
              size: [60, 50],
              offset: [80, 10],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              default_control: 'normal',
              hover_control: 'hover',
              controls: [
                { normal: { type: 'image', texture: 'textures/ui/estado', size: [40, 40] } },
                { hover: { type: 'image', texture: 'textures/ui/outro', size: [40, 40] } },
              ],
            },
          },
        ],
      },
    },
  },
  {
    'textures/ui/alvo.png': png(RED),
    'textures/ui/estado.png': png(RED),
    'textures/ui/outro.png': png(YELLOW),
  },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png'),
  estado = path.join(root, 'textures', 'ui', 'estado.png');
const session = await launch('superficies'),
  { p } = session;
const inspector = '.texture-inspector .texture-edit-thumbnail img',
  explorer = '#asset-preview>img';
// O pixel de uma miniatura do seletor; a grade carrega o src quando a célula aparece.
const tile = () =>
  p.evaluate(async () => {
    const cell = [...document.querySelectorAll('dialog.texture-browser .texture-grid button')].find(button =>
      button.textContent.includes('textures/ui/alvo'),
    );
    const src = cell?.querySelector('img')?.src;
    if (!src) return null;
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    canvas.getContext('2d').drawImage(picture, 0, 0);
    return [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data];
  });
const candidate = () =>
  p.evaluate(() => {
    const canvas = document.querySelector('dialog.texture-browser .texture-comparison canvas');
    return canvas.width > 1 ? [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data] : null;
  });
const openBrowser = async () => {
  await p.locator('#studio-menu-resources>summary').click();
  await p.locator('[data-command-for=texture-library]').click();
  const dialog = p.getByRole('dialog', { name: 'Seletor visual de texturas', exact: true });
  await dialog.waitFor();
  // Com a base vanilla achada (D26), a grade mostra milhares de imagens em páginas de 72: a busca
  // traz a textura do pack para a primeira página.
  await dialog.getByRole('textbox', { name: 'Buscar texturas', exact: true }).fill('textures/ui/alvo');
  await until(tile, 4000);
  return dialog;
};
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // Miniatura do Inspector, com o controle selecionado desde antes da mudança.
  await clickControl(p, 'alvo');
  assert.ok(await showsImage(p, inspector, RED, 3000), 'miniatura inicial do Inspector');
  await writeAtomic(alvo, png(GREEN));
  assert.ok(await showsColor(p, 'alvo', GREEN, 4000), 'canvas não acompanhou o arquivo');
  assert.ok(
    await showsImage(p, inspector, GREEN, 3000),
    'miniatura do Inspector ficou na imagem antiga: ' + (await imagePixel(p, inspector)),
  );

  // Prévia do Explorador aberta enquanto o arquivo muda.
  await expandExplorer(p);
  await p.locator('#files .addon-file-row.is-file', { hasText: 'alvo.png' }).click();
  assert.ok(await showsImage(p, explorer, GREEN, 3000), 'prévia inicial do Explorador');
  await writeAtomic(alvo, png(BLUE));
  assert.ok(await showsColor(p, 'alvo', BLUE, 4000), 'canvas não acompanhou o arquivo');
  assert.ok(
    await showsImage(p, explorer, BLUE, 3000),
    'prévia do Explorador ficou na imagem antiga: ' + (await imagePixel(p, explorer)),
  );

  // Seletor fechado durante a mudança: reabrir não pode repetir a miniatura guardada.
  let browser = await openBrowser();
  assert.ok(near(await tile(), BLUE), 'miniatura inicial do seletor: ' + (await tile()));
  await p.keyboard.press('Escape');
  await browser.waitFor({ state: 'hidden' });
  await writeAtomic(alvo, png(YELLOW));
  assert.ok(await showsColor(p, 'alvo', YELLOW, 4000), 'canvas não acompanhou o arquivo');
  browser = await openBrowser();
  assert.ok(
    await until(async () => near(await tile(), YELLOW), 3000),
    'miniatura do seletor reaberto ficou na imagem antiga: ' + (await tile()),
  );

  // Seletor aberto durante a mudança: a grade e a comparação acompanham.
  await browser.getByRole('textbox', { name: 'Buscar texturas', exact: true }).fill('textures/ui/alvo');
  await browser
    .locator('.texture-grid')
    .getByRole('button', { name: 'textures/ui/alvo', exact: true })
    .click();
  assert.ok(await until(async () => near(await candidate(), YELLOW), 3000), 'comparação inicial do seletor');
  const manual = browser.getByRole('combobox', { name: 'Referência da textura', exact: true });
  await manual.fill('textures/ui/al');
  await writeAtomic(alvo, png(CYAN));
  assert.ok(
    await until(async () => near(await tile(), CYAN), 4000),
    'miniatura do seletor aberto ficou na imagem antiga: ' + (await tile()),
  );
  assert.ok(
    await until(async () => near(await candidate(), CYAN), 3000),
    'comparação do seletor ficou na imagem antiga: ' + (await candidate()),
  );
  assert.equal(
    await manual.inputValue(),
    'textures/ui/al',
    'a mudança do arquivo apagou o que estava sendo digitado no seletor',
  );
  await browser.getByRole('button', { name: 'Cancelar', exact: true }).click();

  // Cartão de textura por estado, com o botão selecionado.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(item => item.name === 'botao'));
  });
  const card = '.state-texture-row[data-state=default_control] .state-texture-edit img';
  assert.ok(await showsImage(p, card, RED, 3000), 'cartão de estado inicial: ' + (await imagePixel(p, card)));
  await writeAtomic(estado, png(MAGENTA));
  assert.ok(
    await showsImage(p, card, MAGENTA, 4000),
    'cartão de estado ficou na imagem antiga: ' + (await imagePixel(p, card)),
  );

  // REV-texturas-9: a imagem de outro estado não é desenhada, então só o cartão olha para ela.
  const hover = '.state-texture-row[data-state=hover_control] .state-texture-edit img',
    outro = path.join(root, 'textures', 'ui', 'outro.png');
  assert.ok(await showsImage(p, hover, YELLOW, 3000), 'cartão de hover inicial: ' + (await imagePixel(p, hover)));
  await fs.rm(outro);
  assert.ok(
    await until(() => p.evaluate(selector => !document.querySelector(selector).getAttribute('src'), hover), 4000),
    'cartão de estado seguiu mostrando imagem apagada',
  );
  await fs.writeFile(outro, png(BLUE));
  assert.ok(
    await showsImage(p, hover, BLUE, 4000),
    'cartão de estado não mostrou o arquivo que voltou: ' + (await imagePixel(p, hover)),
  );

  // A comparação do seletor aberto também perde a imagem apagada e volta com o arquivo.
  await clickControl(p, 'alvo');
  await p.locator('.texture-image-actions').getByRole('button', { name: 'Escolher textura', exact: true }).click();
  browser = p.getByRole('dialog', { name: 'Seletor visual de texturas', exact: true });
  await browser.waitFor();
  const compared = 'dialog.texture-browser .texture-comparison img';
  assert.ok(await showsImage(p, compared, CYAN, 3000), 'comparação inicial: ' + (await imagePixel(p, compared)));
  await fs.rm(alvo);
  assert.ok(
    await until(() => p.evaluate(selector => !document.querySelector(selector).getAttribute('src'), compared), 4000),
    'a comparação seguiu mostrando imagem apagada',
  );
  await fs.writeFile(alvo, png(GREEN));
  assert.ok(
    await showsImage(p, compared, GREEN, 4000),
    'a comparação não mostrou o arquivo que voltou: ' + (await imagePixel(p, compared)),
  );
  await browser.getByRole('button', { name: 'Cancelar', exact: true }).click();

  await sleep(100);
  assert.deepEqual(session.errors, []);
  console.log('PASS Inspector, Explorador, seletor fechado e aberto e cartões de estado seguem o arquivo');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
