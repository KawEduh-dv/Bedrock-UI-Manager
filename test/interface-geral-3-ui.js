// Interface geral, etapa 3 da frente ux:
// UX-25: Ctrl+Shift+Z refaz, como Ctrl+Y, em vez de desfazer de novo.
// UX-24: selecionar pela Hierarquia mantém o foco no item, as setas andam pela lista sem mover o
//        controle, e botões de dobrar, divisórias e prévia têm nome que diz o que são.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-interface-geral-3-')),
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
const source = JSON.stringify(
  {
    namespace: 'teclado',
    main: {
      type: 'panel',
      size: [200, 120],
      controls: [
        { primeiro: { type: 'panel', size: [40, 20], controls: [{ dentro: { type: 'label', text: 'A' } }] } },
        { segundo: { type: 'label', text: 'B', size: [40, 20] } },
      ],
    },
  },
  null,
  2,
);
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    window.setContentSize(1280, 800);
    window.webContents.setBackgroundThrottling(false);
  });
  await p.evaluate(text => {
    window.studioTest.settings.set('preload', false);
    window.studioTest.addDocument({ name: 'teclado.json', text });
  }, source);
  await p.waitForTimeout(300);
  const text = () => p.evaluate(() => window.studioTest.getDocument().text);

  await step('UX-25 Ctrl+Shift+Z refaz', async () => {
    await p
      .locator('#tree .select-node')
      .filter({ hasText: /^segundo$/ })
      .first()
      .click();
    await p.locator('#canvas').focus();
    await p.keyboard.press('Delete');
    await p.waitForTimeout(300);
    assert(!(await text()).includes('"segundo"'), 'Delete devia tirar o controle');
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(300);
    assert.equal(await text(), source, 'Ctrl+Z devia desfazer');
    await p.keyboard.press('Control+Shift+z');
    await p.waitForTimeout(300);
    assert(!(await text()).includes('"segundo"'), 'Ctrl+Shift+Z devia refazer a exclusão');
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(300);
    assert.equal(await text(), source);
  });

  await step('UX-24 foco fica na Hierarquia e as setas andam pela lista', async () => {
    const focused = () =>
      p.evaluate(() => {
        const a = document.activeElement;
        return a.closest('#tree') ? a.textContent : a.tagName;
      });
    const before = await text();
    await p
      .locator('#tree .select-node')
      .filter({ hasText: /^primeiro$/ })
      .first()
      .click();
    await p.waitForTimeout(300);
    assert.equal(await focused(), 'primeiro', 'o foco caía no body depois de selecionar');
    await p.keyboard.press('ArrowDown');
    assert.equal(await focused(), 'dentro');
    assert.equal(await text(), before, 'a seta não pode mover o controle com o foco na lista');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await focused(), 'primeiro', 'esquerda sobe para o pai');
    await p.keyboard.press('ArrowLeft');
    await p.waitForTimeout(200);
    assert.equal(
      await p
        .locator('#tree .select-node')
        .filter({ hasText: /^dentro$/ })
        .count(),
      0,
      'esquerda recolhe',
    );
    assert.equal(await focused(), 'primeiro', 'o foco continua no item depois de recolher');
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(200);
    assert.equal(
      await p
        .locator('#tree .select-node')
        .filter({ hasText: /^dentro$/ })
        .count(),
      1,
      'direita expande',
    );
    await p.keyboard.press('End');
    assert.equal(await focused(), 'segundo');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    assert.equal(await focused(), 'segundo', 'Enter seleciona e o foco fica no item');
    assert.equal(await p.locator('#tree .node-row.active .select-node').textContent(), 'segundo');
    assert.equal(await text(), before);
  });

  await step('UX-24 controles com nome que diz o que fazem', async () => {
    const names = await p.evaluate(() => {
      const name = e => (e.getAttribute('aria-label') || e.textContent).trim();
      return {
        folds: [...document.querySelectorAll('#tree .fold')].map(b => ({
          name: name(b),
          hidden: b.getAttribute('aria-hidden'),
          expanded: b.getAttribute('aria-expanded'),
        })),
        separators: [...document.querySelectorAll('[role=separator]')].map(name),
        canvas: document.getElementById('canvas').getAttribute('aria-label'),
      };
    });
    assert.deepEqual(names.folds, [
      { name: 'Recolher filhos de main', hidden: null, expanded: 'true' },
      { name: 'Recolher filhos de primeiro', hidden: null, expanded: 'true' },
      { name: '·', hidden: 'true', expanded: null },
      { name: '·', hidden: 'true', expanded: null },
    ]);
    for (const separator of names.separators)
      assert.doesNotMatch(separator, /left|right|bottom|explorer|split/);
    assert(names.separators.includes('Redimensionar painel esquerdo'), names.separators.join());
    assert.equal(names.canvas, 'Prévia da interface');
  });

  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  console.log('interface-geral-3-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
