// Abertura pelo processo principal, com o lançamento interceptado: o que vai para o spawn, o que
// acontece ao cancelar e o que fica intacto. O fluxo com um .exe de verdade está em
// external-editor-flow-ui.js.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';
import { RED, png, until } from './resource-watch-fixture.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-external-texture-ui-')),
  root = path.join(temp, 'pack'),
  exe = path.join(temp, 'Editor & test.exe');
await fs.mkdir(path.join(root, 'textures'), { recursive: true });
await fs.mkdir(path.join(root, 'ui'));
await fs.writeFile(exe, 'MZfixture');
const source = JSON.stringify({
  namespace: 'external_texture',
  main: { type: 'image', texture: 'textures/original', size: [48, 48] },
});
await fs.writeFile(path.join(root, 'ui/main.json'), source);
const app = await launchTestApp({
  temp: path.join(temp, 'profile'),
  env: { ...process.env, STUDIO_TEST: '1' },
});
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
  const original = await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    canvas.getContext('2d').fillRect(0, 0, 8, 8);
    return canvas.toDataURL();
  });
  const originalBytes = Buffer.from(original.split(',')[1], 'base64');
  await fs.writeFile(path.join(root, 'textures/original.png'), originalBytes);
  await app.app.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });
  }, root);
  await p.locator('#folder').click();
  await p.waitForFunction(root => window.studioTest.assets.root === root, await fs.realpath(root));
  await p.waitForFunction(() => window.studioTest.assets.files.some(f => f.relative === 'ui/main.json'));
  await p.evaluate(async () => {
    const t = window.studioTest,
      file = t.assets.files.find(f => f.relative === 'ui/main.json');
    t.settings.set('preload', false);
    t.addDocument(await window.studio.read(file.path));
    await t.assets.load('textures/original');
    t.draw();
    t.selectItem(t.getScene().items[0]);
  });
  await p.locator('.texture-edit-thumbnail').click();
  const dialog = p.getByRole('dialog', { name: 'Editor de texturas', exact: true }),
    external = dialog.getByRole('button', { name: 'Abrir no editor externo', exact: true });
  await dialog.waitFor();

  // Cancelar a escolha do programa não mexe em nada.
  await app.app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
  });
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), source);
  assert.deepEqual(await fs.readdir(path.join(root, 'textures')), ['original.png']);

  // Lançamento: o próprio arquivo como um argumento literal, sem shell.
  await app.app.evaluate(async ({ dialog }, exe) => {
    const load = process.mainModule.require.bind(process.mainModule),
      processes = load('node:child_process'),
      { EventEmitter } = load('node:events');
    globalThis.externalLaunches = [];
    processes.spawn = (file, args, options) => {
      globalThis.externalLaunches.push({ file, args, options });
      const child = new EventEmitter();
      child.pid = 234;
      child.unref = () => {};
      queueMicrotask(() => child.emit('spawn'));
      return child;
    };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [exe] });
  }, exe);
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  const launches = () => app.app.evaluate(() => globalThis.externalLaunches);
  let launch = await launches();
  assert.equal(launch.length, 1);
  assert.equal(launch[0].file, await fs.realpath(exe));
  assert.deepEqual(launch[0].args, [await fs.realpath(path.join(root, 'textures/original.png'))]);
  assert.equal(launch[0].options.shell, false);
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), source);
  assert.deepEqual(await fs.readdir(path.join(root, 'textures')), ['original.png']);
  assert.equal(await fs.readFile(path.join(root, 'ui/main.json'), 'utf8'), source);
  assert.match(
    await p.evaluate(() => window.studioTest.textureEditor.status.textContent),
    /Imagem aberta no editor externo.*Editor & test\.exe/,
  );

  // O título do botão diz qual programa será usado, e o nome acessível não muda.
  assert.match(await external.getAttribute('title'), /Editor & test\.exe/);

  // Trocar o programa pelo próprio editor, sem abrir nada.
  const other = path.join(temp, 'Outro.exe');
  await fs.writeFile(other, 'MZfixture');
  await app.app.evaluate(({ dialog }, other) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [other] });
  }, other);
  await dialog.getByRole('button', { name: 'Trocar editor externo', exact: true }).click();
  await p.waitForFunction(() =>
    window.studioTest.textureEditor.status.textContent.includes('Editor externo trocado'),
  );
  assert.equal((await launches()).length, 1);
  assert.match(await external.getAttribute('title'), /Outro\.exe/);

  // Rascunho com alterações: o programa recebe o arquivo salvo, e a mensagem diz isso.
  await p.evaluate(() => {
    const editor = window.studioTest.textureEditor;
    editor.model.begin();
    editor.model.paint(0, 0, 0xff112233);
    editor.model.commit();
    editor.refresh();
  });
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  launch = await launches();
  assert.equal(launch.length, 2);
  assert.equal(launch[1].file, await fs.realpath(other));
  assert.deepEqual(launch[1].args, launch[0].args);
  assert.match(
    await p.evaluate(() => window.studioTest.textureEditor.status.textContent),
    /sem as alterações deste rascunho/,
  );

  // Um rascunho novo não tem arquivo: é salvo uma vez e passa a ser o rascunho desse arquivo.
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await p.evaluate(() => window.studioTest.textureEditor.open({ create: true }));
  await dialog.waitFor();
  await dialog
    .getByRole('textbox', { name: 'Nome e caminho da imagem no pack', exact: true })
    .fill('textures/ui/nova.png');
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  const nova = path.join(root, 'textures/ui/nova.png');
  assert.deepEqual((await launches())[2].args, [await fs.realpath(nova)]);
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  assert.deepEqual((await launches())[3].args, [await fs.realpath(nova)]);
  assert.deepEqual(await fs.readdir(path.join(root, 'textures/ui')), ['nova.png']);

  // O rascunho novo acompanha o arquivo que ele virou.
  await fs.writeFile(nova, png(RED));
  assert.ok(
    await until(
      () =>
        p.evaluate(() => {
          const data = window.studioTest.textureEditor.model.composite();
          return data[0] === 255 && data[1] === 0 && data[2] === 0;
        }),
      4000,
    ),
    'o rascunho novo não acompanhou o arquivo salvo',
  );
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });

  // Rascunho salvo como cópia não tem nada a salvar, e ainda assim o arquivo é outro: a mensagem diz.
  await p.evaluate(() => window.studioTest.textureEditor.open({ reference: 'textures/original' }));
  await dialog.waitFor();
  await dialog
    .getByRole('textbox', { name: 'Nome e caminho da imagem no pack', exact: true })
    .fill('textures/ui/salva.png');
  await dialog.getByRole('button', { name: 'Salvar cópia no pack', exact: true }).click();
  await p.waitForFunction(() => {
    const editor = window.studioTest.textureEditor;
    return !editor.saving && !editor.model.dirty;
  });
  await external.click();
  await p.waitForFunction(() => !window.studioTest.textureEditor.externalBusy);
  assert.deepEqual((await launches()).at(-1).args, [await fs.realpath(path.join(root, 'textures/original.png'))]);
  assert.match(
    await p.evaluate(() => window.studioTest.textureEditor.status.textContent),
    /sem as alterações deste rascunho/,
  );
  await dialog.getByRole('button', { name: 'Fechar editor', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(await fs.readFile(path.join(root, 'textures/original.png')), originalBytes);
  console.log(
    'PASS cancelamento, um argumento literal sem shell, arquivo no próprio lugar, rascunho sujo avisado, ' +
      'rascunho novo salvo uma vez. Lançamento interceptado; o .exe real está em external-editor-flow-ui.js.',
  );
} catch (error) {
  const p = await app.firstWindow();
  console.log('STATE', await p.evaluate(() => window.studioTest.textureEditor.status?.textContent));
  throw error;
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
