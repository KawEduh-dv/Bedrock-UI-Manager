// DES-19: a barra da Hierarquia cabe no painel, sem botões sobrepostos nem rolagem lateral.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-tree-tools-')),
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
      name: 'tree-tools.json',
      text: JSON.stringify({
        namespace: 'tree_tools',
        main: { type: 'panel', size: [320, 180], controls: [{ grp: { type: 'panel', size: [100, 80], controls: [{ d: { type: 'panel', size: [10, 10] } }] } }] },
      }),
    });
    t.render();
  });
  const layout = () =>
    p.evaluate(() => {
      const tools = document.querySelector('.tree-tools'),
        panel = tools.closest('aside') || tools.parentElement,
        edge = panel.getBoundingClientRect(),
        buttons = [...tools.children].map(b => ({ id: b.id, label: b.getAttribute('aria-label'), icon: !!b.querySelector('svg'), text: b.textContent.trim(), contentWidth: b.scrollWidth, boxWidth: b.clientWidth, ...b.getBoundingClientRect().toJSON() })),
        overlaps = [];
      for (let i = 0; i < buttons.length; i++)
        for (let j = i + 1; j < buttons.length; j++) {
          const a = buttons[i],
            b = buttons[j];
          if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) overlaps.push(a.id + '/' + b.id);
        }
      return {
        panel: { left: edge.left, right: edge.right, scrollLeft: panel.scrollLeft, scroll: panel.scrollWidth, client: panel.clientWidth },
        tools: { scroll: tools.scrollWidth, client: tools.clientWidth },
        buttons,
        overlaps,
      };
    });
  const before = await layout();
  assert.deepEqual(before.overlaps, [], 'botões sobrepostos: ' + before.overlaps.join(', '));
  for (const b of before.buttons) {
    assert(b.right <= before.panel.right + 0.5 && b.left >= before.panel.left - 0.5, b.id + ' sai do painel: ' + JSON.stringify(b) + ' ' + JSON.stringify(before.panel));
    assert(b.contentWidth <= b.boxWidth, b.id + ': o conteúdo vaza do botão ' + JSON.stringify(b));
    assert(b.label, b.id + ' sem nome acessível');
  }
  assert(before.tools.scroll <= before.tools.client, 'barra com rolagem: ' + JSON.stringify(before.tools));
  assert(before.panel.scroll <= before.panel.client, 'painel com rolagem lateral: ' + JSON.stringify(before.panel));
  for (const id of ['duplicate', 'delete']) {
    const b = before.buttons.find(b => b.id === id);
    assert(b.icon && !b.text, id + ' deveria ser ícone: ' + JSON.stringify(b));
  }
  assert.equal(before.buttons.find(b => b.id === 'duplicate').label, 'Duplicar');
  assert.equal(before.buttons.find(b => b.id === 'delete').label, 'Excluir');

  // Selecionar filho funciona sem rolar o painel nem cortar o título.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'grp'));
  });
  await p.locator('#select-child').click();
  const after = await layout();
  assert.equal(after.panel.scrollLeft, 0, 'o painel rolou na horizontal');
  assert.equal(await p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName), 'd', 'Selecionar filho chega ao filho');

  // Os ícones continuam agindo: duplicar cria uma cópia e excluir a remove.
  const count = () => p.evaluate(() => window.studioTest.getDocument().data.main.controls.length);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'grp'));
  });
  const start = await count();
  await p.locator('#duplicate').click();
  assert.equal(await count(), start + 1, 'Duplicar pelo ícone');
  await p.locator('#delete').click();
  assert.equal(await count(), start, 'Excluir pelo ícone');

  await p.locator('.tree-tools').screenshot({ path: 'artifacts/des19-tree-tools.png' });
  assert.deepEqual(errors, []);
  console.log('PASS DES-19 tree tools fit ' + before.buttons.length + ' buttons in ' + Math.round(before.panel.right - before.panel.left) + ' px panel, no overlap, no horizontal scroll, icons with names');
} catch (error) {
  const p = await app.firstWindow();
  await p.screenshot({ path: 'artifacts/des19-tree-tools-failure.png' }).catch(() => {});
  throw error;
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
