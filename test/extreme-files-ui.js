// Arquivos que a prévia não acompanha abrem no código com explicação, sem erro cru (DADOS-29).
//
//   node test/extreme-files-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, openFile, runCases, stubOpen, temp } from './unsaved-work-helpers.js';

const write = async (name, text) => {
  const file = path.join(temp, name);
  await fs.writeFile(file, text);
  return file;
};
const arrays = depth =>
  '{"namespace":"d","main":{"type":"panel","x":' + '['.repeat(depth) + ']'.repeat(depth) + '}}';
const controls = depth =>
  '{"namespace":"d","main":' +
  '{"type":"panel","controls":[{"a":'.repeat(depth) +
  '{"type":"panel"}' +
  '}]}'.repeat(depth) +
  '}';
const rows = count => {
  const lines = [];
  for (let i = 0; i < count; i++)
    lines.push(
      `  "c${i}": { "type": "label", "text": "linha ${i}", "size": [100, 20], "offset": [${i % 300}, ${i % 200}], "layer": ${i % 10} }`,
    );
  return '{\n  "namespace": "big",\n' + lines.join(',\n') + '\n}\n';
};
const rawError = /RangeError|Maximum call stack|Invalid string|TypeError|Cannot read/;
const open = async (app, p, file, timeout = 120000) => {
  const started = Date.now();
  await openFile(app, p, file).catch(error => {
    throw Error('não abriu em ' + timeout + ' ms: ' + error.message);
  });
  return Date.now() - started;
};
const screen = p =>
  p.evaluate(() => {
    const test = window.studioTest,
      d = test.getDocument();
    return {
      name: d.name,
      valid: d.valid,
      size: d.text.length,
      views: document.getElementById('views').className,
      status: document.getElementById('status').textContent,
      toast: document.getElementById('toast').textContent,
      issues: [...document.querySelectorAll('#issues button')].map(row => row.textContent),
      tree: document.querySelectorAll('#tree .node-row').length,
      dialogs: [...document.querySelectorAll('dialog[open]')].map(dialog => dialog.className),
    };
  });
const assertCodeOnly = (state, pattern, label) => {
  assert.equal(state.valid, false, label);
  assert.match(state.views, /\bcode\b/, label);
  assert.match(state.status, pattern, label);
  assert.match(state.toast, pattern, label);
  assert.match(state.issues[0], pattern, label);
  assert.doesNotMatch(state.status + state.toast + state.issues.join(), rawError, label);
  assert.equal(state.tree, 0, label);
  assert.deepEqual(state.dialogs, [], label);
};

await runCases(
  {
    async 'níveis demais abrem só no código, com explicação e sem travar'() {
      const { app, p, errors } = await launch('fundo');
      for (const [name, text] of [
        ['nivel_300.json', arrays(300)],
        ['nivel_2k.json', arrays(2000)],
        ['nivel_20k.json', arrays(20000)],
        ['nivel_200k.json', arrays(200000)],
        ['controles_500.json', controls(500)],
        ['controles_3k.json', controls(3000)],
      ]) {
        const started = Date.now();
        await open(app, p, await write(name, text));
        const elapsed = Date.now() - started,
          state = await screen(p);
        assert.equal(state.name, name);
        assertCodeOnly(state, /mais de 256 níveis/, name + ' ' + JSON.stringify(state));
        assert(elapsed < 15000, name + ' levou ' + elapsed + ' ms');
      }
      // O renderer continua vivo e o Monaco mostra o texto.
      await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel(), null, { timeout: 60000 });
      await p.waitForTimeout(800);
      assert.equal(
        await p.evaluate(() => window.studioTest.editor.workspace.editor.getValue() === window.studioTest.getDocument().text),
        true,
      );
      assert.deepEqual(errors, []);
    },
    async 'o texto fica intacto, dá para salvar e corrigir no código'() {
      const { app, p, errors } = await launch('corrigir');
      const original = arrays(3000),
        file = await write('corrigir.json', original);
      await open(app, p, file);
      await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel(), null, { timeout: 60000 });
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(400);
      assert.equal(await fs.readFile(file, 'utf8'), original);
      // Digitar, pedir sugestão e passar o ponteiro não podem cair no leitor recursivo.
      await p.evaluate(() => window.studioTest.editor.workspace.editor.setPosition({ lineNumber: 1, column: 60 }));
      await p.keyboard.type('"a', { delay: 40 });
      await p.keyboard.press('Control+Space');
      await p.waitForTimeout(300);
      await p.keyboard.press('Escape');
      await p.evaluate(() => window.studioTest.editor.workspace.editor.trigger('teste', 'editor.action.showHover', {}));
      await p.keyboard.press('Control+z');
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), original);
      const fixed = '{"namespace":"d","main":{"type":"label","text":"ok","size":[100,20]}}';
      await p.evaluate(fixed => {
        const editor = window.studioTest.editor.workspace.editor;
        editor.getModel().pushEditOperations(
          [],
          [{ range: editor.getModel().getFullModelRange(), text: fixed }],
          () => null,
        );
      }, fixed);
      await p.waitForFunction(() => window.studioTest.getDocument().valid, null, { timeout: 8000 });
      await p.waitForTimeout(700);
      const state = await screen(p);
      assert.equal(state.tree, 1);
      assert.doesNotMatch(state.status, /níveis/);
      assert.deepEqual(await p.evaluate(() => [...document.getElementById('root').options].map(o => o.value)), ['main']);
      await p.evaluate(() => window.studioTest.getDocument().undo());
      await p.evaluate(() => window.studioTest.render());
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), original);
      assert.match((await screen(p)).status, /mais de 256 níveis/);
      assert.deepEqual(errors, []);
    },
    async 'no limite de níveis ainda abre com prévia, sem travar o preparo'() {
      const { app, p, errors } = await launch('limite');
      await open(app, p, await write('dentro.json', arrays(254)));
      assert.equal((await screen(p)).valid, true);
      await open(app, p, await write('controles.json', controls(80)));
      const state = await screen(p);
      assert.equal(state.valid, true);
      assert.equal(state.tree, 81);
      assert.deepEqual(state.dialogs, []);
      assert.deepEqual(errors, []);
    },
    async 'arquivo enorme abre só no código e salvar sem editar não muda nada'() {
      const { app, p, errors } = await launch('enorme');
      const text = rows(250000),
        file = await write('enorme.json', text);
      assert(text.length > 26000000);
      const elapsed = await open(app, p, file);
      const state = await screen(p);
      assertCodeOnly(state, /grande demais para a prévia/, JSON.stringify(state));
      assert.equal(state.size, text.length);
      assert(elapsed < 45000, 'abrir levou ' + elapsed + ' ms');
      await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel(), null, { timeout: 60000 });
      await p.waitForTimeout(500);
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(800);
      assert.equal((await fs.stat(file)).size, text.length);
      assert.deepEqual(errors, []);
    },
    async 'elementos demais abrem só no código, sem multiplicar a memória'() {
      const { app, p, errors } = await launch('objetos');
      const roots = Array.from({ length: 60000 }, (_, i) => '"c' + i + '":{"type":"panel"}').join(','),
        elapsed = await open(app, p, await write('objetos.json', '{"namespace":"d",' + roots + '}')),
        state = await screen(p);
      assertCodeOnly(state, /passa de 50 mil objetos/, JSON.stringify(state));
      assert(elapsed < 15000, 'abrir levou ' + elapsed + ' ms');
      const megabytes = await app.evaluate(({ app }) =>
        Math.round(
          app
            .getAppMetrics()
            .filter(row => row.type === 'Tab')
            .reduce((sum, row) => sum + row.memory.peakWorkingSetSize, 0) / 1024,
        ),
      );
      assert(megabytes < 1500, 'o renderer chegou a ' + megabytes + ' MB');
      assert.deepEqual(errors, []);
    },
    async 'listas maiores que uma chamada de função aceita abrem com prévia'() {
      const { app, p, errors } = await launch('listas');
      for (const [name, text] of [
        ['lista.json', '{"namespace":"d","main":{"type":"panel","x":[' + '1,'.repeat(200000) + '1]}}'],
        ['variaveis.json', '{"namespace":"d","$v":"a","main":{"type":"panel","$a":[' + '"$v",'.repeat(200000) + '"$v"]}}'],
      ]) {
        await open(app, p, await write(name, text));
        const state = await screen(p);
        assert.equal(state.valid, true, name);
        assert.doesNotMatch(state.toast + state.status, rawError, JSON.stringify(state));
        assert.match(state.status, /^Pronto/, name);
        assert.deepEqual(errors, [], name);
      }
    },
    async 'arquivo além do que dá para abrir explica e deixa tudo como estava'() {
      const { app, p, errors } = await launch('recusado');
      const file = path.join(temp, 'recusado.json'),
        handle = await fs.open(file, 'w');
      await handle.truncate(129 * 1024 * 1024);
      await handle.close();
      await stubOpen(app, [file]);
      await p.locator('#open').click({ force: true });
      await p.waitForFunction(
        () => document.getElementById('toast').textContent.includes('grande demais para abrir'),
        null,
        { timeout: 15000 },
      );
      const state = await screen(p);
      assert.equal(state.name, 'bem_vindo.json');
      assert.match(state.toast, /passa de 128 MB\. Ele não foi alterado\./);
      assert.deepEqual(state.dialogs, []);
      assert.doesNotMatch(errors.join(), rawError);
      assert.equal((await fs.stat(file)).size, 129 * 1024 * 1024);
    },
    async 'lixo com milhões de erros abre em segundos'() {
      const { app, p, errors } = await launch('lixo');
      const noise = Buffer.alloc(6000000);
      for (let i = 0; i < noise.length; i++) noise[i] = ((i * 2654435761) >>> 7) & 255;
      for (const [name, text] of [
        ['virgulas.json', ','.repeat(6000000)],
        ['linhas.json', 'x\n'.repeat(3000000)],
        ['ruido.json', noise],
      ]) {
        const elapsed = await open(app, p, await write(name, text)),
          state = await screen(p);
        assert.equal(state.valid, false, name);
        assert.doesNotMatch(state.toast + state.status, rawError, name);
        assert(elapsed < 20000, name + ' levou ' + elapsed + ' ms');
      }
      assert.deepEqual(errors, []);
    },
  },
  'arquivos extremos',
);
