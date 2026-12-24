// Interface geral, etapa 2 da frente ux:
// UX-11: Desfazer, Refazer e Novo com nome de verdade, sem glifo repetido, e o atalho ao lado do item.
// UX-16: a barra de status sai de "Preparando recursos visíveis…" ao entrar no In Game, e a cor segue
//        a gravidade, com contraste legível nos dois temas.
// UX-17: botão direito na aba abre um menu e não fecha; o X e Ctrl+W fecham e perguntam se houver
//        alteração; Arquivo > Fechar aba existe.
// UX-22: Salvar todos sem nada a salvar responde.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-interface-geral-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
// Cada etapa roda mesmo se a anterior falhar; a falha aparece no fim, com o nome da etapa.
const failures = [];
const step = async (name, run) => {
  try {
    await run();
    console.log('ok -', name);
  } catch (error) {
    const line = error.message.split('\n')[0];
    failures.push(name + ': ' + line);
    console.log('not ok -', name, '-', line);
  }
};
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));

  await step('UX-11 nomes e atalhos', async () => {
    const names = await p.evaluate(() =>
      ['new', 'undo', 'redo'].map(id => {
        const source = document.getElementById(id);
        return {
          id,
          label: source.getAttribute('aria-label'),
          caption: source.querySelector('.studio-command-caption')?.textContent,
          title: source.title,
        };
      }),
    );
    assert.deepEqual(
      names.map(row => row.label),
      ['Novo', 'Desfazer', 'Refazer'],
    );
    assert.deepEqual(
      names.map(row => row.caption),
      ['Novo', 'Desfazer', 'Refazer'],
      'o rótulo visível repetia o sinal do ícone',
    );
    assert.equal(names[1].title, 'Desfazer · Ctrl+Z');
    assert.equal(names[2].title, 'Refazer · Ctrl+Y');
    await p.locator('#studio-menu-edit>summary').click();
    const undo = p.locator('#studio-menu-edit').getByRole('menuitem', { name: 'Desfazer', exact: true });
    assert.equal(await undo.count(), 1, 'o item do menu Editar tem nome Desfazer');
    assert.equal(await undo.locator('.studio-menu-shortcut').textContent(), 'Ctrl+Z');
    assert.equal(await undo.getAttribute('aria-keyshortcuts'), 'Ctrl+Z');
    await p.keyboard.press('Escape');
    await p.locator('#studio-menu-file>summary').click();
    const save = p.locator('#studio-menu-file').getByRole('menuitem', { name: 'Salvar', exact: true });
    assert.equal(await save.locator('.studio-menu-shortcut').textContent(), 'Ctrl+S');
    const saveAs = p.locator('#studio-menu-file [data-command-for="save-as"]');
    assert.equal(await saveAs.locator('.studio-menu-shortcut').textContent(), 'Ctrl+Shift+S');
    await p.keyboard.press('Escape');
  });

  await step('UX-16 In Game devolve o status e a cor segue a gravidade', async () => {
    await p.evaluate(() =>
      window.studioTest.addDocument({
        name: 'status.json',
        text: JSON.stringify({ namespace: 'status', main: { type: 'panel', size: [40, 40] } }),
      }),
    );
    await p.evaluate(() => window.studioTest.setInGame(true));
    const during = await p.evaluate(() => document.getElementById('status').textContent);
    assert.doesNotMatch(during, /Preparando recursos visíveis/, 'a mensagem de preparo ficou presa');
    await p.evaluate(() => window.studioTest.setInGame(false));
    assert.doesNotMatch(
      await p.evaluate(() => document.getElementById('status').textContent),
      /Preparando recursos visíveis/,
    );
    const severity = () => p.evaluate(() => document.getElementById('status').dataset.severity);
    await p.evaluate(() => window.studioTest.addDocument({ name: 'quebrado.json', text: '{"namespace": ' }));
    await p.waitForFunction(() => document.getElementById('status').dataset.severity === 'error');
    // Mensagem comum escrita direto na barra não herda o vermelho do erro.
    await p.evaluate(() => (document.getElementById('status').textContent = 'Indexando…'));
    await p.waitForFunction(() => document.getElementById('status').dataset.severity === 'info');
    assert.equal(await severity(), 'info');
    // Contraste da cor do erro contra o rodapé, nos dois temas.
    const contrast = () =>
      p.evaluate(() => {
        const rgb = value => value.match(/[\d.]+/g).slice(0, 4).map(Number),
          lum = ([r, g, b]) =>
            [r, g, b]
              .map(v => v / 255)
              .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0),
          status = document.getElementById('status');
        let node = status,
          bg;
        while (node) {
          const color = rgb(getComputedStyle(node).backgroundColor);
          if (color.length < 4 || color[3] > 0) {
            bg = color;
            break;
          }
          node = node.parentElement;
        }
        const a = lum(rgb(getComputedStyle(status).color)),
          b = lum(bg);
        return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), color: getComputedStyle(status).color };
      });
    const colors = {};
    for (const theme of ['dark', 'light']) {
      await p.evaluate(theme => window.studioTest.settings.set('theme', theme), theme);
      await p.waitForFunction(theme => document.body.classList.contains('light') === (theme === 'light'), theme);
      for (const level of ['error', 'ok', 'info']) {
        // O texto vai antes e o nível depois do observador da barra, que zera o nível de texto avulso.
        await p.evaluate(async level => {
          const status = document.getElementById('status');
          status.textContent = 'teste';
          await new Promise(resolve => setTimeout(resolve, 0));
          status.dataset.severity = level;
        }, level);
        const measured = await contrast();
        colors[theme + level] = measured.color;
        assert.ok(measured.ratio >= 4.5, `${theme}/${level}: contraste ${measured.ratio.toFixed(2)} abaixo de 4,5`);
      }
      assert.notEqual(colors[theme + 'error'], colors[theme + 'ok'], `${theme}: erro com a mesma cor de sucesso`);
    }
    await p.evaluate(() => window.studioTest.settings.set('theme', 'dark'));
  });

  await step('UX-17 fechar aba', async () => {
    const tabs = () => p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent));
    const before = await tabs();
    assert.ok(before.length >= 2, 'o teste precisa de duas abas');
    await p.locator('#tabs .tab.active').click({ button: 'right' });
    const menu = p.getByRole('menu', { name: 'Menu da aba', exact: true });
    await menu.waitFor();
    assert.deepEqual(await tabs(), before, 'o botão direito fechou a aba');
    assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), [
      'Fechar aba',
      'Fechar outras abas',
      'Copiar caminho',
    ]);
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    // X numa aba com alteração pergunta; recusar mantém a aba.
    await p.evaluate(() => {
      window.studioTest.addDocument({ name: 'sujo.json', text: '{"namespace":"sujo"}' });
    });
    await p.evaluate(() => {
      const t = window.studioTest;
      t.getDocument().setText('{"namespace":"sujo2"}');
      window.asked = [];
      window.confirm = text => (window.asked.push(text), false);
    });
    const count = (await tabs()).length;
    await p.locator('#tabs .tab.active .tab-close').click();
    assert.equal((await tabs()).length, count, 'recusar a pergunta fechou a aba');
    assert.match(await p.evaluate(() => window.asked.join('|')), /sujo\.json/);
    // Ctrl+W pergunta também; aceitar fecha.
    await p.evaluate(() => (window.confirm = () => true));
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press('Control+w');
    await p.waitForFunction(n => document.querySelectorAll('#tabs .tab').length === n - 1, count);
    // X numa aba limpa fecha sem perguntar.
    await p.evaluate(() => {
      window.studioTest.addDocument({ name: 'limpo.json', text: '{"namespace":"limpo"}' });
      window.asked = [];
      window.confirm = text => (window.asked.push(text), true);
    });
    const withClean = (await tabs()).length;
    await p.locator('#tabs .tab.active .tab-close').click();
    await p.waitForFunction(n => document.querySelectorAll('#tabs .tab').length === n - 1, withClean);
    assert.deepEqual(await p.evaluate(() => window.asked), []);
    await p.locator('#studio-menu-file>summary').click();
    const close = p.locator('#studio-menu-file [data-command-for="close-tab"]');
    assert.equal(await close.count(), 1, 'Arquivo > Fechar aba');
    assert.equal(await close.locator('.studio-menu-shortcut').textContent(), 'Ctrl+W');
    await p.keyboard.press('Escape');
  });

  await step('UX-22 Salvar todos sem alterações responde', async () => {
    const unsaved = await p.evaluate(() => window.studioTest.unsavedWork().any);
    if (unsaved) throw Error('o teste precisa começar sem alterações');
    await p.evaluate(() => document.getElementById('saveall').click());
    await p.waitForFunction(() =>
      /Nada para salvar: todos os arquivos já estão salvos/.test(document.getElementById('toast').textContent),
    );
  });

  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  console.log('interface-geral-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
