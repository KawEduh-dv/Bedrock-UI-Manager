// INS-022: a seleção feita no canvas aparece na hierarquia, com os pais recolhidos abertos.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-tree-sync-'));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const corner = { anchor_from: 'top_left', anchor_to: 'top_left' },
      label = (text, offset) => ({ type: 'label', text, size: [80, 20], ...(offset ? { offset, ...corner } : {}) });
    window.studioTest.addDocument({
      name: 'tree-sync.json',
      text: JSON.stringify({
        namespace: 'arvore',
        main: {
          type: 'panel',
          size: [320, 200],
          controls: [
            {
              pilha: {
                type: 'stack_panel',
                size: [80, 60],
                ...corner,
                controls: [{ a: label('A') }, { b: label('B') }],
              },
            },
            { outro: label('Outro', [200, 150]) },
          ],
        },
      }),
    });
  });
  const tree = () =>
    page.evaluate(() => {
      const rows = [...document.querySelectorAll('#tree .node-row.active')];
      return {
        active: rows.map(r => r.querySelector('.select-node')?.textContent || r.textContent),
        selected: window.studioTest.getSelectedControl()?.runtimeName || null,
        visible: rows.every(r => r.getBoundingClientRect().height > 0),
      };
    });
  await page.locator('#tree .select-node', { hasText: /^outro$/ }).click();
  assert.deepEqual((await tree()).active, ['outro']);
  // Clique de verdade no canvas, sobre o filho "b" do stack.
  const point = await page.evaluate(() => {
    const t = window.studioTest,
      n = t.getScene().items.find(n => n.runtimeName === 'b'),
      r = t.getPreview().canvas.getBoundingClientRect(),
      s = t.getPreview().options;
    return { x: r.left + (n.x + n.w / 2) * (r.width / s.width), y: r.top + (n.y + n.h / 2) * (r.height / s.height) };
  });
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(200);
  const afterClick = await tree();
  assert.ok(afterClick.selected && afterClick.selected !== 'outro', 'O clique seleciona algo no stack: ' + JSON.stringify(afterClick));
  assert.deepEqual(afterClick.active, [afterClick.selected], 'A hierarquia marca o que o Inspector mostra');
  // Pai recolhido abre para mostrar o filho selecionado.
  await page.locator('#tree .node-row', { has: page.locator('.select-node', { hasText: /^pilha$/ }) }).locator('.fold').click();
  assert.equal(await page.locator('#tree .select-node', { hasText: /^b$/ }).count(), 0, 'O stack ficou recolhido');
  await page.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'b'));
  });
  const reopened = await tree();
  assert.deepEqual(reopened.active, ['b'], 'O filho aparece marcado: ' + JSON.stringify(reopened));
  assert.equal(reopened.visible, true);
  assert.deepEqual(errors, []);
  console.log('PASS Seleção pelo canvas marca a linha certa da hierarquia e abre o pai recolhido.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
