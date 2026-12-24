// Trabalho não salvo ao fechar a janela: nada se perde sem pergunta (DADOS-03, TEX-01, LAC-01).
//
//   node test/unsaved-work-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  boxes,
  dispose,
  documentState,
  draftFiles,
  focusCode,
  launch,
  openFile,
  requestClose,
  runCases,
  saveAll,
  saves,
  screen,
  selectControl,
  stubBox,
  stubOpen,
  stubSave,
  temp,
  uiFile,
} from './unsaved-work-helpers.js';

// Pinta com o mouse real, como a pessoa faz.
async function paintWithMouse(p) {
  const box = await p.locator('.texture-editor-viewport canvas').first().boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 40, y + 30, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(120);
}
const openNewTexture = async p => {
  await p.evaluate(() => window.studioTest.textureEditor.open({ create: true }));
  await p.locator('dialog.texture-editor').waitFor();
  await p.waitForTimeout(250);
};
async function packWithLang(name) {
  const root = path.join(temp, name);
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(root, 'texts'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'manifest.json'),
    JSON.stringify({
      format_version: 2,
      header: { name, uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
      modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
    }),
  );
  await fs.writeFile(path.join(root, 'texts', 'pt_BR.lang'), 'chave=valor\n');
  const file = path.join(root, 'ui', 'tela.json');
  await fs.writeFile(
    file,
    '{\n  "namespace": "t",\n  "main": { "type": "label", "text": "orig", "size": [100, 20] }\n}\n',
  );
  return { root, file, lang: path.join(root, 'texts', 'pt_BR.lang') };
}
async function openPack(app, p, root) {
  await stubOpen(app, [root]);
  await p.locator('#folder').click({ force: true });
  await p.waitForFunction(() => (window.studioTest.assets.files?.length || 0) > 0, null, { timeout: 60000 });
  await p.waitForTimeout(300);
}
async function openLang(p, file) {
  await p.evaluate(async file => {
    const value = await window.studio.read(file);
    await window.studioTest.localization.openFile({ ...value, locale: 'pt_BR' });
  }, file);
  await p.locator('.lang-code .cm-content').waitFor();
  await p.waitForTimeout(150);
}
async function typeInLang(p, text) {
  await p.locator('.lang-code .cm-content').click();
  await p.keyboard.press('Control+End');
  await p.keyboard.type(text);
}
const closeLangDialog = p =>
  p.evaluate(() => {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  });
async function openExample(p) {
  await p.evaluate(() => window.studioTest.referenceBook.open());
  await p.waitForTimeout(500);
  await p.locator('#reference-book select').first().selectOption('recipe');
  await p.waitForTimeout(250);
  await p.locator('#reference-book .reference-entry[data-entry="recipe:toggle_visibility"]').click();
  await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Abrir exemplo no editor' }).click();
  await p.waitForTimeout(800);
}

await runCases(
  {
    async 'textura pintada com o mouse pede confirmação ao fechar'() {
      const { app, p } = await launch('textura-mouse');
      await stubBox(app, 2);
      await openNewTexture(p);
      await paintWithMouse(p);
      assert.equal(await p.evaluate(() => window.studioTest.textureEditor.model.dirty), true);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
    },
    async 'rascunho de textura com o editor fechado pede confirmação'() {
      const { app, p } = await launch('textura-modal');
      await stubBox(app, 2);
      await openNewTexture(p);
      await paintWithMouse(p);
      await p.getByRole('button', { name: 'Fechar editor', exact: true }).click();
      await p.waitForTimeout(150);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      const [box] = await boxes(app);
      assert.match(box.detail, /Nova textura/);
    },
    async 'desfazer a pintura até o salvo deixa fechar sem perguntar'() {
      const { app, p } = await launch('textura-desfeita');
      await stubBox(app, 2);
      await openNewTexture(p);
      await paintWithMouse(p);
      await p.getByRole('button', { name: 'Desfazer · Ctrl+Z', exact: true }).click();
      await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => window.studioTest.textureEditor.model.dirty), false);
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'LANG alterado segue protegido depois de digitar e apagar no JSON'() {
      const pack = await packWithLang('pack-lang');
      const { app, p } = await launch('lang-json');
      await openPack(app, p, pack.root);
      await openFile(app, p, pack.file);
      await openLang(p, pack.lang);
      await typeInLang(p, 'nova=1');
      await p.waitForTimeout(350);
      await closeLangDialog(p);
      await focusCode(p, 'orig');
      await p.keyboard.type('x');
      await p.waitForTimeout(120);
      await p.keyboard.press('Backspace');
      await p.waitForTimeout(700);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(await p.evaluate(() => window.studioTest.localization.dirty), true);
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
    },
    async 'digitar no LANG e fechar na mesma hora pergunta'() {
      const pack = await packWithLang('pack-lang-rapido');
      const { app, p } = await launch('lang-rapido');
      await openPack(app, p, pack.root);
      await openFile(app, p, pack.file);
      await openLang(p, pack.lang);
      await stubBox(app, 2);
      await typeInLang(p, 'n');
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
    },
    async 'fechar logo depois da primeira tecla pergunta e guarda o rascunho'() {
      const file = await uiFile('primeira.json', screen);
      const { app, p } = await launch('primeira-tecla');
      await openFile(app, p, file);
      await focusCode(p, '"Antes');
      await stubBox(app, 2);
      await p.waitForTimeout(300);
      await p.keyboard.type('x');
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
      const [draft] = await draftFiles('primeira-tecla');
      const stored = await fs.readFile(path.join(temp, 'primeira-tecla', 'recovery', draft), 'utf8');
      assert.match(stored, /Antesx/, 'o rascunho não foi gravado no pedido de fechar');
    },
    async 'exemplo da Biblioteca é documento normal'() {
      const { app, p } = await launch('exemplo');
      await openExample(p);
      assert.equal(!!(await p.evaluate(() => window.studioTest.getDocument().training)), false);
      assert.equal((await documentState(p)).dirty, false);
      await focusCode(p, '"namespace"');
      await p.keyboard.type('x');
      await p.waitForTimeout(800);
      assert.equal((await documentState(p)).dirty, true);
      const { name } = await documentState(p);
      const stored = await Promise.all(
        (await draftFiles('exemplo')).map(async draft =>
          JSON.parse(await fs.readFile(path.join(temp, 'exemplo', 'recovery', draft), 'utf8')),
        ),
      );
      assert(
        stored.some(row => row.name === name),
        'a recuperação não contém o exemplo',
      );
      await stubSave(app, null);
      await saveAll(p);
      await p.waitForTimeout(400);
      assert.equal((await saves(app)).length, 1, 'Salvar todos não pediu destino');
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
    },
    async 'exemplo sem edição fecha sem perguntar'() {
      const { app, p } = await launch('exemplo-limpo');
      await openExample(p);
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'exercício da Central de Aprendizado continua descartável'() {
      const { app, p } = await launch('exercicio');
      await p.evaluate(() => {
        const test = window.studioTest;
        test.addDocument({ name: 'treino_x.json', text: '{"namespace":"a","main":{"type":"panel"}}' });
        const training = test.getDocument();
        training.training = true;
        training.setText(training.text + '\n');
        test.render();
      });
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'ajuste de seta pendente entra no aviso ao fechar'() {
      const file = await uiFile('seta.json', screen);
      const { app, p } = await launch('seta');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await stubBox(app, 2);
      await p.evaluate(() => document.activeElement?.blur());
      await p.keyboard.down('ArrowRight');
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
      assert.deepEqual(JSON.parse((await documentState(p)).text).main.controls[0].t.offset, [11, 20]);
      await p.keyboard.up('ArrowRight');
    },
    async 'Salvar e fechar grava o projeto da textura'() {
      const target = path.join(temp, 'rascunho.studio-texture.json');
      const { app, p } = await launch('salvar-fechar-textura');
      await openNewTexture(p);
      await paintWithMouse(p);
      await stubBox(app, 0);
      await stubSave(app, target);
      const closed = p.waitForEvent('close', { timeout: 8000 });
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await closed;
      const project = JSON.parse(await fs.readFile(target, 'utf8'));
      assert.equal(project.format, 'bedrock-studio-texture');
      assert(project.layers[0].pixels.some(Boolean), 'o projeto não trouxe a pintura');
    },
    async 'cancelar o destino da textura não fecha nem perde a pintura'() {
      const { app, p } = await launch('cancelar-textura');
      await openNewTexture(p);
      await paintWithMouse(p);
      await stubBox(app, 0);
      await stubSave(app, null);
      assert.equal(await requestClose(app, p), false, 'a janela fechou');
      assert.equal((await saves(app)).length, 1);
      assert.equal(await p.evaluate(() => window.studioTest.textureEditor.model.dirty), true);
    },
    async 'Salvar projeto com camadas cancelado segue alterado'() {
      const { app, p } = await launch('botao-projeto');
      await openNewTexture(p);
      await paintWithMouse(p);
      await stubSave(app, null);
      await p.getByRole('button', { name: 'Salvar projeto com camadas', exact: true }).click();
      await p.waitForTimeout(300);
      assert.equal((await saves(app)).length, 1, 'não pediu destino');
      assert.equal(await p.evaluate(() => window.studioTest.textureEditor.model.dirty), true);
    },
    async 'Salvar todos inclui documento, LANG e textura'() {
      const pack = await packWithLang('pack-todos');
      const target = path.join(temp, 'todos.studio-texture.json');
      const { app, p } = await launch('salvar-todos');
      await openPack(app, p, pack.root);
      await openFile(app, p, pack.file);
      await openLang(p, pack.lang);
      await typeInLang(p, 'nova=1');
      await p.waitForTimeout(300);
      await closeLangDialog(p);
      await focusCode(p, 'orig');
      await p.keyboard.type('!');
      await p.waitForTimeout(150);
      await openNewTexture(p);
      await paintWithMouse(p);
      await p.getByRole('button', { name: 'Fechar editor', exact: true }).click();
      await stubSave(app, target);
      await saveAll(p);
      await p.waitForFunction(() => !window.studioTest.unsavedWork().any, null, { timeout: 5000 });
      assert.match(await fs.readFile(pack.file, 'utf8'), /orig!/);
      assert.match(await fs.readFile(pack.lang, 'utf8'), /nova=1/);
      assert.equal(JSON.parse(await fs.readFile(target, 'utf8')).format, 'bedrock-studio-texture');
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'Descartar e fechar limpa toda a recuperação'() {
      const pack = await packWithLang('pack-descartar');
      const { app, p } = await launch('descartar');
      await openPack(app, p, pack.root);
      await openFile(app, p, pack.file);
      await openLang(p, pack.lang);
      await typeInLang(p, 'nova=1');
      await p.waitForTimeout(350);
      await closeLangDialog(p);
      await focusCode(p, 'orig');
      await p.keyboard.type('!');
      await p.waitForTimeout(150);
      await openNewTexture(p);
      await paintWithMouse(p);
      await p.waitForTimeout(900);
      await stubBox(app, 1);
      const closed = p.waitForEvent('close', { timeout: 5000 });
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await closed;
      const again = await launch('descartar');
      await again.p.waitForTimeout(800);
      const stored = await again.p.evaluate(() => [
        document.querySelectorAll('dialog.recovery-dialog').length,
        [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent),
        window.studioTest.textureEditor.drafts.size,
      ]);
      assert.deepEqual(stored[1], ['bem_vindo.json']);
      assert.equal(stored[0], 0, 'sobrou rascunho para oferecer');
      assert.equal(stored[2], 0, 'sobrou rascunho de textura');
      assert.deepEqual(await draftFiles('descartar'), [], 'sobrou rascunho no disco');
      await dispose(again.app);
    },
    async 'rascunho de textura volta depois de reabrir'() {
      const { app, p } = await launch('textura-recuperada');
      await openNewTexture(p);
      await paintWithMouse(p);
      const pixels = await p.evaluate(
        () => [...window.studioTest.textureEditor.model.layer.pixels].filter(Boolean).length,
      );
      await p.evaluate(() => window.studioTest.recoveryWriter.flush());
      await dispose(app);
      const again = await launch('textura-recuperada');
      await again.p.getByRole('button', { name: 'Restaurar todos', exact: true }).click();
      await again.p.locator('dialog.texture-editor').waitFor({ timeout: 8000 });
      const restored = await again.p.evaluate(() => {
        const [draft] = [...window.studioTest.textureEditor.drafts.values()];
        return { dirty: draft.model.dirty, pixels: [...draft.model.layer.pixels].filter(Boolean).length };
      });
      assert.deepEqual(restored, { dirty: true, pixels });
      await stubBox(again.app, 2);
      assert.equal(await requestClose(again.app, again.p), false, 'a janela fechou sem perguntar');
    },
  },
  'trabalho não salvo',
);
