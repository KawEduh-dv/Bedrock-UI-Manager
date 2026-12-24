// UX-37: Esc no menu da aba e no menu do controle fecha o menu e devolve o foco a quem o abriu,
// em vez de deixar o foco no body.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-menu-escape-')),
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
      name: 'menu-esc.json',
      text: JSON.stringify({
        namespace: 'menu_esc',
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
  const focused = () =>
    p.evaluate(() => {
      const node = document.activeElement;
      return { tag: node?.tagName, text: node?.textContent?.trim(), tab: !!node?.closest('#tabs'), tree: !!node?.closest('#tree') };
    });

  // Menu da aba.
  const tab = p.locator('#tabs > .tab.active');
  await tab.click({ button: 'right' });
  const tabMenu = p.getByRole('menu', { name: 'Menu da aba' });
  await tabMenu.waitFor({ timeout: 5000 });
  await p.keyboard.press('Escape');
  await tabMenu.waitFor({ state: 'detached', timeout: 5000 });
  const afterTab = await focused();
  assert.ok(afterTab.tab, 'Esc no menu da aba deixou o foco em ' + JSON.stringify(afterTab));
  assert.match(afterTab.text, /menu-esc\.json/);

  // Menu do controle na Hierarquia: o foco volta à linha selecionada.
  await p.locator('#tree .select-node', { hasText: /^segundo$/ }).click({ button: 'right' });
  const treeMenu = p.getByRole('menu', { name: 'Menu do controle' });
  await treeMenu.waitFor({ timeout: 5000 });
  await p.keyboard.press('Escape');
  await treeMenu.waitFor({ state: 'detached', timeout: 5000 });
  const afterTree = await focused();
  assert.ok(afterTree.tree && afterTree.text === 'segundo', 'Esc no menu do controle deixou o foco em ' + JSON.stringify(afterTree));
  assert.equal(await p.locator('#tree .node-row.active .select-node').textContent(), 'segundo');

  assert.deepEqual(errors, []);
  console.log('context menu escape focus ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
