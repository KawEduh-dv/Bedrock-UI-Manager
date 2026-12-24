// DADOS-28: excluir uma definição em uso mostra quem depende, e cancelar não muda nada.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-definicao-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));
await app.evaluate(({ BrowserWindow }) => {
  const window = BrowserWindow.getAllWindows()[0];
  window.show();
  window.webContents.setBackgroundThrottling(false);
});
await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
const text = () => p.evaluate(() => window.studioTest.getDocument().text),
  press = async name => {
    await p.locator('#canvas').focus();
    await p.keyboard.press(name);
    await p.waitForTimeout(300);
  };
try {
  const used = JSON.stringify(
    {
      namespace: 'usada',
      main: { type: 'panel', size: [100, 100], controls: [{ 'filho@usada.base': {} }] },
      base: { type: 'panel', size: [10, 10] },
      solta: { type: 'panel', size: [10, 10] },
    },
    null,
    2,
  );
  await p.evaluate(source => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({ name: 'usada.json', text: source });
  }, used);
  await p.waitForTimeout(300);
  await p.locator('#root').selectOption('base');
  await p.waitForTimeout(300);
  await p
    .locator('#tree .select-node')
    .filter({ hasText: /^base$/ })
    .first()
    .click();
  await press('Delete');
  const warning = p.getByRole('dialog', { name: 'Excluir definição usada', exact: true });
  await warning.waitFor();
  assert.match(await warning.textContent(), /main \/ filho@usada\.base/);
  // Com o aviso aberto, nenhum atalho age por trás dele.
  for (const shortcut of ['Delete', 'Control+d', 'Control+x', 'Control+z']) await p.keyboard.press(shortcut);
  await p.waitForTimeout(300);
  assert.equal(await warning.count(), 1, 'o aviso não pode empilhar');
  assert.equal(await text(), used, 'nada muda atrás do aviso');
  await warning.getByRole('button', { name: 'Cancelar', exact: true }).click();
  assert.equal(await text(), used);
  await press('Delete');
  await warning.getByRole('button', { name: 'Excluir mesmo assim', exact: true }).click();
  await p.waitForTimeout(300);
  assert(!(await text()).includes('"base"'));
  await press('Control+z');
  assert.equal(await text(), used);

  // Definição sem uso sai direto.
  await p.locator('#root').selectOption('solta');
  await p.waitForTimeout(300);
  await p
    .locator('#tree .select-node')
    .filter({ hasText: /^solta$/ })
    .first()
    .click();
  await press('Delete');
  assert.equal(await warning.count(), 0);
  assert(!(await text()).includes('"solta"'));

  assert.deepEqual(errors, []);
  console.log('PASS excluir definição usada: lista quem depende, cancelar mantém o texto e Ctrl+Z desfaz.');
} finally {
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(window => window.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}
