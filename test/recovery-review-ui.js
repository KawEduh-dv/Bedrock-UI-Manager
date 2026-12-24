// Casos achados na revisão da frente de recuperação: o que os fluxos principais não cobriam.
//
//   node test/recovery-review-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { dialog, editedFile, pressSave, restoreAll, tabs, typeThenCrash } from './recovery-crash-helpers.js';
import {
  boxes,
  draftFiles,
  focusCode,
  launch,
  openFile,
  requestClose,
  runCases,
  screen,
  selectControl,
  stubBox,
  stubOpen,
  stubSave,
  temp,
  typeInField,
  uiFile,
} from './unsaved-work-helpers.js';

const generated = {
  namespace: 'g',
  base: { type: 'button', size: [40, 20] },
  main: {
    type: 'panel',
    size: [300, 150],
    controls: [
      { outro: { type: 'label', text: 'x', size: [100, 12], offset: [0, 100] } },
      {
        cells: {
          type: 'grid',
          grid_dimensions: [2, 1],
          grid_item_template: 'g.base',
          collection_name: 'rows',
        },
      },
    ],
  },
};
const scopeBoxes = p =>
  p.evaluate(() => document.querySelectorAll('dialog[aria-label="Escolher escopo da edição"][open]').length);
async function editGeneratedCell(p) {
  await p.evaluate(data => {
    const test = window.studioTest;
    test.addDocument({ name: 'gerado.json', text: JSON.stringify(data) });
  }, generated);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const test = window.studioTest;
    test.selectItem(test.getScene().items.find(n => n.value.type === 'button' && n.parent?.value.type === 'grid'));
  });
  await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(group => (group.open = true)));
  const field = p.getByLabel('size X', { exact: true }).first();
  await typeInField(p, field, '33');
  return field;
}
const rawError = /Cannot read|undefined|is not a function|is not iterable/;
// Rascunho restaurado de um arquivo que mudou depois da queda: Ctrl+S abre a pergunta de D2.
async function restoredConflict(profile) {
  const { file, app, p } = await editedFile(profile, profile + '.json');
  await typeThenCrash(app, p);
  const external = JSON.stringify({ namespace: 'fora', main: { type: 'panel' } }, null, 2);
  await fs.writeFile(file, external);
  const again = await launch(profile);
  await dialog(again.p).waitFor();
  await restoreAll(again.p);
  await pressSave(again.p);
  const box = again.p.getByRole('dialog', { name: 'Arquivo alterado fora do editor', exact: true });
  await box.waitFor({ timeout: 20000 });
  return { file, external, again, box };
}
const answerConflict = async (box, label) => {
  await box.getByRole('button', { name: label, exact: true }).click();
  await box.waitFor({ state: 'hidden' });
};
const draftsSettled = p =>
  p.waitForFunction(() => window.studioTest.recoveryWriter.state.phase === 'empty', null, { timeout: 10000 });

await runCases(
  {
    async 'rascunho restaurado espera Ctrl+S mesmo com a gravação automática ligada'() {
      const { file, app, p } = await editedFile('automatico', 'automatico.json');
      const original = await fs.readFile(file, 'utf8');
      await typeThenCrash(app, p);
      const again = await launch('automatico');
      await dialog(again.p).waitFor();
      await again.p.evaluate(() => {
        const { settings } = window.studioTest;
        settings.set('autoSaveFiles', true);
        settings.set('autoSaveInterval', 5);
      });
      await restoreAll(again.p);
      await again.p.waitForTimeout(6500);
      assert.equal(await fs.readFile(file, 'utf8'), original, 'a gravação automática escreveu no arquivo');
      assert.equal(await again.p.evaluate(() => window.studioTest.getDocument().dirty), true);
      await again.p.locator('#canvas').focus();
      await again.p.keyboard.press('Control+s');
      await again.p.waitForTimeout(500);
      assert.match(await fs.readFile(file, 'utf8'), /Antesx/, 'Ctrl+S não gravou');
      await focusCode(again.p, '"Antes');
      await again.p.waitForTimeout(350);
      await again.p.keyboard.type('y');
      await again.p.waitForTimeout(6500);
      assert.match(await fs.readFile(file, 'utf8'), /Antesyx|Antesxy/, 'depois de salvar o autosave volta a valer');
    },
    async 'Sobrescrever na pergunta de conflito conclui o rascunho restaurado'() {
      const { file, again, box } = await restoredConflict('sobrescreve');
      await answerConflict(box, 'Sobrescrever');
      await draftsSettled(again.p);
      assert.match(await fs.readFile(file, 'utf8'), /Antesx/, 'o rascunho não foi gravado');
      assert.deepEqual(await tabs(again.p), ['bem_vindo.json', 'sobrescreve.json']);
      assert.deepEqual(await draftFiles('sobrescreve'), []);
    },
    async 'Recarregar do disco na pergunta de conflito encerra o rascunho restaurado'() {
      const { file, external, again, box } = await restoredConflict('recarrega');
      await answerConflict(box, 'Recarregar do disco');
      await draftsSettled(again.p);
      const state = await again.p.evaluate(() => {
        const { recovered, recoveredPath, text } = window.studioTest.getDocument();
        return { recovered, recoveredPath, text };
      });
      assert.deepEqual(state, { recovered: false, recoveredPath: null, text: external });
      assert.equal(await fs.readFile(file, 'utf8'), external, 'recarregar mexeu no arquivo');
      assert.deepEqual(await tabs(again.p), ['bem_vindo.json', 'recarrega.json']);
      assert.deepEqual(await draftFiles('recarrega'), []);
    },
    async 'Ctrl+S sem nada a salvar tira a marca de rascunho restaurado'() {
      const { app, p } = await editedFile('igualou', 'igualou.json');
      await typeThenCrash(app, p);
      const again = await launch('igualou');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      await again.p.evaluate(() => {
        const opened = window.studioTest.getDocument();
        opened.setText(opened.saved);
      });
      await pressSave(again.p);
      assert.match(await again.p.locator('#toast').textContent(), /Nada para salvar/);
      assert.equal(await again.p.evaluate(() => window.studioTest.getDocument().recovered), false);
      assert.doesNotMatch(
        await again.p.locator('#tabs .tab').last().getAttribute('title'),
        /Rascunho recuperado/,
      );
    },
    async 'cancelar a escolha de escopo desiste do valor e não pergunta de novo'() {
      const { p, errors } = await launch('escopo');
      const field = await editGeneratedCell(p);
      await p.keyboard.press('Tab');
      await p.waitForTimeout(300);
      assert.equal(await scopeBoxes(p), 1, 'a pergunta de escopo não apareceu');
      await p
        .getByRole('dialog', { name: 'Escolher escopo da edição', exact: true })
        .getByRole('button', { name: 'Cancelar', exact: true })
        .click();
      await p.waitForTimeout(250);
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().inspector), false);
      assert.equal(await field.inputValue(), '40', 'o campo segue mostrando o valor recusado');
      assert.equal(
        await p.evaluate(() => {
          const test = window.studioTest;
          return test.previewState.forDocument(test.getDocument()).size;
        }),
        0,
        'a prévia segue com o valor de que a pessoa desistiu',
      );
      await p.evaluate(() => {
        const test = window.studioTest;
        test.selectItem(test.getScene().items.find(n => n.runtimeName === 'outro'));
      });
      await p.waitForTimeout(300);
      assert.equal(await scopeBoxes(p), 0, 'selecionar outro controle reabriu a pergunta');
      assert.deepEqual(errors, []);
    },
    async 'Esc na escolha de escopo desiste como Cancelar'() {
      const { p } = await launch('escopo-esc');
      await editGeneratedCell(p);
      await p.keyboard.press('Tab');
      await p.waitForTimeout(300);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(250);
      assert.equal(await scopeBoxes(p), 0);
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().inspector), false);
    },
    async 'pedir para fechar de novo não empilha a pergunta de escopo'() {
      const { app, p } = await launch('escopo-fechar');
      await editGeneratedCell(p);
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.match((await boxes(app))[0].detail, /ainda não foi aplicado/);
      assert.equal(await scopeBoxes(p), 1);
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false);
      assert.equal(await scopeBoxes(p), 1, 'cada pedido de fechar abriu mais uma pergunta');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(300);
      assert.equal(await scopeBoxes(p), 1, 'Ctrl+S abriu mais uma pergunta');
    },
    async 'valor recusado não repete o aviso a cada redesenho'() {
      const file = await uiFile('repete.json', {
        ...screen,
        main: { ...screen.main, controls: [{ t: { ...screen.main.controls[0].t, alpha: 0.5 } }] },
      });
      const { app, p } = await launch('repete');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const field = p.getByLabel('Propriedade alpha', { exact: true }).first();
      await typeInField(p, field, '7');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(250);
      assert.match(await p.locator('#toast').textContent(), /fora da faixa/i);
      await p.evaluate(() => {
        document.getElementById('toast').textContent = '';
        window.studioTest.render();
      });
      await p.waitForTimeout(250);
      assert.equal(await p.locator('#toast').textContent(), '', 'o redesenho repetiu o aviso');
      assert.doesNotMatch(await p.title(), /●/, 'o título segue dizendo que há algo a perder');
    },
    async 'janela que caiu fecha sem oferecer o que não dá para fazer'() {
      const { file, app, p } = await editedFile('morta', 'morta.json');
      await focusCode(p, '"Antes');
      await p.waitForTimeout(350);
      await p.keyboard.type('x');
      await p.waitForTimeout(500);
      await stubBox(app, 0);
      const gone = app.waitForEvent('close', { timeout: 8000 });
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer(),
      );
      await new Promise(resolve => setTimeout(resolve, 800));
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await gone;
      assert.equal((await draftFiles('morta')).length, 1, 'o rascunho sumiu');
      const again = await launch('morta');
      await dialog(again.p).waitFor();
      assert((await dialog(again.p).textContent()).includes(file));
    },
    async 'ferramentas explicam quando o documento não pôde ser lido'() {
      const { app, p, errors } = await launch('ferramentas');
      await openFile(app, p, await uiFile('bom.json', screen));
      const file = path.join(temp, 'quebrado.json');
      await fs.writeFile(file, '{\n  "namespace": "q",\n  "main": {\n');
      await stubOpen(app, [file]);
      await stubSave(app, null);
      await p.locator('#open').click({ force: true });
      await p.waitForFunction(
        () =>
          window.studioTest.getDocument()?.name === 'quebrado.json' &&
          !document.querySelector('dialog.operation-preview[open]'),
        null,
        { timeout: 60000 },
      );
      await p.waitForTimeout(300);
      const tools = [
        'Inventário completo · categorias e crafting',
        'Editor de Cenários Dinâmicos',
        'Cenário de jogador / HUD',
        'Depurar interações',
        'Rastrear origem da UI',
        'Verificar fidelidade do documento',
        'Contextos da UI / Screen Contents',
        'Ver no contexto',
        'Animação',
      ];
      for (const name of tools) {
        await p.evaluate(name => {
          for (const open of document.querySelectorAll('dialog[open]')) open.close();
          document.getElementById('toast').textContent = '';
          [...document.querySelectorAll('button')]
            .find(
              row =>
                !row.closest('dialog') &&
                (row.textContent.trim() === name || row.title === name || row.getAttribute('aria-label') === name),
            )
            .click();
        }, name);
        await p.waitForTimeout(150);
        const toast = await p.locator('#toast').textContent();
        assert.doesNotMatch(toast, rawError, name + ' mostrou erro cru');
      }
      assert.deepEqual(
        errors.filter(line => rawError.test(line.split('\n')[0])),
        [],
      );
    },
    async 'dica da aba recuperada acompanha o idioma'() {
      const { app, p } = await editedFile('dica', 'dica.json');
      await typeThenCrash(app, p);
      const again = await launch('dica');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      await again.p.evaluate(() => window.studioTest.settings.set('language', 'en'));
      await again.p.evaluate(() => window.studioTest.render());
      await again.p.waitForTimeout(400);
      const tip = await again.p.evaluate(() => document.querySelector('#tabs .tab.active').title);
      assert.match(tip, /Recovered draft/);
      assert.doesNotMatch(tip, /Rascunho/);
    },
  },
  'revisão da recuperação',
);
