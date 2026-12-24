// UX-17: o botão direito numa linha da Hierarquia seleciona o controle e abre um menu com Copiar,
// Recortar, Colar, Duplicar e Excluir, em vez de não fazer nada.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-tree-context-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1450, height: 1000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'arvore-contexto.json',
      text: JSON.stringify({
        namespace: 'arvore_contexto',
        root: {
          type: 'panel',
          size: [200, 100],
          controls: [
            { primeiro: { type: 'image', texture: 'textures/ui/white', size: [40, 20] } },
            { segundo: { type: 'image', texture: 'textures/ui/white', size: [40, 20] } },
          ],
        },
      }),
    });
    t.select(['root']);
  });
  const names = () =>
    p.evaluate(() =>
      JSON.parse(window.studioTest.getDocument().text).root.controls.map(row => Object.keys(row)[0].split('@')[0]),
    );
  await p.locator('#tree .select-node', { hasText: /^segundo$/ }).click({ button: 'right' });
  const menu = p.getByRole('menu', { name: 'Menu do controle' });
  await menu.waitFor({ timeout: 5000 });
  assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), [
    'Copiar',
    'Recortar',
    'Colar',
    'Duplicar',
    'Excluir',
  ]);
  // O botão direito selecionou a linha clicada.
  assert.equal(await p.locator('#tree .node-row.active .select-node').textContent(), 'segundo');
  await menu.getByRole('menuitem', { name: 'Excluir', exact: true }).click();
  await p.waitForFunction(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length === 1);
  assert.deepEqual(await names(), ['primeiro']);
  await p.locator('#tree .select-node', { hasText: /^primeiro$/ }).click({ button: 'right' });
  await menu.getByRole('menuitem', { name: 'Duplicar', exact: true }).click();
  await p.waitForFunction(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length === 2);
  // Escape fecha o menu sem agir.
  await p.locator('#tree .select-node', { hasText: /^primeiro$/ }).click({ button: 'right' });
  await menu.waitFor();
  await p.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 5000 });
  assert.equal((await names()).length, 2);
  assert.deepEqual(errors, []);
  console.log('tree context menu ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
