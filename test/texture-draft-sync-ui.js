// TEX-09: o rascunho sabe de qual arquivo veio. Limpo, acompanha o disco, com a janela aberta ou ao
// reabrir. Sujo, nunca é trocado em silêncio: avisa e deixa a pessoa recarregar ou manter. A cópia
// nova nasce do que está no disco.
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
  draftPixel,
  image,
  launch,
  near,
  openFromExplorer,
  openPack,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  writeAtomic,
} from './resource-watch-fixture.js';

const CYAN = [0, 255, 255],
  PAINT = [10, 20, 30];
const root = await tempDir('rascunho');
await createPack(
  root,
  'rascunho',
  {
    'main.json': {
      namespace: 'rascunho',
      main: { type: 'panel', size: [320, 200], controls: [image('alvo', 'textures/ui/alvo', 10, 10)] },
    },
  },
  { 'textures/ui/alvo.png': png(RED) },
);
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');
const session = await launch('rascunho'),
  { p } = session;
const dialog = p.getByRole('dialog', { name: 'Editor de texturas', exact: true });
const openEditor = async () => {
  await clickControl(p, 'alvo');
  await p.locator('.texture-edit-thumbnail').first().click();
  await dialog.waitFor();
  await sleep(150);
};
const closeEditor = async () => {
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
};
// Pinta o primeiro pixel pelo modelo: o que importa aqui é o rascunho ficar sujo.
const paint = () =>
  p.evaluate(color => {
    const editor = window.studioTest.textureEditor,
      word = color[0] | (color[1] << 8) | (color[2] << 16) | (255 << 24);
    editor.model.begin();
    editor.model.paint(0, 0, word >>> 0);
    editor.model.commit();
    editor.refresh();
  }, PAINT);
const alert = dialog.getByRole('alert');
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // Rascunho limpo, janela fechada: reabrir mostra o que está no disco.
  await openEditor();
  assert.ok(near((await draftPixel(p)).rgba, RED));
  await closeEditor();
  await writeAtomic(alvo, png(CYAN));
  assert.ok(await showsColor(p, 'alvo', CYAN, 4000), 'canvas não acompanhou o arquivo');
  await openEditor();
  let draft = await draftPixel(p);
  assert.ok(near(draft.rgba, CYAN), 'rascunho limpo reabriu com bitmap velho: ' + draft.rgba);
  assert.equal(draft.dirty, false);

  // Rascunho limpo, janela aberta: acompanha sem nenhum clique.
  await writeAtomic(alvo, png(YELLOW));
  assert.ok(
    await until(async () => near((await draftPixel(p)).rgba, YELLOW), 4000),
    'rascunho limpo aberto não acompanhou o arquivo: ' + (await draftPixel(p)).rgba,
  );
  assert.equal(await alert.count(), 0, 'rascunho limpo não tem conflito para avisar');

  // Rascunho sujo, janela aberta: o aviso aparece e o rascunho fica.
  await paint();
  await writeAtomic(alvo, png(BLUE));
  assert.ok(await showsColor(p, 'alvo', BLUE, 4000), 'canvas não acompanhou o arquivo');
  await alert.waitFor({ timeout: 4000 }).catch(() => {
    throw Error('rascunho sujo sem aviso de conflito depois da mudança no disco');
  });
  draft = await draftPixel(p);
  assert.ok(near(draft.rgba, PAINT), 'rascunho sujo foi trocado em silêncio: ' + draft.rgba);
  assert.equal(draft.dirty, true);

  // Manter: o rascunho fica, o aviso sai e não volta para a mesma gravação.
  await dialog.getByRole('button', { name: 'Manter rascunho', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  assert.ok(near((await draftPixel(p)).rgba, PAINT));
  await closeEditor();
  await openEditor();
  assert.equal(await alert.count(), 0, 'o aviso voltou sem nova gravação');
  assert.ok(near((await draftPixel(p)).rgba, PAINT), 'manter rascunho não manteve os pixels');
  await closeEditor();

  // Rascunho sujo, janela fechada: o aviso espera a reabertura.
  await writeAtomic(alvo, png(GREEN));
  assert.ok(await showsColor(p, 'alvo', GREEN, 4000), 'canvas não acompanhou o arquivo');
  await openEditor();
  await alert.waitFor({ timeout: 3000 }).catch(() => {
    throw Error('rascunho sujo reaberto sem aviso de conflito');
  });
  assert.ok(near((await draftPixel(p)).rgba, PAINT), 'rascunho sujo foi trocado ao reabrir');

  // Recarregar: vale o disco e o rascunho fica limpo.
  await dialog.getByRole('button', { name: 'Recarregar do disco', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  draft = await draftPixel(p);
  assert.ok(near(draft.rgba, GREEN), 'recarregar não trouxe o disco: ' + draft.rgba);
  assert.equal(draft.dirty, false);
  await closeEditor();

  // Traço em andamento: a gravação espera ele acabar, e aí o rascunho sujo avisa.
  await openEditor();
  const box = await dialog.locator('.texture-editor-viewport').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2, { steps: 3 });
  await writeAtomic(alvo, png(YELLOW));
  assert.ok(await showsColor(p, 'alvo', YELLOW, 4000), 'canvas não acompanhou o arquivo');
  await sleep(300);
  assert.equal(await alert.count(), 0, 'o aviso apareceu no meio do traço');
  assert.ok(
    near((await draftPixel(p)).rgba, GREEN),
    'o rascunho foi trocado no meio do traço: ' + (await draftPixel(p)).rgba,
  );
  await p.mouse.up();
  await alert.waitFor({ timeout: 3000 }).catch(() => {
    throw Error('o traço terminou e o conflito com o disco não apareceu');
  });
  await dialog.getByRole('button', { name: 'Recarregar do disco', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  assert.ok(near((await draftPixel(p)).rgba, YELLOW));
  await closeEditor();

  // Cópia nova com o arquivo mudado logo antes: nasce do disco, não do que estava na memória.
  await openEditor();
  await dialog
    .getByRole('textbox', { name: 'Nome e caminho da imagem no pack', exact: true })
    .fill('textures/ui/copia.png');
  await writeAtomic(alvo, png(CYAN));
  await dialog.getByRole('button', { name: 'Salvar cópia no pack', exact: true }).click();
  const copy = path.join(root, 'textures', 'ui', 'copia.png');
  assert.ok(
    await until(
      () =>
        fs.access(copy).then(
          () => true,
          () => false,
        ),
      4000,
    ),
    'cópia não foi criada',
  );
  await p.waitForFunction(() => !window.studioTest.textureEditor.saving);
  const shown = await p.evaluate(async () => {
    const data = await window.studio.image(window.studioTest.assets.texturePath('textures/ui/copia')),
      picture = new Image();
    picture.src = data;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    canvas.getContext('2d').drawImage(picture, 0, 0);
    return [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data];
  });
  assert.ok(near(shown, CYAN), 'a cópia nasceu do bitmap velho: ' + shown);
  await closeEditor();

  // Arquivo que passou do limite do editor interno: reabrir avisa em vez de mostrar pixels velhos.
  await writeAtomic(alvo, png(RED, 1100, 1000));
  assert.ok(await showsColor(p, 'alvo', RED, 6000), 'canvas não acompanhou o arquivo');
  await clickControl(p, 'alvo');
  await p.locator('.texture-edit-thumbnail').first().click();
  assert.ok(
    await until(
      () =>
        p.evaluate(() =>
          document.querySelector('.texture-inspector [role=status]')?.textContent.includes('1100 × 1000'),
        ),
      3000,
    ),
    'o rascunho limpo não avisou que o arquivo passou do limite',
  );
  assert.equal(await p.locator('dialog.texture-editor[open]').count(), 0, 'abriu com pixels velhos');

  assert.deepEqual(session.errors, []);
  console.log(
    'PASS rascunho limpo acompanha o disco, sujo avisa com recarregar ou manter, cópia nasce do disco',
  );
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
