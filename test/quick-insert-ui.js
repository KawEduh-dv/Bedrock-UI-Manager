// DES-21: Inserção rápida mostra nomes legíveis e fecha o menu ao inserir, sem cobrir o canvas.
import { launchTestApp } from './launch-test-app.js';
import { openQuickInsert } from './ui-commands.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-quick-insert-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show());
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'quick-insert.json',
      text: JSON.stringify({ namespace: 'quick', main: { type: 'panel', size: [320, 180], controls: [] } }),
    });
    t.render();
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'main'));
  });
  await openQuickInsert(p);
  const quick = p.locator('#studio-menu-tools details', { has: p.locator('summary', { hasText: 'Inserção rápida' }) });
  const labels = await quick.locator('button[data-template]').evaluateAll(list => list.map(b => [b.dataset.template, b.textContent.trim()]));
  assert.deepEqual(Object.fromEntries(labels), {
    panel: 'Painel',
    label: 'Texto',
    image: 'Imagem',
    button: 'Botão',
    stack_panel: 'Stack Panel',
    grid: 'Grid',
  });
  for (const [type, text] of labels) assert.notEqual(text, type, 'rótulo cru: ' + type);

  await quick.getByRole('button', { name: 'Painel', exact: true }).click();
  await p.waitForTimeout(200);
  assert.equal(await p.locator('#studio-menu-tools').evaluate(menu => menu.open), false, 'o menu Ferramentas fechou depois de inserir');
  const controls = await p.evaluate(() => window.studioTest.getDocument().data.main.controls);
  assert.equal(controls.length, 1);
  assert.equal(Object.values(controls[0])[0].type, 'panel');
  // Nada do menu fica por cima do canvas.
  const covering = await p.evaluate(() => {
    const box = document.getElementById('canvas').getBoundingClientRect(),
      hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit?.closest('#studio-menu-tools') ? hit.outerHTML.slice(0, 120) : null;
  });
  assert.equal(covering, null, 'menu sobre o canvas: ' + covering);

  assert.deepEqual(errors, []);
  console.log('PASS DES-21 quick insert shows ' + labels.map(l => l[1]).join(', ') + ' and closes the menu after inserting');
} catch (error) {
  const p = await app.firstWindow();
  await p.screenshot({ path: 'artifacts/des21-quick-insert-failure.png' }).catch(() => {});
  throw error;
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
