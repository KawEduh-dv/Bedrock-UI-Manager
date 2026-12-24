// O rascunho e o arquivo em momentos difíceis: leitura em voo, cópia salva e arquivo que passa a
// responder pela referência com a janela aberta.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  YELLOW,
  chooseFolder,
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
  write,
} from './resource-watch-fixture.js';

const PAINTED = 0xff112233;
const root = await tempDir('rascunho-corrida'),
  extra = await tempDir('rascunho-corrida-extra');
await createPack(
  root,
  'corrida',
  {
    'main.json': {
      namespace: 'corrida',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [image('alvo', 'textures/ui/alvo', 10, 10), image('outra', 'textures/ui/outra', 60, 10)],
      },
    },
  },
  { 'textures/ui/alvo.png': png(RED), 'textures/ui/outra.png': png(RED) },
);
await write(extra, 'textures/ui/baixo.png', png(BLUE));
await write(extra, 'textures/ui/protegida.png', png(BLUE));
const alvo = path.join(root, 'textures', 'ui', 'alvo.png');

const session = await launch('rascunho-corrida'),
  { p, app } = session;
const editor = (reference, options = {}) =>
  p.evaluate(
    ([reference, options]) => window.studioTest.textureEditor.open({ reference, ...options }),
    [reference, options],
  );
const paint = (x, y, color) =>
  p.evaluate(
    ([x, y, color]) => {
      const editor = window.studioTest.textureEditor;
      editor.model.begin();
      editor.model.paint(x, y, color);
      editor.model.commit();
      editor.refresh();
    },
    [x, y, color],
  );
const pixelAt = (x, y) =>
  p.evaluate(
    ([x, y]) => {
      const { model } = window.studioTest.textureEditor;
      return model.layer.pixels[y * model.width + x];
    },
    [x, y],
  );
const closeAll = () =>
  p.evaluate(() => {
    const editor = window.studioTest.textureEditor;
    editor.close();
    editor.drafts.clear();
  });
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');

  // REV-texturas-1: a recarga já decidiu e o arquivo está sendo lido quando a pessoa pinta.
  await editor('textures/ui/alvo');
  await p.evaluate(() => {
    const editor = window.studioTest.textureEditor,
      read = editor.readDraft.bind(editor);
    editor.readDraft = async (...args) => {
      window.draftReads = (window.draftReads || 0) + 1;
      await new Promise(resolve => setTimeout(resolve, 900));
      return read(...args);
    };
  });
  await fs.writeFile(alvo, png(GREEN));
  assert.ok(
    await until(() => p.evaluate(() => window.draftReads === 1), 4000),
    'o rascunho limpo não começou a recarregar',
  );
  await paint(3, 3, PAINTED);
  await p.waitForFunction(() => !!window.studioTest.textureEditor.entry.conflict, null, { timeout: 4000 }).catch(() => {
    throw Error('o que foi pintado durante a leitura não virou conflito');
  });
  assert.equal(await pixelAt(3, 3), PAINTED, 'a recarga apagou o que foi pintado durante a leitura');
  assert.equal((await draftPixel(p)).dirty, true);
  const alert = p.getByRole('dialog', { name: 'Editor de texturas', exact: true }).getByRole('alert');
  await alert.waitFor({ timeout: 2000 });
  await p.evaluate(() => {
    delete window.studioTest.textureEditor.readDraft;
  });

  // Quem pede o disco pelo aviso recebe o disco, mesmo com o rascunho sujo.
  await p.getByRole('button', { name: 'Recarregar do disco', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  assert.ok(near((await draftPixel(p)).rgba, GREEN));
  assert.equal((await draftPixel(p)).dirty, false);
  await closeAll();

  // REV-texturas-2: a cópia salva não é o arquivo de origem. O rascunho segue sendo dele, porque as
  // camadas só existem ali, e reabrir avisa que os pixels são outros. Quem decide é a pessoa.
  await fs.writeFile(alvo, png(RED));
  assert.ok(await showsColor(p, 'alvo', RED, 4000), 'canvas não acompanhou o arquivo');
  const saveAs = name =>
    p.evaluate(async name => {
      const editor = window.studioTest.textureEditor;
      editor.savePath.value = name;
      await editor.save(false);
    }, name);
  const reopen = async reference => {
    await p.evaluate(() => window.studioTest.textureEditor.close());
    await editor(reference);
  };
  await editor('textures/ui/alvo');
  await paint(0, 0, 0xff00ffff);
  await saveAs('textures/ui/copia.png');
  assert.equal((await draftPixel(p)).dirty, false);
  assert.equal(await alert.count(), 0, 'o aviso apareceu antes de a pessoa sair do rascunho');
  await reopen('textures/ui/alvo');
  await alert.waitFor({ timeout: 2000 }).catch(() => {
    throw Error('reabrir a origem mostrou os pixels da cópia sem avisar');
  });
  assert.match(await alert.textContent(), /salvo como cópia em textures\/ui\/copia/);
  let draft = await draftPixel(p);
  assert.ok(near(draft.rgba, YELLOW), 'o rascunho perdeu o que foi pintado: ' + draft.rgba);

  // Recarregar traz o arquivo, que não mudou, e o aviso sai.
  await p.getByRole('button', { name: 'Recarregar do disco', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  draft = await draftPixel(p);
  assert.ok(near(draft.rgba, RED), 'recarregar não trouxe o arquivo de origem: ' + draft.rgba);
  assert.equal(draft.dirty, false);

  // Manter fica com os pixels do rascunho, e o aviso não volta para a mesma cópia.
  await paint(0, 0, 0xff00ffff);
  await saveAs('textures/ui/copia_dois.png');
  await reopen('textures/ui/alvo');
  await alert.waitFor({ timeout: 2000 });
  await p.getByRole('button', { name: 'Manter rascunho', exact: true }).click();
  await alert.waitFor({ state: 'hidden' });
  await reopen('textures/ui/alvo');
  assert.equal(await alert.count(), 0, 'o aviso voltou sem nada novo');
  assert.ok(near((await draftPixel(p)).rgba, YELLOW), 'manter não manteve os pixels');
  await closeAll();

  // Arquivo de origem que muda depois da cópia: rascunho com camadas não some em silêncio.
  await editor('textures/ui/alvo');
  await paint(0, 0, 0xff00ffff);
  await saveAs('textures/ui/copia_tres.png');
  await fs.writeFile(alvo, png(GREEN));
  await alert.waitFor({ timeout: 4000 }).catch(() => {
    throw Error('o arquivo mudou e o rascunho salvo como cópia foi trocado sem aviso');
  });
  assert.ok(near((await draftPixel(p)).rgba, YELLOW), 'o rascunho foi trocado em silêncio');
  await closeAll();

  // A cópia é um arquivo como outro qualquer: abre com o que foi salvo e acompanha o disco.
  await editor('textures/ui/copia');
  draft = await draftPixel(p);
  assert.ok(near(draft.rgba, YELLOW), 'a cópia reabriu sem o que foi salvo: ' + draft.rgba);
  assert.equal(draft.dirty, false);
  await fs.writeFile(path.join(root, 'textures', 'ui', 'copia.png'), png(BLUE));
  assert.ok(
    await until(async () => near((await draftPixel(p)).rgba, BLUE), 4000),
    'o rascunho da cópia não acompanhou o arquivo',
  );
  await closeAll();

  // REV-texturas-3: com dois rascunhos abertos, um arquivo novo passa a responder pela referência
  // de um deles. A lista da janela precisa continuar levando a ele.
  await chooseFolder(app, extra);
  await p.evaluate(async () => {
    await window.studioTest.assets.add(await window.studio.addSource({ mount: '' }));
  });
  assert.ok(
    await until(() => p.evaluate(() => !!window.studioTest.assets.texturePath('textures/ui/baixo')), 4000),
    'a pasta extra não entrou',
  );
  await editor('textures/ui/baixo');
  await editor('textures/ui/outra');
  await write(root, 'textures/ui/baixo.png', png(YELLOW));
  const moved = path.join(await fs.realpath(root), 'textures', 'ui', 'baixo.png');
  assert.ok(
    await until(
      () => p.evaluate(file => window.studioTest.textureEditor.drafts.has(file), moved),
      4000,
    ),
    'o rascunho não passou para o arquivo novo',
  );
  const list = p.getByRole('combobox', { name: 'Rascunho de textura', exact: true });
  await list.selectOption(moved);
  await sleep(200);
  assert.equal(await p.evaluate(() => window.studioTest.textureEditor.entry?.file), moved);
  assert.ok(
    await until(async () => near((await draftPixel(p)).rgba, YELLOW), 3000),
    'o rascunho trocado não mostra o arquivo que responde pela referência',
  );
  await closeAll();

  // Cópia salva no caminho que a referência passa a abrir não é cópia: é o arquivo do rascunho.
  await editor('textures/ui/protegida');
  await paint(0, 0, 0xff00ffff);
  await saveAs('textures/ui/protegida.png');
  await reopen('textures/ui/protegida');
  assert.equal(await alert.count(), 0, 'avisou que o rascunho difere do arquivo que ele mesmo gravou');
  draft = await draftPixel(p);
  assert.ok(near(draft.rgba, YELLOW), 'o rascunho perdeu o que foi salvo: ' + draft.rgba);
  assert.equal(draft.dirty, false);
  assert.equal(
    await p.evaluate(() => window.studioTest.textureEditor.entry.file),
    path.join(await fs.realpath(root), 'textures', 'ui', 'protegida.png'),
  );
  await closeAll();

  assert.deepEqual(session.errors, []);
  console.log('PASS rascunho guarda o que foi pintado na leitura, a cópia salva e a lista de rascunhos');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  await fs.rm(extra, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
