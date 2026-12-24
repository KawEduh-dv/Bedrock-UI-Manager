// UX-06: com um diálogo modal aberto, os atalhos globais não mexem no que está por trás dele.
// Delete, Ctrl+Z, Ctrl+Y, Ctrl+D, Ctrl+V, Ctrl+O e Ctrl+B não podem mudar o documento, abrir o
// seletor de arquivos nem esconder os painéis enquanto a pessoa ainda decide no diálogo.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-modal-shortcuts-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ dialog }) => {
    globalThis.openDialogs = 0;
    dialog.showOpenDialog = async () => {
      globalThis.openDialogs++;
      return { canceled: true, filePaths: [] };
    };
  });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'atalhos.json',
      text: JSON.stringify({
        namespace: 'atalhos',
        main: {
          type: 'panel',
          size: [200, 100],
          controls: [{ a: { type: 'panel', size: [20, 20] } }, { b: { type: 'panel', size: [20, 20] } }],
        },
      }),
    });
    t.render();
  });
  await p.waitForFunction(() => window.studioTest.getScene()?.items.some(n => n.runtimeName === 'a'));
  // Uma edição real, para que Ctrl+Z tenha o que desfazer por trás do diálogo.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'b'));
    t.copySelection(false);
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'a'));
  });
  const state = () =>
    p.evaluate(() => ({
      text: window.studioTest.getDocument().text,
      hidden: JSON.stringify(window.studioTest.workspace.state.hidden),
      preset: window.studioTest.workspace.state.preset,
    }));
  const openers = {
    Elementos: () => window.studioTest.elementTools.open(),
    Configurações: () => window.studioTest.settings.open(),
  };
  for (const [name, source] of Object.entries(openers)) {
    await p.evaluate(`(${source})()`);
    await p.waitForFunction(() => !!document.querySelector('dialog:modal'));
    // Foco num botão do próprio diálogo, como depois de um clique nele.
    await p.evaluate(() => document.querySelector('dialog:modal').querySelector('button')?.focus());
    const before = await state();
    for (const key of ['Delete', 'Control+z', 'Control+y', 'Control+d', 'Control+v', 'Control+o', 'Control+b']) {
      await p.keyboard.press(key);
      await p.waitForTimeout(150);
      assert.deepEqual(await state(), before, `${name}: ${key} agiu por trás do diálogo`);
      assert.ok(
        await p.evaluate(() => !!document.querySelector('dialog:modal')),
        `${name}: ${key} fechou o diálogo`,
      );
    }
    assert.equal(await app.evaluate(() => globalThis.openDialogs), 0, `${name}: Ctrl+O abriu o seletor de arquivos`);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('dialog:modal'));
  }
  // Sem diálogo, os mesmos atalhos continuam valendo.
  await p.locator('#viewport').click({ position: { x: 5, y: 5 }, force: true }).catch(() => {});
  await p.evaluate(() => document.activeElement?.blur());
  const hiddenBefore = (await state()).hidden;
  await p.keyboard.press('Control+b');
  assert.notEqual((await state()).hidden, hiddenBefore, 'Ctrl+B parou de funcionar sem diálogo');
  await p.keyboard.press('Control+o');
  await p.waitForTimeout(300);
  assert.equal(await app.evaluate(() => globalThis.openDialogs), 1, 'Ctrl+O parou de funcionar sem diálogo');
  assert.deepEqual(errors, []);
  console.log('modal-shortcuts-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
