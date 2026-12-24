// Rascunhos em userData/recovery além do documento comum: migração do formato antigo, textura,
// tradução, pack, projeto de formulário e o que o status pode afirmar (UX-04, DADOS-18).
//
//   node test/recovery-drafts-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  crash,
  dialog,
  editedFile,
  packWithLang,
  restoreAll,
  status,
  tabs,
  typeThenCrash,
} from './recovery-crash-helpers.js';
import {
  boxes,
  draftFiles,
  focusCode,
  launch,
  openFile,
  requestClose,
  runCases,
  saves,
  stubBox,
  stubOpen,
  stubSave,
  temp,
} from './unsaved-work-helpers.js';

await runCases(
  {
    async 'rascunhos do localStorage migram sem perda'() {
      const pack = await packWithLang('pack-migra');
      const { app, p } = await launch('migra');
      await p.evaluate(lang => {
        localStorage.setItem(
          'bedrock-ui-recovery',
          JSON.stringify([
            { name: 'recuperado_recuperado_antigo.json', text: '{"namespace":"a","main":{"type":"panel"}}' },
          ]),
        );
        localStorage.setItem(
          'bedrock-lang-recovery',
          JSON.stringify([
            { path: lang, text: 'chave=novo\n', saved: 'chave=valor\n', locale: 'pt_BR', readOnly: false },
          ]),
        );
      }, pack.lang);
      assert.equal(await requestClose(app, p, 8000), true, 'a janela limpa não fechou');
      const again = await launch('migra');
      await dialog(again.p).waitFor();
      assert.equal((await draftFiles('migra')).length, 2, 'os rascunhos antigos não chegaram ao disco');
      assert.deepEqual(
        await again.p.evaluate(() => [
          localStorage.getItem('bedrock-ui-recovery'),
          localStorage.getItem('bedrock-lang-recovery'),
        ]),
        [null, null],
      );
      const shown = await dialog(again.p).textContent();
      assert.match(shown, /antigo\.json/);
      assert.doesNotMatch(shown, /recuperado_/);
      assert.match(shown, /pt_BR\.lang/);
      await restoreAll(again.p);
      assert(
        (await tabs(again.p)).includes('● antigo.json · recuperado'),
        'documento antigo não voltou: ' + (await tabs(again.p)),
      );
      const language = await again.p.evaluate(file => {
        const doc = window.studioTest.localization.documents.get(file);
        return { text: doc?.text, dirty: doc?.dirty };
      }, pack.lang);
      assert.deepEqual(language, { text: 'chave=novo\n', dirty: true });
      await stubBox(again.app, 2);
      assert.equal(await requestClose(again.app, again.p), false, 'a janela fechou sem perguntar');
    },
    async 'migração que falha não apaga o rascunho antigo'() {
      const { app, p } = await launch('migra-falha');
      const legacy = JSON.stringify([{ name: 'antigo.json', text: '{"namespace":"a"}' }]);
      await p.evaluate(value => localStorage.setItem('bedrock-ui-recovery', value), legacy);
      assert.equal(await requestClose(app, p, 8000), true, 'a janela limpa não fechou');
      const folder = path.join(temp, 'migra-falha', 'recovery');
      await fs.writeFile(folder, 'ocupado');
      const blocked = await launch('migra-falha');
      await blocked.p.waitForFunction(() =>
        /Não foi possível ler os rascunhos/.test(document.getElementById('toast').textContent),
      );
      assert.equal(
        await blocked.p.evaluate(() => localStorage.getItem('bedrock-ui-recovery')),
        legacy,
        'o rascunho antigo saiu sem chegar ao disco',
      );
      assert.equal(await requestClose(blocked.app, blocked.p, 8000), true);
      await fs.rm(folder);
      const again = await launch('migra-falha');
      await dialog(again.p).waitFor();
      assert.match(await dialog(again.p).textContent(), /antigo\.json/);
    },
    async 'rascunho de textura volta depois da queda'() {
      const { app, p } = await launch('textura');
      await p.evaluate(() => {
        const editor = window.studioTest.textureEditor;
        return editor.open({ create: true }).then(() => {
          editor.model.begin();
          editor.model.paint(2, 3, 0xff0000ff);
          editor.model.commit();
          editor.refresh();
        });
      });
      const pixels = await p.evaluate(() => [...window.studioTest.textureEditor.model.layer.pixels]);
      await p.waitForTimeout(500);
      await crash(app);
      const again = await launch('textura');
      await dialog(again.p).waitFor();
      assert.match(await dialog(again.p).textContent(), /Editor de texturas/);
      await restoreAll(again.p);
      await again.p.locator('dialog.texture-editor').waitFor();
      const restored = await again.p.evaluate(() => {
        const [draft] = [...window.studioTest.textureEditor.drafts.values()];
        return { dirty: draft.model.dirty, pixels: [...draft.model.layer.pixels] };
      });
      assert.deepEqual(restored, { dirty: true, pixels });
      await stubBox(again.app, 2);
      assert.equal(await requestClose(again.app, again.p), false, 'a janela fechou sem perguntar');
    },
    async 'tradução volta ligada ao arquivo e Salvar LANG grava nele'() {
      const pack = await packWithLang('pack-lang');
      const { app, p } = await launch('lang');
      await stubOpen(app, [pack.root]);
      await p.locator('#folder').click({ force: true });
      await p.waitForFunction(() => (window.studioTest.assets.files?.length || 0) > 0, null, {
        timeout: 60000,
      });
      await p.evaluate(async file => {
        const value = await window.studio.read(file);
        await window.studioTest.localization.openFile({ ...value, locale: 'pt_BR' });
      }, pack.lang);
      await p.locator('.lang-code .cm-content').click();
      await p.keyboard.press('Control+End');
      await p.keyboard.type('nova=linha');
      await p.waitForTimeout(600);
      await crash(app);
      assert.equal(await fs.readFile(pack.lang, 'utf8'), 'chave=valor\n');
      const again = await launch('lang');
      await dialog(again.p).waitFor();
      assert((await dialog(again.p).textContent()).includes(pack.lang), 'a caixa não mostra o .lang');
      await restoreAll(again.p);
      await again.p.locator('.lang-code .cm-content').waitFor();
      await stubSave(again.app, null);
      await again.p.getByRole('button', { name: 'Salvar LANG', exact: true }).click();
      await again.p.waitForTimeout(500);
      assert.deepEqual(await saves(again.app), [], 'salvar pediu destino para um arquivo que existe');
      assert.match(await fs.readFile(pack.lang, 'utf8'), /nova=linha/);
      await again.p.waitForFunction(() => window.studioTest.recoveryWriter.state.phase === 'empty');
      assert.deepEqual(await draftFiles('lang'), []);
    },
    async 'documento de pack reabre o pack e continua no projeto certo'() {
      const pack = await packWithLang('pack-doc');
      const { app, p } = await launch('pack-doc');
      await stubOpen(app, [pack.root]);
      await p.locator('#folder').click({ force: true });
      await p.waitForFunction(() => (window.studioTest.assets.files?.length || 0) > 0, null, {
        timeout: 60000,
      });
      await openFile(app, p, pack.file);
      await typeThenCrash(app, p);
      const again = await launch('pack-doc');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      const state = await again.p.evaluate(() => {
        const test = window.studioTest,
          d = test.getDocument();
        return { path: d.path, context: d.contextProject, project: test.assets.project };
      });
      assert.deepEqual(state, { path: pack.file, context: pack.root, project: pack.root });
    },
    async 'projeto de formulário volta inteiro'() {
      const { app, p } = await launch('formulario');
      await p.evaluate(() => {
        const test = window.studioTest,
          bundle = 'conjunto-teste';
        for (const name of ['um.json', 'dois.json']) {
          test.addDocument({ name, text: JSON.stringify({ namespace: name[0], main: { type: 'panel' } }) });
          test.getDocument().saved = '';
          test.getDocument().formBundle = bundle;
        }
        test.getDocument().setText(test.getDocument().text + ' ');
      });
      await p.waitForTimeout(500);
      await crash(app);
      const again = await launch('formulario');
      await dialog(again.p).waitFor();
      assert.equal(await dialog(again.p).locator('li').count(), 1, 'o projeto apareceu em pedaços');
      await restoreAll(again.p);
      const bundles = await again.p.evaluate(() =>
        window.studioTest.unsavedWork().documents.map(d => [d.name, d.formBundle]),
      );
      assert.deepEqual(bundles, [
        ['um.json', 'conjunto-teste'],
        ['dois.json', 'conjunto-teste'],
      ]);
    },
    async 'status só afirma a proteção que existe'() {
      const { app, p } = await editedFile('status', 'status.json');
      await focusCode(p, '"Antes');
      await p.waitForTimeout(350);
      await p.keyboard.type('x');
      await p.waitForFunction(() => /rascunho guardado/.test(document.getElementById('status').textContent));
      assert.equal(
        (await draftFiles('status')).length,
        1,
        'o status afirmou antes de o disco ter o rascunho',
      );

      // A pasta de rascunhos vira um arquivo: a gravação passa a falhar de verdade.
      const folder = path.join(temp, 'status', 'recovery');
      await fs.rm(folder, { recursive: true, force: true });
      await fs.writeFile(folder, 'ocupado');
      await p.keyboard.type('y');
      await p.waitForFunction(() =>
        /Rascunho não guardado/.test(document.getElementById('status').textContent),
      );
      assert.doesNotMatch(await status(p), /rascunho guardado/);
      assert.match(await status(p), /Salve seus arquivos/);

      await fs.rm(folder);
      await p.keyboard.type('z');
      await p.waitForFunction(() => /rascunho guardado/.test(document.getElementById('status').textContent));
      assert.equal((await draftFiles('status')).length, 1);

      await p.evaluate(() => window.studioTest.settings.set('autoSave', false));
      await p.waitForFunction(() => window.studioTest.recoveryWriter.state.phase === 'off');
      assert.doesNotMatch(await status(p), /rascunho guardado/);
      assert.match(await status(p), /Alterações não salvas/);
      assert.deepEqual(await draftFiles('status'), [], 'desligar deixou rascunho para trás');
      await p.keyboard.type('w');
      await p.waitForTimeout(600);
      assert.doesNotMatch(await status(p), /rascunho guardado/);
      assert.deepEqual(await draftFiles('status'), [], 'gravou com a recuperação desligada');

      await p.evaluate(() => window.studioTest.settings.set('autoSave', true));
      await p.waitForFunction(() => window.studioTest.recoveryWriter.state.phase === 'saved');
      assert.equal((await draftFiles('status')).length, 1, 'ligar não protegeu o que já estava aberto');
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false);
      assert.equal((await boxes(app)).length, 1);
    },
    async 'queda só da janela também deixa o rascunho'() {
      const { file, app, p } = await editedFile('renderer', 'renderer.json');
      await focusCode(p, '"Antes');
      await p.waitForTimeout(350);
      await p.keyboard.type('x');
      await p.waitForTimeout(400);
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer(),
      );
      await new Promise(resolve => setTimeout(resolve, 800));
      await crash(app);
      const again = await launch('renderer');
      await dialog(again.p).waitFor();
      assert((await dialog(again.p).textContent()).includes(file));
    },
  },
  'rascunhos em disco',
);
