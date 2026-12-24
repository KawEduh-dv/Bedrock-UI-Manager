// Ponto de alterado, status e título da janela contam a mesma história (UX-07).
//
//   node test/unsaved-indicator-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import {
  documentState,
  focusCode,
  launch,
  openFile,
  runCases,
  screen,
  uiFile,
} from './unsaved-work-helpers.js';

const lastTab = p =>
  p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].at(-1).textContent);
const status = p => p.locator('#status').innerText();
const windowTitle = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());

await runCases(
  {
    async 'ponto aparece ao digitar e some ao apagar até o salvo'() {
      const file = await uiFile('ponto.json', screen);
      const { app, p } = await launch('ponto');
      await openFile(app, p, file);
      await focusCode(p, '"Antes');
      assert.equal(await lastTab(p), 'ponto.json');
      assert.equal(await windowTitle(app), 'Bedrock UI Manager');
      await p.keyboard.type('x');
      assert.equal(await lastTab(p), '● ponto.json', 'o ponto não apareceu na hora');
      assert.equal(await p.title(), '● ponto.json — Bedrock UI Manager');
      await p.waitForTimeout(500);
      assert.match(await status(p), /Alterações não salvas/);
      assert.equal(await windowTitle(app), '● ponto.json — Bedrock UI Manager');
      await p.keyboard.press('Backspace');
      assert.equal(await lastTab(p), 'ponto.json', 'o ponto não sumiu');
      await p.waitForTimeout(500);
      assert.doesNotMatch(await status(p), /Alterações não salvas/);
      assert.equal(await windowTitle(app), 'Bedrock UI Manager');
    },
    async 'Ctrl+Z até o texto salvo também limpa o indicador'() {
      const file = await uiFile('desfazer.json', screen);
      const { app, p } = await launch('desfazer');
      await openFile(app, p, file);
      await focusCode(p, '"Antes');
      await p.keyboard.type('y');
      await p.waitForTimeout(500);
      assert.equal(await lastTab(p), '● desfazer.json');
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(500);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(await lastTab(p), 'desfazer.json', 'o ponto não sumiu com Ctrl+Z');
      assert.doesNotMatch(await status(p), /Alterações não salvas/);
      assert.equal(await windowTitle(app), 'Bedrock UI Manager');
    },
    async 'voltar ao Visual mantém o ponto'() {
      const file = await uiFile('visual.json', screen);
      const { app, p } = await launch('visual');
      await openFile(app, p, file);
      await focusCode(p, '"Antes');
      await p.keyboard.type('z');
      await p.waitForTimeout(450);
      await p.locator('#visual').click({ force: true });
      await p.waitForTimeout(250);
      assert.equal(await lastTab(p), '● visual.json');
    },
    async 'status não promete recuperação desligada'() {
      const file = await uiFile('sem-recuperacao.json', screen);
      const { app, p } = await launch('sem-recuperacao');
      await p.evaluate(() => window.studioTest.settings.set('autoSave', false));
      await openFile(app, p, file);
      await p.evaluate(() => {
        const test = window.studioTest;
        test.getDocument().setText(test.getDocument().text + '\n');
        test.render();
      });
      await p.waitForTimeout(200);
      assert.match(await status(p), /Alterações não salvas/);
      assert.doesNotMatch(await status(p), /rascunho guardado|recuperação local ativa/);
    },
  },
  'indicador de alteração',
);
