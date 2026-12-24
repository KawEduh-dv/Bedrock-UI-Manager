// Valor digitado no Inspector sem sair do campo: Ctrl+S e fechar confirmam antes (LAC-04).
//
//   node test/inspector-pending-edit-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  boxes,
  documentState,
  launch,
  openFile,
  requestClose,
  runCases,
  screen,
  selectControl,
  stubBox,
  stubSave,
  typeInField,
  uiFile,
} from './unsaved-work-helpers.js';

const domErrors = errors => errors.filter(line => /replaceChildren|NotFoundError/.test(line));
const controls = text => JSON.parse(text).main.controls;
async function openAdvanced(p) {
  await p.getByRole('button', { name: 'Abrir editor avançado em janela separada', exact: true }).click();
  const dialog = p.locator('dialog[aria-label="Editor avançado do controle"]');
  await dialog.waitFor();
  return dialog;
}

await runCases(
  {
    async 'Ctrl+S com campo do Inspector em edição grava o valor'() {
      const file = await uiFile('ctrl-s.json', screen);
      const { app, p, errors } = await launch('ctrl-s');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '33');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      const disk = async () => controls(await fs.readFile(file, 'utf8'));
      assert.deepEqual((await disk())[0].t.offset, [33, 20]);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(
        await p.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'offset X',
        'o campo perdeu o foco',
      );
      await selectControl(p, 'lab');
      await typeInField(p, p.locator('#inspector [data-property="text"] input').first(), 'Depois');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      assert.equal((await disk())[1].lab.text, 'Depois');
      assert.equal((await documentState(p)).dirty, false);
      assert.deepEqual(domErrors(errors), []);
      assert.doesNotMatch(await p.locator('#toast').innerText(), /replaceChildren|Failed to execute/);
    },
    async 'Salvar como com campo do Inspector em edição leva o valor para o arquivo novo'() {
      const file = await uiFile('como.json', screen),
        target = file.replace('como.json', 'como-novo.json');
      const { app, p } = await launch('salvar-como');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '33');
      await stubSave(app, target);
      await p.keyboard.press('Control+Shift+s');
      await p.waitForTimeout(600);
      assert.deepEqual(controls(await fs.readFile(target, 'utf8'))[0].t.offset, [33, 20]);
      assert.equal((await documentState(p)).dirty, false);
    },
    async 'Ctrl+S com valor recusado avisa e não finge que salvou'() {
      const file = await uiFile('recusado.json', {
        ...screen,
        main: { ...screen.main, controls: [{ t: { ...screen.main.controls[0].t, alpha: 0.5 } }] },
      });
      const { app, p } = await launch('recusado');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('Propriedade alpha', { exact: true }).first(), '7');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(500);
      assert.match(await p.locator('#toast').innerText(), /fora da faixa/i);
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().inspector), true);
      assert.equal(
        await p.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'Propriedade alpha',
        'o campo com erro perdeu o foco',
      );
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      const [box] = await boxes(app);
      assert.match(box.detail, /ainda não foi aplicado/);
      await stubBox(app, 0);
      assert.equal(await requestClose(app, p), false, 'Salvar e fechar perdeu o valor recusado');
      assert.equal(controls(await fs.readFile(file, 'utf8'))[0].t.alpha, 0.5);
    },
    async 'fechar com campo em edição confirma o valor e pergunta'() {
      const file = await uiFile('fechar-campo.json', screen);
      const { app, p } = await launch('fechar-campo');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await stubBox(app, 2);
      await typeInField(p, p.getByLabel('offset Y', { exact: true }).first(), '77');
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      assert.equal((await boxes(app)).length, 1);
      assert.deepEqual(controls((await documentState(p)).text)[0].t.offset, [10, 77]);
      await stubBox(app, 0);
      const closed = p.waitForEvent('close', { timeout: 5000 });
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await closed;
      assert.deepEqual(controls(await fs.readFile(file, 'utf8'))[0].t.offset, [10, 77]);
    },
    async 'digitar e voltar ao valor original não pede confirmação'() {
      const file = await uiFile('campo-igual.json', screen);
      const { app, p } = await launch('campo-igual');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await stubBox(app, 2);
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '10');
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'buscar no Inspector não conta como trabalho'() {
      const file = await uiFile('busca.json', screen);
      const { app, p } = await launch('busca');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await stubBox(app, 2);
      await p.locator('#inspector-search').click();
      await p.keyboard.type('offset');
      assert.equal(await requestClose(app, p, 3000), true, 'a janela não fechou');
    },
    async 'redesenhar com campo em edição confirma sem exceção e mantém o foco'() {
      const file = await uiFile('redesenhar.json', screen);
      const { app, p, errors } = await launch('redesenhar');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '44');
      const thrown = await p.evaluate(() => {
        try {
          window.studioTest.render();
          return null;
        } catch (error) {
          return error.message;
        }
      });
      assert.equal(thrown, null);
      assert.deepEqual(controls((await documentState(p)).text)[0].t.offset, [44, 20]);
      assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'offset X');
      assert.equal(await p.getByLabel('offset X', { exact: true }).first().inputValue(), '44');
      assert.deepEqual(domErrors(errors), []);
    },
    async 'selecionar outro controle com campo em edição grava no controle certo'() {
      const file = await uiFile('outro-controle.json', screen);
      const { app, p, errors } = await launch('outro-controle');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '55');
      await selectControl(p, 'lab');
      const [image, label] = controls((await documentState(p)).text);
      assert.deepEqual(image.t.offset, [55, 20]);
      assert.deepEqual(label.lab.offset, [10, 100]);
      assert.equal(await p.getByLabel('offset X', { exact: true }).first().inputValue(), '10');
      assert.deepEqual(domErrors(errors), []);
    },
    async 'abrir outro arquivo com campo em edição não grava no arquivo novo'() {
      const file = await uiFile('primeiro.json', screen);
      const { app, p, errors } = await launch('outro-arquivo');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await typeInField(p, p.getByLabel('offset X', { exact: true }).first(), '66');
      const novo = JSON.stringify(screen, null, 2);
      await p.evaluate(
        text => window.studioTest.addDocument({ name: 'segundo.json', text }),
        novo,
      );
      await p.waitForTimeout(250);
      const state = await documentState(p);
      assert.equal(state.name, 'segundo.json');
      assert.equal(state.text, novo, 'o valor foi parar no arquivo novo');
      const first = await p.evaluate(() =>
        [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent),
      );
      assert.deepEqual(first.slice(-2), ['● primeiro.json', 'segundo.json']);
      assert.deepEqual(domErrors(errors), []);
    },
    async 'Ctrl+S com campo do painel de animação em edição grava o valor'() {
      const file = await uiFile('animacao.json', screen);
      const { app, p, errors } = await launch('animacao');
      await openFile(app, p, file);
      await selectControl(p, 't');
      await p.evaluate(() => window.studioTest.animationTools.open());
      await p.waitForTimeout(400);
      await p.evaluate(() => {
        const tools = window.studioTest.animationTools;
        tools.mode.value = 'base';
        tools.inspectorTab = 'control';
        tools.renderInspector();
      });
      await p.evaluate(() =>
        document.querySelectorAll('#animation-keyframe-inspector details').forEach(group => (group.open = true)),
      );
      const field = p.locator('#animation-keyframe-inspector').getByLabel('offset X', { exact: true }).first();
      await typeInField(p, field, '21');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      assert.deepEqual(controls(await fs.readFile(file, 'utf8'))[0].t.offset, [21, 20]);
      assert.deepEqual(domErrors(errors), []);
    },
    async 'Ctrl+S com texto do label digitado aplica e grava'() {
      const file = await uiFile('label.json', screen);
      const { app, p } = await launch('label');
      await openFile(app, p, file);
      await selectControl(p, 'lab');
      await typeInField(p, p.getByLabel('Texto do label', { exact: true }), 'Novo texto');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      assert.equal(controls(await fs.readFile(file, 'utf8'))[1].lab.text, 'Novo texto');
      assert.equal((await documentState(p)).dirty, false);
    },
    async 'texto do label não aplicado pergunta ao fechar e Salvar e fechar aplica'() {
      const file = await uiFile('label-fechar.json', screen);
      const { app, p } = await launch('label-fechar');
      await openFile(app, p, file);
      await selectControl(p, 'lab');
      await typeInField(p, p.getByLabel('Texto do label', { exact: true }), 'Fechando');
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      const [box] = await boxes(app);
      assert.match(box.detail, /ainda não foi aplicado/);
      assert.equal(controls((await documentState(p)).text)[1].lab.text, 'Antes');
      await stubBox(app, 0);
      const closed = p.waitForEvent('close', { timeout: 5000 });
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await closed;
      assert.equal(controls(await fs.readFile(file, 'utf8'))[1].lab.text, 'Fechando');
    },
    async 'mudar de controle não aplica sozinho o texto do label'() {
      const file = await uiFile('label-outro.json', screen);
      const { app, p } = await launch('label-outro');
      await openFile(app, p, file);
      await selectControl(p, 'lab');
      await typeInField(p, p.getByLabel('Texto do label', { exact: true }), 'Rascunho');
      await selectControl(p, 't');
      assert.equal(controls((await documentState(p)).text)[1].lab.text, 'Antes');
      assert.equal((await documentState(p)).dirty, false);
    },
    async 'Ctrl+S com objeto JSON do editor avançado em edição aplica e grava'() {
      const file = await uiFile('avancado.json', screen);
      const { app, p, errors } = await launch('avancado');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const raw = (await openAdvanced(p)).getByLabel('Objeto JSON do controle', { exact: true });
      await raw.fill(JSON.stringify({ ...JSON.parse(await raw.inputValue()), alpha: 0.25 }, null, 2));
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      assert.equal(controls(await fs.readFile(file, 'utf8'))[0].t.alpha, 0.25);
      assert.equal((await documentState(p)).dirty, false);
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().any), false);
      assert.deepEqual(domErrors(errors), []);
    },
    async 'JSON inválido no editor avançado avisa, não salva e pergunta ao fechar'() {
      const file = await uiFile('avancado-invalido.json', screen);
      const { app, p } = await launch('avancado-invalido');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const before = await fs.readFile(file, 'utf8');
      await (await openAdvanced(p)).getByLabel('Objeto JSON do controle', { exact: true }).fill('{ alpha: ');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(400);
      assert.match(await p.locator('#toast').innerText(), /não é um JSON válido/);
      assert.equal(await fs.readFile(file, 'utf8'), before);
      await stubBox(app, 2);
      assert.equal(await requestClose(app, p), false, 'a janela fechou sem perguntar');
      const [box] = await boxes(app);
      assert.match(box.detail, /ainda não foi aplicado/);
    },
    async 'Aplicar objeto JSON tira o valor de pendente com a janela aberta'() {
      const file = await uiFile('avancado-aplicar.json', screen);
      const { app, p } = await launch('avancado-aplicar');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const dialog = await openAdvanced(p),
        raw = dialog.getByLabel('Objeto JSON do controle', { exact: true });
      await raw.fill(JSON.stringify({ ...JSON.parse(await raw.inputValue()), alpha: 0.5 }, null, 2));
      await dialog.getByRole('button', { name: 'Aplicar objeto JSON', exact: true }).click();
      await p.waitForTimeout(250);
      assert.equal(controls((await documentState(p)).text)[0].t.alpha, 0.5);
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().inspector), false);
    },
    async 'campo que só aplica com Ctrl+Enter também confirma ao salvar'() {
      const file = await uiFile('avancado-campo.json', {
        ...screen,
        main: {
          ...screen.main,
          controls: [{ t: { ...screen.main.controls[0].t, bindings: [{ binding_name: '#a' }] } }],
        },
      });
      const { app, p } = await launch('avancado-campo');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const bindings = (await openAdvanced(p)).getByLabel('bindings', { exact: true });
      await bindings.fill('[{ "binding_name": "#b" }]');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(600);
      assert.equal(controls(await fs.readFile(file, 'utf8'))[0].t.bindings[0].binding_name, '#b');
      assert.equal((await documentState(p)).dirty, false);
      await bindings.fill('[{ "binding_name": "#c" }]');
      await bindings.press('Control+Enter');
      await p.waitForTimeout(250);
      assert.equal(controls((await documentState(p)).text)[0].t.bindings[0].binding_name, '#c');
      assert.equal(await p.evaluate(() => window.studioTest.unsavedWork().inspector), false);
    },
  },
  'edição pendente do Inspector',
);
