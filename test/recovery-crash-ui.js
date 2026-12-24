// Queda real do aplicativo logo depois da edição: o rascunho precisa estar no disco e voltar
// ao lugar certo (UX-04, DADOS-18, BIB-25).
//
//   node test/recovery-crash-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  crash,
  dialog,
  editedFile,
  pressSave,
  restoreAll,
  status,
  tabs,
  typeThenCrash,
} from './recovery-crash-helpers.js';
import {
  documentState,
  draftFiles,
  focusCode,
  launch,
  openFile,
  runCases,
  saves,
  screen,
  stubBox,
  stubSave,
  temp,
  uiFile,
} from './unsaved-work-helpers.js';

await runCases(
  {
    async 'queda logo depois da edição guarda o rascunho com o caminho original'() {
      const { file, app, p } = await editedFile('queda', 'queda.json');
      const original = await fs.readFile(file, 'utf8');
      await typeThenCrash(app, p);
      assert.equal(await fs.readFile(file, 'utf8'), original, 'a queda mexeu no arquivo');
      const stored = JSON.parse(
        await fs.readFile(path.join(temp, 'queda', 'recovery', (await draftFiles('queda'))[0]), 'utf8'),
      );
      assert.equal(stored.path, file);
      assert.equal(stored.name, 'queda.json');
      assert.match(stored.text, /Antesx/);
      assert.equal(stored.saved, original);
      assert(Date.now() - new Date(stored.time).getTime() < 120000, 'hora do rascunho errada');

      const again = await launch('queda');
      await dialog(again.p).waitFor();
      const shown = await dialog(again.p).textContent();
      assert.match(shown, /queda\.json/);
      assert(shown.includes(file), 'a caixa não mostra o arquivo de origem');
      assert.match(shown, /Reabre no arquivo original/);
      await restoreAll(again.p);
      const state = await again.p.evaluate(() => {
        const d = window.studioTest.getDocument();
        return { name: d.name, path: d.path, dirty: d.dirty, text: d.text, title: document.title };
      });
      assert.equal(state.name, 'queda.json');
      assert.equal(state.path, file);
      assert.equal(state.dirty, true);
      assert.match(state.text, /Antesx/);
      assert.match(state.title, /● queda\.json/);
      assert.deepEqual(await tabs(again.p), ['bem_vindo.json', '● queda.json · recuperado']);

      await stubSave(again.app, null);
      await pressSave(again.p);
      assert.deepEqual(await saves(again.app), [], 'salvar pediu destino para um arquivo que existe');
      assert.match(await fs.readFile(file, 'utf8'), /Antesx/, 'Ctrl+S não gravou no arquivo original');
      assert.deepEqual(await tabs(again.p), ['bem_vindo.json', 'queda.json']);
      await again.p.waitForFunction(() => window.studioTest.recoveryWriter.state.phase === 'empty');
      assert.deepEqual(await draftFiles('queda'), [], 'o rascunho sobrou depois de salvar');
    },
    async 'digitação contínua não adia o rascunho'() {
      const { app, p } = await editedFile('digitando', 'digitando.json');
      await focusCode(p, '"Antes');
      await p.waitForTimeout(350);
      const typed = 'abcdefghijklmnopqrstuvwxyz'.repeat(2);
      await p.keyboard.type(typed, { delay: 45 });
      await crash(app);
      const again = await launch('digitando');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      const { text } = await documentState(again.p);
      const kept = /Antes([a-z]*)/.exec(text)[1];
      assert(typed.startsWith(kept), 'texto recuperado diferente do digitado: ' + kept);
      assert(kept.length >= typed.length - 20, 'perdeu demais: ficou ' + kept.length + ' de ' + typed.length);
    },
    async 'arquivo mudado depois da queda não é sobrescrito'() {
      const { file, app, p } = await editedFile('conflito', 'conflito.json');
      await typeThenCrash(app, p);
      const external = JSON.stringify({ namespace: 'fora', main: { type: 'panel' } }, null, 2);
      await fs.writeFile(file, external);
      const again = await launch('conflito');
      await dialog(again.p).waitFor();
      assert.match(await dialog(again.p).textContent(), /mudou depois deste rascunho/);
      await restoreAll(again.p);
      assert.equal(await again.p.evaluate(() => window.studioTest.getDocument().path), file);
      await stubSave(again.app, null);
      await pressSave(again.p);
      // D2: o salvamento para e a pessoa escolhe.
      const conflict = again.p.getByRole('dialog', { name: 'Arquivo alterado fora do editor', exact: true });
      await conflict.waitFor({ timeout: 20000 });
      // O diálogo completo de D2, não o aviso curto que mandava exportar uma cópia.
      for (const label of ['Recarregar do disco', 'Sobrescrever', 'Exportar cópia', 'Cancelar'])
        assert.equal(await conflict.getByRole('button', { name: label, exact: true }).count(), 1, label);
      assert.equal(await fs.readFile(file, 'utf8'), external, 'gravou por cima da mudança externa');
      await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await conflict.waitFor({ state: 'hidden' });
      assert.equal(await fs.readFile(file, 'utf8'), external, 'Cancelar gravou por cima da mudança externa');
      assert.equal((await documentState(again.p)).dirty, true);
      await again.p.waitForTimeout(500);
      assert.equal((await draftFiles('conflito')).length, 1, 'o rascunho sumiu sem ter sido salvo');
    },
    async 'arquivo apagado depois da queda pede destino a partir do caminho original'() {
      const { file, app, p } = await editedFile('apagado', 'apagado.json');
      await typeThenCrash(app, p);
      await fs.rm(file);
      const again = await launch('apagado');
      await dialog(again.p).waitFor();
      assert.match(await dialog(again.p).textContent(), /não foi encontrado/);
      await restoreAll(again.p);
      assert.equal(await again.p.evaluate(() => window.studioTest.getDocument().path), null);
      await stubSave(again.app, file);
      await pressSave(again.p);
      assert.equal((await saves(again.app))[0].defaultPath, file);
      assert.match(await fs.readFile(file, 'utf8'), /Antesx/);
      assert.equal((await documentState(again.p)).dirty, false);
    },
    async 'documento sem arquivo volta com o nome e salvar sugere esse nome'() {
      const { app, p } = await launch('sem-arquivo');
      await p.evaluate(() => {
        const test = window.studioTest;
        test.addDocument({ name: 'meu_painel.json', text: '{"namespace":"n","main":{"type":"panel"}}' });
        test.getDocument().saved = '';
        test.getDocument().setText(test.getDocument().text + ' ');
      });
      await p.waitForTimeout(500);
      await crash(app);
      const again = await launch('sem-arquivo');
      await dialog(again.p).waitFor();
      assert.match(await dialog(again.p).textContent(), /ainda não tinha arquivo/);
      await restoreAll(again.p);
      assert.deepEqual(await tabs(again.p), ['bem_vindo.json', '● meu_painel.json · recuperado']);
      await stubSave(again.app, null);
      await pressSave(again.p);
      assert.match((await saves(again.app))[0].defaultPath, /meu_painel\.json$/);
    },
    async 'nome não ganha prefixo a cada reinício'() {
      let { app, p } = await editedFile('reinicios', 'reinicios.json');
      await typeThenCrash(app, p);
      for (let round = 0; round < 2; round++) {
        ({ app, p } = await launch('reinicios'));
        await dialog(p).waitFor();
        assert.match(await dialog(p).textContent(), /reinicios\.json/);
        await restoreAll(p);
        assert.deepEqual(await tabs(p), ['bem_vindo.json', '● reinicios.json · recuperado']);
        await p.evaluate(() => document.querySelector('#code').click());
        await typeThenCrash(app, p);
        assert.equal((await draftFiles('reinicios')).length, 1, 'o mesmo rascunho virou dois arquivos');
      }
    },
    async 'Decidir depois guarda e Descartar apaga'() {
      const { app, p } = await editedFile('depois', 'depois.json');
      await typeThenCrash(app, p);
      const later = await launch('depois');
      await dialog(later.p).waitFor();
      await dialog(later.p).getByRole('button', { name: 'Decidir depois', exact: true }).click();
      await dialog(later.p).waitFor({ state: 'detached' });
      assert.deepEqual(await tabs(later.p), ['bem_vindo.json']);
      const other = await uiFile('outro.json', screen);
      await openFile(later.app, later.p, other);
      await focusCode(later.p, '"Antes');
      await later.p.waitForTimeout(350);
      await later.p.keyboard.type('y');
      await later.p.waitForTimeout(500);
      assert.equal((await draftFiles('depois')).length, 2);
      await stubBox(later.app, 1);
      const closed = later.p.waitForEvent('close', { timeout: 8000 });
      await later.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await closed;
      assert.equal((await draftFiles('depois')).length, 1, 'Descartar e fechar levou o rascunho adiado');

      const decide = await launch('depois');
      await dialog(decide.p).waitFor();
      assert.match(await dialog(decide.p).textContent(), /depois\.json/);
      decide.p.once('dialog', box => box.accept());
      await dialog(decide.p).getByRole('button', { name: 'Descartar rascunho depois.json' }).click();
      await dialog(decide.p).waitFor({ state: 'detached' });
      assert.deepEqual(await draftFiles('depois'), []);
      assert.deepEqual(await tabs(decide.p), ['bem_vindo.json']);
    },
    async 'JSON inválido volta como estava e não vira Pronto'() {
      const { file, app, p } = await editedFile('invalido', 'invalido.json');
      await focusCode(p, '"namespace"');
      await p.waitForTimeout(350);
      await p.keyboard.type(' quebrado');
      await p.waitForTimeout(400);
      await crash(app);
      const again = await launch('invalido');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      const state = await again.p.evaluate(() => {
        const d = window.studioTest.getDocument();
        return { path: d.path, valid: d.valid, dirty: d.dirty, text: d.text };
      });
      assert.equal(state.path, file);
      assert.equal(state.valid, false);
      assert.equal(state.dirty, true);
      assert.match(state.text, /"namespace" quebrado/);
      assert.match(await status(again.p), /JSON inválido/);
      assert.deepEqual(again.errors, []);
    },
    async 'rascunho de um arquivo que já tem aba alterada não rouba a ligação'() {
      const { file, app, p } = await editedFile('dois', 'dois.json');
      await typeThenCrash(app, p);
      const later = await launch('dois');
      await dialog(later.p).waitFor();
      await dialog(later.p).getByRole('button', { name: 'Decidir depois', exact: true }).click();
      await openFile(later.app, later.p, file);
      await focusCode(later.p, '"Antes');
      await later.p.waitForTimeout(350);
      await later.p.keyboard.type('y');
      await later.p.waitForTimeout(400);
      await crash(later.app);
      assert.equal((await draftFiles('dois')).length, 2);
      const again = await launch('dois');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      const open = await again.p.evaluate(() =>
        window.studioTest
          .unsavedWork()
          .documents.map(d => ({ name: d.name, path: d.path, origin: d.recoveredPath })),
      );
      assert.deepEqual(open, [
        { name: 'dois.json', path: file, origin: null },
        { name: 'dois.json', path: null, origin: file },
      ]);
    },
    async 'rascunho igual ao arquivo não incomoda ao abrir'() {
      const { file, app, p } = await editedFile('igual', 'igual.json');
      await typeThenCrash(app, p);
      const [name] = await draftFiles('igual');
      const stored = JSON.parse(await fs.readFile(path.join(temp, 'igual', 'recovery', name), 'utf8'));
      await fs.writeFile(file, stored.text);
      const again = await launch('igual');
      await again.p.waitForTimeout(1000);
      assert.equal(await dialog(again.p).count(), 0);
      assert.deepEqual(await draftFiles('igual'), []);
    },
  },
  'queda real',
);
