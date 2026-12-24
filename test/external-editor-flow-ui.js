// TEX-08: o fluxo inteiro do editor externo com um .exe de verdade, em pasta com acento.
// Arquivo do projeto abre no próprio lugar, em gravação direta e atômica, sem copiar nada, sem tocar
// no JSON e sem clique para atualizar. Fonte protegida gera uma cópia só. Depois de fechar e reabrir,
// a edição e o programa escolhido continuam lá.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fakeEditor } from './fake-image-editor-fixture.js';
import {
  BLUE,
  GREEN,
  RED,
  YELLOW,
  clickControl,
  createPack,
  draftPixel,
  expandExplorer,
  image,
  imagePixel,
  launch,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  showsImage,
  sleep,
  tempDir,
  until,
  write,
} from './resource-watch-fixture.js';

const CYAN = [0, 255, 255],
  MAGENTA = [255, 0, 255],
  ORANGE = [255, 128, 0];
const base = await tempDir('externo'),
  root = path.join(base, 'Pacote de Ação'),
  extra = path.join(base, 'Fonte Extra'),
  tools = path.join(base, 'Programas Ação'),
  profile = path.join(base, 'perfil');
await fs.mkdir(profile);
const editor = await fakeEditor(tools);
const color = async (name, rgb) => {
  const file = path.join(tools, name + '.png');
  await fs.writeFile(file, png(rgb));
  return file;
};
const verde = await color('verde', GREEN),
  azul = await color('azul', BLUE),
  ciano = await color('ciano', CYAN),
  amarelo = await color('amarelo', YELLOW),
  laranja = await color('laranja', ORANGE);
const documentData = {
  namespace: 'externo',
  main: {
    type: 'panel',
    size: [320, 200],
    controls: [
      image('alvo', 'textures/ui/botão azul', 10, 10),
      image('prot', 'textures/ui/protegida', 60, 10),
      image('derivar', 'textures/ui/derivar', 110, 10),
    ],
  },
};
await createPack(
  root,
  'externo',
  { 'main.json': documentData },
  { 'textures/ui/botão azul.png': png(RED), 'textures/ui/derivar.png': png(RED) },
);
await write(extra, 'textures/ui/protegida.png', png(MAGENTA));
await write(extra, 'textures/ui/protegida.json', JSON.stringify({ nineslice_size: 2, base_size: [16, 16] }));
const mainFile = path.join(root, 'ui', 'main.json'),
  sourceText = await fs.readFile(mainFile, 'utf8'),
  textures = path.join(root, 'textures', 'ui'),
  target = path.join(textures, 'botão azul.png'),
  protectedFile = path.join(extra, 'textures', 'ui', 'protegida.png'),
  protectedBytes = await fs.readFile(protectedFile);
const listing = async () => (await fs.readdir(textures)).filter(name => /\.(png|json)$/i.test(name)).sort();
const countChoices = app =>
  app.evaluate(({ dialog }, exe) => {
    globalThis.editorChoices = 0;
    dialog.showOpenDialog = async () => {
      globalThis.editorChoices++;
      return { canceled: false, filePaths: [exe] };
    };
  }, editor.exe);
const choices = app => app.evaluate(() => globalThis.editorChoices);
const physical = file => fs.realpath(file);
// Espera a N-ésima abertura e a gravação que vem depois dela.
const finished = async (launches, label) => {
  assert.ok(
    await until(async () => (await editor.launches()).length >= launches, 10000),
    label +
      ': o programa externo não abriu. Janelas abertas: ' +
      (await session.p.evaluate(() =>
        [...document.querySelectorAll('dialog[open]')].map(d => d.getAttribute('aria-label')),
      )),
  );
  assert.ok(
    await until(async () => (await editor.saves()).length >= launches, 10000),
    label + ': o programa externo não salvou: ' + JSON.stringify(await editor.events()),
  );
  return (await editor.launches()).at(-1);
};
const documentState = p =>
  p.evaluate(() => {
    const document_ = window.studioTest.getDocument();
    return { dirty: document_.dirty, text: document_.text };
  });
const pack = async label => {
  assert.equal(await fs.readFile(mainFile, 'utf8'), sourceText, label + ': o JSON no disco mudou');
  const now = await documentState(session.p);
  assert.equal(now.dirty, false, label + ': o documento ficou sujo');
};
const inspectorButton = (p, name = 'Abrir no editor externo') =>
  p.locator('.texture-image-actions').getByRole('button', { name, exact: true });

let session = await launch('externo', { profile }),
  { p, app } = session;
const dialog = p.getByRole('dialog', { name: 'Editor de texturas', exact: true });
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', RED, 8000), 'textura inicial não apareceu');
  await countChoices(app);

  // Passos 1 a 8 pelo editor interno, com gravação atômica.
  await clickControl(p, 'alvo');
  await p.locator('.texture-edit-thumbnail').first().click();
  await dialog.waitFor();
  await editor.configure({ mode: 'atomic', image: verde, delay: 400 });
  await dialog.getByRole('button', { name: /^Abrir.*editor externo$/ }).click();
  let opened = await finished(1, 'primeira abertura');
  assert.deepEqual(
    opened,
    ['abriu', '1', await physical(target)],
    'o programa externo recebeu outro arquivo ou mais de um argumento',
  );
  assert.ok(await showsColor(p, 'alvo', GREEN, 5000), 'a prévia não mostrou a gravação sem clique');
  assert.ok(
    await until(async () => near((await draftPixel(p)).rgba, GREEN), 3000),
    'o rascunho limpo não acompanhou a gravação: ' + (await draftPixel(p)).rgba,
  );
  assert.deepEqual(await listing(), ['botão azul.png', 'derivar.png'], 'surgiram arquivos a mais');
  await pack('primeira abertura');
  assert.equal((await pixel(p, 'alvo')).texture, 'textures/ui/botão azul');
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });

  // De novo pelo Inspector, com gravação direta, sem o editor interno e sem escolher o .exe.
  await clickControl(p, 'alvo');
  await editor.configure({ mode: 'direct', image: azul, delay: 300 });
  await inspectorButton(p).click();
  opened = await finished(2, 'segunda abertura');
  assert.equal(opened[2], await physical(target), 'a segunda abertura pegou outro arquivo');
  assert.equal(await choices(app), 1, 'o seletor de .exe abriu de novo');
  assert.ok(await showsColor(p, 'alvo', BLUE, 5000), 'a gravação direta não apareceu');
  assert.ok(
    await showsImage(p, '.texture-inspector .texture-edit-thumbnail img', BLUE, 3000),
    'a miniatura do Inspector ficou velha: ' +
      (await imagePixel(p, '.texture-inspector .texture-edit-thumbnail img')),
  );
  assert.deepEqual(await listing(), ['botão azul.png', 'derivar.png'], 'surgiram arquivos a mais');
  await pack('segunda abertura');

  // Pelo Explorador, com File.Replace, que deixa o .bak do próprio programa.
  await expandExplorer(p);
  await p.locator('#files .addon-file-row.is-file', { hasText: 'botão azul.png' }).click();
  await p.locator('#asset-preview>img').waitFor();
  await editor.configure({ mode: 'replace', image: ciano, delay: 300 });
  await p
    .locator('.asset-image-actions')
    .getByRole('button', { name: 'Abrir no editor externo', exact: true })
    .click();
  opened = await finished(3, 'abertura pelo Explorador');
  assert.equal(opened[2], await physical(target), 'o Explorador abriu outro arquivo');
  assert.ok(await showsColor(p, 'alvo', CYAN, 5000), 'a gravação com File.Replace não apareceu');
  assert.ok(await showsImage(p, '#asset-preview>img', CYAN, 3000), 'a prévia do Explorador ficou velha');
  assert.deepEqual(await listing(), ['botão azul.png', 'derivar.png'], 'surgiram arquivos a mais');

  // Fonte protegida: uma cópia no pack, no mesmo caminho, e a referência não muda.
  await chooseExtra();
  assert.ok(await showsColor(p, 'prot', MAGENTA, 6000), 'a fonte extra não apareceu');
  await countChoices(app);
  await clickControl(p, 'prot');
  await p.locator('.texture-edit-thumbnail').first().click();
  await dialog.waitFor();
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await editor.configure({ mode: 'atomic', image: amarelo, delay: 300 });
  await inspectorButton(p).click();
  // Um segundo pedido logo depois, antes de a pasta ser reindexada, acha a mesma cópia.
  await inspectorButton(p).click();
  opened = await finished(4, 'fonte protegida');
  const copy = path.join(textures, 'protegida.png');
  // A pasta, não o arquivo: o programa em modo atômico apaga o alvo por um instante.
  const physicalCopy = path.join(await physical(textures), 'protegida.png');
  assert.equal(opened[2], physicalCopy, 'o programa externo não recebeu a cópia do pack');
  assert.ok(await until(async () => (await editor.saves()).length >= 5, 5000), 'a segunda abertura falhou');
  assert.equal(
    (await editor.launches()).at(-1)[2],
    physicalCopy,
    'o segundo pedido gerou outro alvo',
  );
  assert.deepEqual(await fs.readFile(protectedFile), protectedBytes, 'a fonte protegida foi alterada');
  assert.deepEqual(
    await listing(),
    ['botão azul.png', 'derivar.png', 'protegida.json', 'protegida.png'],
    'a cópia da fonte protegida não ficou em um arquivo só, com seu sidecar',
  );
  assert.ok(await showsColor(p, 'prot', YELLOW, 5000), 'a prévia não passou a mostrar a cópia editada');
  await pack('fonte protegida');
  assert.equal((await pixel(p, 'prot')).texture, 'textures/ui/protegida');
  assert.equal(await choices(app), 0, 'o seletor de .exe abriu para a fonte protegida');

  // O rascunho aberto antes da cópia passa a ser o rascunho da cópia.
  await p.locator('.texture-edit-thumbnail').first().click();
  await dialog.waitFor();
  assert.ok(near((await draftPixel(p)).rgba, YELLOW), 'o rascunho ficou preso à fonte protegida');
  assert.deepEqual(
    (await p.evaluate(() => [...window.studioTest.textureEditor.drafts.keys()])).filter(key =>
      key.endsWith('protegida.png'),
    ),
    [copy],
    'sobrou um rascunho da fonte protegida',
  );
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });

  // Com a cópia indexada, a próxima abertura é a de um arquivo editável comum.
  await editor.configure({ mode: 'direct', image: laranja, delay: 200 });
  await inspectorButton(p).click();
  opened = await finished(6, 'cópia já indexada');
  assert.equal(opened[2], physicalCopy, 'a cópia indexada não abriu no próprio lugar');
  assert.ok(await showsColor(p, 'prot', ORANGE, 5000), 'a segunda edição da cópia não apareceu');
  assert.deepEqual(await listing(), ['botão azul.png', 'derivar.png', 'protegida.json', 'protegida.png']);

  // Salvar cópia e aplicar sem mexer no nine-slice: sem sidecar vazio e sem propriedades novas.
  await clickControl(p, 'derivar');
  await p.locator('.texture-edit-thumbnail').first().click();
  await dialog.waitFor();
  await dialog
    .getByRole('textbox', { name: 'Nome e caminho da imagem no pack', exact: true })
    .fill('textures/ui/derivada.png');
  await dialog.getByRole('button', { name: 'Salvar cópia e aplicar ao controle', exact: true }).click();
  assert.ok(
    await until(
      () =>
        p.evaluate(
          () =>
            window.studioTest.getDocument().data.main.controls[2].derivar.texture === 'textures/ui/derivada',
        ),
      4000,
    ),
    'a cópia não foi aplicada ao controle',
  );
  assert.deepEqual(
    await p.evaluate(() => Object.keys(window.studioTest.getDocument().data.main.controls[2].derivar)),
    Object.keys(documentData.main.controls[2].derivar),
    'aplicar a cópia acrescentou propriedades que ninguém mudou',
  );
  assert.ok(
    !(await listing()).includes('derivada.json'),
    'salvar sem metadados gravou um sidecar vazio: ' + (await listing()),
  );
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await p.evaluate(() => window.studioTest.getDocument().undo());
  await p.evaluate(() => window.studioTest.render());
  assert.deepEqual(session.errors, []);
  await session.close();

  // Passo 10: outra execução do app, com o mesmo perfil.
  session = await launch('externo-2', { profile });
  ({ p, app } = session);
  // A aba ficou com edições não salvas e, por D5, volta como rascunho guardado. Este passo confere o
  // que está no disco, então a decisão sobre o rascunho fica para depois.
  const drafts = p.locator('dialog.recovery-dialog');
  await drafts.getByRole('button', { name: 'Decidir depois', exact: true }).click({ timeout: 15000 });
  await drafts.waitFor({ state: 'hidden' });
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'alvo', CYAN, 8000), 'a edição não continuou lá ao reabrir');
  assert.ok(await showsColor(p, 'prot', ORANGE, 8000), 'a cópia editada não continuou lá ao reabrir');
  await countChoices(app);
  await clickControl(p, 'alvo');
  await editor.configure({ mode: 'atomic', image: verde, delay: 200 });
  await inspectorButton(p).click();
  opened = await finished(7, 'depois de reabrir');
  assert.equal(opened[2], await physical(target), 'depois de reabrir abriu outro arquivo');
  assert.equal(await choices(app), 0, 'o programa escolhido foi esquecido ao fechar o app');
  assert.ok(await showsColor(p, 'alvo', GREEN, 5000), 'a edição depois de reabrir não apareceu');
  await sleep(100);
  assert.deepEqual(session.errors, []);
  console.log(
    'PASS editor externo: arquivo certo em gravação atômica, direta e File.Replace, sem cópia nem sujeira, ' +
      'fonte protegida copiada uma vez, programa lembrado depois de reabrir',
  );
} finally {
  await session.close();
  await fs.rm(base, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
async function chooseExtra() {
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
  }, extra);
  await p.evaluate(() => window.studioTest.textureBrowser.host.importSource(''));
}
