// O Inspector é refeito o tempo todo. Cada painel acompanha a imagem dele enquanto está na tela, e
// nenhum painel antigo pode ficar na memória esperando a próxima mudança de imagem.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  createPack,
  image,
  imagePixel,
  launch,
  near,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
} from './resource-watch-fixture.js';

const root = await tempDir('seguidores');
await createPack(
  root,
  'seguidores',
  {
    'main.json': {
      namespace: 'seguidores',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('alvo', 'textures/ui/alvo', 10, 10),
          image('outra', 'textures/ui/outra', 60, 10),
          {
            botao: {
              type: 'button',
              size: [60, 50],
              offset: [120, 10],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              default_control: 'normal',
              hover_control: 'hover',
              controls: [
                { normal: { type: 'image', texture: 'textures/ui/outra', size: [40, 40] } },
                { hover: { type: 'image', texture: 'textures/ui/foradodesenho', size: [40, 40] } },
              ],
            },
          },
        ],
      },
    },
  },
  {
    'textures/ui/alvo.png': png(RED),
    'textures/ui/outra.png': png(BLUE),
    'textures/ui/foradodesenho.png': png(RED),
  },
);
const session = await launch('seguidores'),
  { p } = session;
const listeners = () => p.evaluate(() => window.studioTest.assets.imageListeners.size);
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');
  const select = name =>
    p.evaluate(name => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === name));
    }, name);
  await select('alvo');
  await sleep(200);
  const steady = await listeners();
  await p.evaluate(async () => {
    const t = window.studioTest,
      images = t.getScene().items.filter(n => n.value.type === 'image');
    for (let i = 0; i < 40; i++) {
      t.selectItem(images[i % 2]);
      await new Promise(resolve => setTimeout(resolve, 5));
    }
  });
  await sleep(200);
  assert.equal(await listeners(), steady, 'painéis antigos seguem ouvindo as imagens');

  // Quem ficou na tela continua acompanhando o arquivo.
  await select('alvo');
  await sleep(200);
  await fs.writeFile(path.join(root, 'textures', 'ui', 'alvo.png'), png(GREEN));
  assert.ok(await showsColor(p, 'alvo', GREEN, 4000), 'canvas não acompanhou o arquivo');
  assert.ok(
    await until(async () => near(await imagePixel(p, '.texture-inspector img'), GREEN), 3000),
    'a miniatura do Inspector parou de acompanhar o arquivo',
  );
  assert.equal(await listeners(), steady);

  // REV-texturas-13: arquivo que sai ou entra não refaz o painel, e a origem na tela segue o disco.
  const origin = () => p.evaluate(() => document.querySelector('.texture-inspector .hint').textContent);
  await fs.rm(path.join(root, 'textures', 'ui', 'alvo.png'));
  assert.ok(
    await until(async () => /referência não resolvida/.test(await origin()), 3000),
    'o Inspector seguiu citando um arquivo que saiu: ' + (await origin()),
  );
  await fs.writeFile(path.join(root, 'textures', 'ui', 'alvo.png'), png(RED));
  assert.ok(
    await until(async () => /^Origem: project/.test(await origin()), 3000),
    'o Inspector não reconheceu o arquivo que voltou: ' + (await origin()),
  );

  // REV-texturas-17: com o cache acima do orçamento, uma imagem fora do desenho sai logo depois de
  // lida. Ela segue sendo a mesma: relê-la a cada aviso de outra imagem só a tira de novo.
  const hidden = path.join(root, 'textures', 'ui', 'foradodesenho.png'),
    reads = () => p.evaluate(() => window.imageReads);
  await p.evaluate(() => {
    const assets = window.studioTest.assets,
      read = assets.readImage.bind(assets),
      trim = assets.trimImages.bind(assets);
    window.imageReads = 0;
    assets.readImage = reference => {
      window.imageReads++;
      return read(reference);
    };
    assets.trimImages = () => {
      trim();
      assets.images.delete('textures/ui/foradodesenho');
      assets.imageStatus.delete('textures/ui/foradodesenho');
    };
  });
  for (const [panel, target] of [
    ['cartão de estado', 'botao'],
    ['Inspector', 'hover'],
  ]) {
    await p.evaluate(target => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(item => item.name === target || item.runtimeName === target));
    }, target);
    await sleep(300);
    await p.evaluate(() => {
      window.imageReads = 0;
      window.studioTest.assets.notifyImages();
    });
    await sleep(600);
    assert.ok((await reads()) === 0, panel + ' releu a imagem sem o arquivo mudar: ' + (await reads()) + ' leituras');
    await fs.writeFile(hidden, png(panel === 'Inspector' ? GREEN : BLUE));
    await sleep(1200);
    assert.ok((await reads()) <= 3, panel + ' leu demais depois da mudança: ' + (await reads()) + ' leituras');
    assert.ok((await reads()) >= 1, panel + ' não leu o arquivo que mudou');
  }

  assert.deepEqual(session.errors, []);
  console.log('PASS o Inspector refeito não deixa painéis ouvindo as imagens, e o painel na tela acompanha');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
