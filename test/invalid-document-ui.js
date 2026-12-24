// Fluxo G: abrir arquivo inválido, entender o erro, corrigir e continuar (DADOS-07, UX-02, DES-23, UX-15).
//
//   node test/invalid-document-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, openFile, runCases, temp } from './unsaved-work-helpers.js';

const good = '{\n  "namespace": "t",\n  "main": { "type": "label", "text": "ok", "size": [100, 20] }\n}\n';
const invalid = {
  'quebrado.json': { text: good.slice(0, 40), line: 3 },
  'vazio.json': { text: '', line: 1, message: /vazio/ },
  'array.json': { text: '[1,2,3]', line: 1, message: /precisa ser um objeto/ },
  'numero.json': { text: '42', line: 1, message: /precisa ser um objeto/ },
  'nulo.json': { text: 'null', line: 1, message: /precisa ser um objeto/ },
  'string.json': { text: '"texto"', line: 1, message: /precisa ser um objeto/ },
  'binario.json': {
    text: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]),
    line: 1,
  },
  'virgula.json': { text: '{\n  "namespace": "t"\n  "main": {}\n}\n', line: 3, message: /vírgula/ },
  'crlf.json': { text: '{\r\n  "namespace": "t"\r\n  "main": {}\r\n}\r\n', line: 3, message: /vírgula/ },
};
const write = async (name, text) => {
  const file = path.join(temp, name);
  await fs.writeFile(file, text);
  return file;
};
const screen = p =>
  p.evaluate(() => {
    const test = window.studioTest,
      d = test.getDocument(),
      editor = test.editor.workspace?.editor;
    return {
      name: d.name,
      valid: d.valid,
      text: d.text,
      firstOffset: d.issues[0]?.offset,
      views: document.getElementById('views').className,
      caret: editor?.getModel()?.getOffsetAt(editor.getPosition()),
      focused: test.editor.hasFocus,
      status: document.getElementById('status').textContent,
      title: document.getElementById('diagnostic-title').textContent,
      issues: [...document.querySelectorAll('#issues button')].map(row => row.textContent),
      count: document.getElementById('problem-count')?.textContent,
      notice: document.getElementById('preview-message').textContent,
      noticeHidden: document.getElementById('preview-message').hidden,
      stats: document.getElementById('stats').textContent,
      toast: document.getElementById('toast').textContent,
      roots: [...document.getElementById('root').options].map(option => option.value),
      rootValue: document.getElementById('root').value,
      tree: document.querySelectorAll('#tree .node-row').length,
    };
  });
const settled = async p => {
  await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel(), null, { timeout: 60000 });
  await p.waitForTimeout(450);
};
const typeAtEnd = async (p, text) => {
  await p.evaluate(() => {
    const editor = window.studioTest.editor.workspace.editor,
      model = editor.getModel();
    editor.setPosition(model.getPositionAt(model.getValueLength()));
    editor.focus();
  });
  await p.keyboard.insertText(text);
  await p.waitForTimeout(700);
};

await runCases(
  {
    async 'abrir arquivo inválido vai para o Dividido com o cursor no primeiro erro'() {
      const { app, p, errors } = await launch('abrir');
      for (const [name, expected] of Object.entries(invalid)) {
        const file = await write(name, expected.text);
        await openFile(app, p, file);
        await settled(p);
        const state = await screen(p);
        const label = name + ': ' + JSON.stringify({ ...state, text: undefined });
        assert.equal(state.name, name);
        assert.equal(state.valid, false, label);
        assert.match(state.views, /\bsplit\b/, label);
        assert.equal(state.caret, state.firstOffset, label);
        assert.equal(state.focused, true, label);
        assert.match(state.status, new RegExp('JSON inválido na linha ' + expected.line), label);
        assert.doesNotMatch(state.status, /Pronto|undefined|Expected/, label);
        assert.equal(state.noticeHidden, false, label);
        assert.match(state.notice, new RegExp('JSON inválido na linha ' + expected.line), label);
        assert.doesNotMatch(state.notice, /Esta definição|Prévia anterior|undefined/, label);
        assert.match(state.stats, /sem prévia/, label);
        assert.match(state.issues[0], new RegExp('^● ' + expected.line + ':'), label);
        if (expected.message) assert.match(state.issues[0], expected.message, label);
        assert(
          state.issues.every(row => !/bem_vindo|dialog_background|58:52|Prévia estática/.test(row)),
          'diagnóstico de outro documento: ' + label,
        );
        assert.match(state.toast, /JSON inválido na linha|Prévia/, label);
        assert.doesNotMatch(state.toast, /Cannot read|TypeError|undefined/, label);
        assert.deepEqual(state.roots, [], label);
        assert.equal(state.tree, 0, label);
        // Redesenhar tudo com o documento sem dados não pode quebrar nem mover o cursor.
        await p.evaluate(() => window.studioTest.render());
        assert.equal((await screen(p)).caret, state.caret, label);
        await p.locator('#visual').click({ force: true });
      }
      assert.deepEqual(errors, []);
    },
    async 'documento aberto fora da caixa de preparo também cai no erro'() {
      const { p, errors } = await launch('direto');
      await p.evaluate(() => window.studioTest.addDocument({ name: 'direto.json', text: '{\n  "a": 1,\n' }));
      await settled(p);
      const state = await screen(p);
      assert.match(state.views, /\bsplit\b/);
      assert.equal(state.caret, state.firstOffset);
      assert.match(state.status, /JSON inválido na linha 3/);
      assert.deepEqual(errors, []);
    },
    async 'clicar no diagnóstico leva ao erro do próprio arquivo'() {
      const { app, p, errors } = await launch('clique');
      await openFile(app, p, await write('clique.json', invalid['virgula.json'].text));
      await settled(p);
      await p.locator('#visual').click({ force: true });
      await p.evaluate(() => {
        const editor = window.studioTest.editor.workspace.editor;
        editor.setPosition({ lineNumber: 1, column: 1 });
      });
      await p.locator('#issues button').first().click();
      await p.waitForTimeout(400);
      const state = await screen(p);
      assert.match(state.views, /\bsplit\b/);
      assert.equal(state.caret, state.firstOffset);
      assert.deepEqual(errors, []);
    },
    async 'corrigir no código traz prévia, raiz e árvore sem reabrir'() {
      const { app, p, errors } = await launch('corrigir');
      const file = await write('corrigir.json', good.slice(0, 50));
      await openFile(app, p, file);
      await settled(p);
      await typeAtEnd(p, good.slice(50));
      await p.waitForFunction(() => window.studioTest.getDocument().valid, null, { timeout: 5000 });
      await p.waitForTimeout(500);
      const state = await screen(p);
      assert.deepEqual(JSON.parse(state.text), JSON.parse(good));
      assert.deepEqual(state.roots, ['main']);
      assert.equal(state.rootValue, 'main');
      assert.equal(state.tree, 1);
      assert.equal(state.noticeHidden, true, state.notice);
      assert.doesNotMatch(state.status, /JSON inválido/);
      assert.match(state.stats, /JSON válido/);
      assert(
        state.issues.every(row => !row.startsWith('●')),
        state.issues.join('|'),
      );
      assert.equal(await p.locator('#namespace').textContent(), 't');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(500);
      assert.equal(await fs.readFile(file, 'utf8'), state.text);
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().dirty), false);
      assert.deepEqual(errors, []);
    },
    async 'edição visual segue pausada com explicação até corrigir'() {
      const { app, p } = await launch('pausada');
      await openFile(app, p, await write('pausada.json', good.slice(0, 50)));
      await settled(p);
      await p.locator('#visual').click({ force: true });
      await p.waitForTimeout(250);
      const state = await screen(p);
      assert.equal(state.noticeHidden, false);
      assert.match(state.notice, /JSON inválido na linha 3/);
      // Redesenhar não pode trazer de volta a mensagem de controles ausentes.
      await p.evaluate(() => window.studioTest.draw());
      assert.match(await p.locator('#preview-message').textContent(), /JSON inválido na linha 3/);
    },
    async 'aviso da prévia não fica escondido atrás das ferramentas'() {
      const { app, p } = await launch('visivel');
      await openFile(app, p, await write('visivel.json', good.slice(0, 50)));
      await settled(p);
      const overlap = await p.evaluate(() => {
        const notice = document.getElementById('preview-message').getBoundingClientRect(),
          view = document.getElementById('viewport').getBoundingClientRect(),
          covering = [...document.querySelectorAll('#preview-quick-tools,.canvas-label')].filter(item => {
            const box = item.getBoundingClientRect();
            return (
              box.width &&
              box.left < notice.right &&
              box.right > notice.left &&
              box.top < notice.bottom &&
              box.bottom > notice.top
            );
          });
        return {
          covering: covering.map(item => item.id || item.className),
          inside: notice.left >= view.left && notice.right <= view.right && notice.bottom <= view.bottom,
        };
      });
      assert.deepEqual(overlap.covering, []);
      assert.equal(overlap.inside, true);
    },
    async 'trocar de aba não move o cursor nem o modo'() {
      const { app, p, errors } = await launch('abas');
      const broken = await write('aba_quebrada.json', '{\n\n\n  "namespace": "t",\n  "x": 1,\n');
      await openFile(app, p, await write('aba_boa.json', good));
      await openFile(app, p, broken);
      await settled(p);
      await p.evaluate(() => {
        const editor = window.studioTest.editor.workspace.editor;
        editor.setPosition({ lineNumber: 2, column: 1 });
      });
      await p.locator('#visual').click({ force: true });
      const tab = name => p.locator('#tabs .tab', { hasText: name }).click();
      await tab('aba_boa.json');
      await p.waitForFunction(() => window.studioTest.getDocument().name === 'aba_boa.json');
      await p.waitForTimeout(300);
      let state = await screen(p);
      assert.deepEqual(state.roots, ['main']);
      assert.doesNotMatch(state.status, /JSON inválido/);
      assert.equal(state.noticeHidden, true);
      await tab('aba_quebrada.json');
      await p.waitForFunction(() => window.studioTest.getDocument().name === 'aba_quebrada.json');
      await p.waitForTimeout(300);
      state = await screen(p);
      assert.match(state.views, /\bvisual\b/, 'só a abertura muda o modo');
      assert.match(state.status, /JSON inválido na linha 6/);
      assert.match(state.notice, /JSON inválido na linha 6/);
      assert.match(state.issues[0], /^● 6:/);
      assert.deepEqual(errors, []);
    },
    async 'Ctrl+S em JSON inválido grava, avisa e o status não volta a Pronto'() {
      const { app, p, errors } = await launch('salvar');
      const file = await write('salvar.json', good);
      await openFile(app, p, file);
      await p.locator('#split').click({ force: true });
      await settled(p);
      await p.evaluate(() => {
        const editor = window.studioTest.editor.workspace.editor,
          model = editor.getModel();
        editor.setPosition(model.getPositionAt(model.getValue().indexOf('"main"')));
        editor.focus();
      });
      await p.keyboard.insertText('@@');
      await p.waitForTimeout(700);
      const caret = (await screen(p)).caret;
      await p.keyboard.press('Control+s');
      await p.waitForFunction(p => document.getElementById('toast').textContent.includes(p), 'Salvo em', {
        timeout: 5000,
      });
      await p.waitForTimeout(250);
      const state = await screen(p);
      assert.equal(await fs.readFile(file, 'utf8'), good.replace('"main"', '@@"main"'), 'D8: o texto é gravado');
      assert.match(state.toast, /Salvo em /);
      assert.match(state.toast, /JSON inválido na linha 3/);
      assert.match(state.toast, /jogo pode não carregar/);
      assert.match(state.status, /JSON inválido na linha 3/);
      assert.doesNotMatch(state.status, /Pronto/);
      assert.equal(state.noticeHidden, false);
      assert.equal(state.caret, caret, 'salvar não pode mover o cursor');
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().dirty), false);
      assert.match(state.issues[0], /^● 3:/);
      // Depois de qualquer redesenho o aviso continua lá.
      await p.evaluate(() => window.studioTest.render());
      assert.match(await p.locator('#status').textContent(), /JSON inválido na linha 3/);
      assert.deepEqual(errors, []);
    },
    async 'Salvar todos com vários inválidos lista os arquivos'() {
      const { app, p } = await launch('salvar-todos');
      const files = [await write('todos_a.json', good), await write('todos_b.json', good)];
      for (const file of files) {
        await openFile(app, p, file);
        await p.evaluate(() => {
          const test = window.studioTest,
            target = test.getDocument();
          target.setText(target.text + '}');
          test.render();
        });
      }
      await p.evaluate(() => document.getElementById('saveall').click());
      await p.waitForFunction(
        () => document.getElementById('toast').textContent.includes('Salvo, mas com JSON inválido'),
        null,
        { timeout: 5000 },
      );
      const toast = await p.locator('#toast').textContent();
      assert.match(toast, /todos_a\.json/);
      assert.match(toast, /todos_b\.json/);
      for (const file of files) assert.equal(await fs.readFile(file, 'utf8'), good + '}');
    },
    async 'definições do jogo inválidas também abrem no erro'() {
      const { app, p, errors } = await launch('especial');
      await openFile(app, p, await write('_ui_defs.json', '{\n  "ui_defs": [\n'));
      await settled(p);
      const state = await screen(p);
      assert.match(state.views, /\bsplit\b/);
      assert.equal(state.caret, state.firstOffset);
      assert.match(state.status, /JSON inválido na linha 3/);
      assert.deepEqual(errors, []);
    },
    async 'avisos saem em inglês quando a interface está em inglês'() {
      const { app, p, errors } = await launch('ingles');
      await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
      await p.waitForTimeout(300);
      await openFile(app, p, await write('english.json', '{\n  "namespace": "t",\n'));
      await settled(p);
      await p.waitForTimeout(400);
      const state = await screen(p);
      assert.match(state.status, /^Visual editing paused · Invalid JSON on line 3, column 1 · Expected a quoted/);
      assert.match(state.notice, /^Invalid JSON on line 3: Expected a quoted property name\. Check the quotes/);
      assert.match(state.toast, /^Invalid JSON on line 3/);
      // Sem edição não há o que gravar: Ctrl+S em aba limpa responde Nada para salvar.
      await typeAtEnd(p, ' ');
      await p.keyboard.press('Control+s');
      await p.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Saved to'), null, {
        timeout: 5000,
      });
      assert.match(await p.locator('#toast').textContent(), /english\.json · Invalid JSON on line 3: the file was saved/);
      assert.deepEqual(errors, []);
    },
  },
  'abrir, corrigir e salvar JSON inválido',
);
