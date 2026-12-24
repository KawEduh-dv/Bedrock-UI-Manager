// DES-20: arrastar uma linha da Hierarquia para outro pai mantém x e y da cena num único
// passo de desfazer; recortar e colar com "Preservar aparência" devolve o controle ao lugar.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const img = (name, x, y, w, h) => ({
  [name]: {
    type: 'image',
    texture: 'textures/ui/Black',
    size: [w, h],
    offset: [x, y],
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    color: [0.5, 0.5, 0.5],
  },
});
const fixture = JSON.stringify(
  {
    namespace: 'h',
    main: {
      type: 'panel',
      size: [480, 270],
      controls: [
        img('a', 20, 20, 80, 60),
        img('b', 60, 40, 80, 60),
        img('c', 100, 60, 80, 60),
        {
          grp: {
            type: 'panel',
            size: [140, 100],
            offset: [240, 120],
            anchor_from: 'top_left',
            anchor_to: 'top_left',
            controls: [img('d', 10, 10, 50, 40)],
          },
        },
      ],
    },
  },
  null,
  2,
);

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-tree-drag-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show());
  await p.evaluate(text => {
    const t = window.studioTest;
    t.addDocument({ name: 'tree-drag.json', text });
    document.getElementById('zoom').value = '1';
    t.render();
  }, fixture);
  const text = () => p.evaluate(() => window.studioTest.getDocument().text);
  const node = name =>
    p.evaluate(name => {
      const n = window.studioTest.getScene().items.find(n => n.runtimeName === name);
      return n && { x: n.x, y: n.y, w: n.w, h: n.h, parent: n.parent?.runtimeName };
    }, name);
  const row = name => p.locator('#tree .node-row', { has: p.locator('.select-node', { hasText: new RegExp('^' + name + '$') }) });
  const original = await text(),
    before = await node('a');

  // Arrastar a linha "a" para o meio da linha "grp".
  const from = await row('a').boundingBox(),
    to = await row('grp').boundingBox();
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await p.mouse.down();
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 8, { steps: 3 });
  await p.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  assert.equal(await row('grp').evaluate(r => r.classList.contains('tree-drop-inside')), true, 'a linha de destino mostra que vai para dentro');
  await p.mouse.up();
  await p.waitForTimeout(250);
  const after = await node('a');
  assert.equal(after.parent, 'grp', 'a foi para dentro de grp');
  assert.deepEqual([after.x, after.y, after.w, after.h], [before.x, before.y, before.w, before.h], 'a ficou no mesmo lugar da cena');
  assert.deepEqual(
    await p.evaluate(() => window.studioTest.getDocument().data.main.controls.map(e => Object.keys(e)[0])),
    ['b', 'c', 'grp'],
  );
  assert.equal(await p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName), 'a', 'o controle movido fica selecionado');
  await p.locator('#undo').click();
  await p.waitForTimeout(200);
  assert.equal(await text(), original, 'um único desfazer volta ao arquivo original');

  // Mesma lista: soltar na parte de baixo de "c" põe "a" depois dele.
  const a2 = await row('a').boundingBox(),
    c2 = await row('c').boundingBox();
  await p.mouse.move(a2.x + a2.width / 2, a2.y + a2.height / 2);
  await p.mouse.down();
  await p.mouse.move(a2.x + a2.width / 2, a2.y + a2.height / 2 + 8, { steps: 3 });
  await p.mouse.move(c2.x + c2.width / 2, c2.y + c2.height - 2, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(250);
  assert.deepEqual(
    await p.evaluate(() => window.studioTest.getDocument().data.main.controls.map(e => Object.keys(e)[0])),
    ['b', 'c', 'a', 'grp'],
  );
  assert.deepEqual(await p.evaluate(() => window.studioTest.getDocument().data.main.controls[2].a.offset), [20, 20]);
  await p.locator('#undo').click();
  await p.waitForTimeout(200);
  assert.equal(await text(), original);

  // Recortar "a" e colar em "grp" com Preservar aparência: volta ao mesmo lugar da tela.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'a'));
    t.copySelection(true);
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'grp'));
    t.pasteSelection();
  });
  assert.equal(await p.locator('dialog[open] select[aria-label="Geometria da colagem"]').inputValue(), 'visual');
  await p.locator('dialog[open]').getByRole('button', { name: 'Colar controles', exact: true }).click();
  await p.waitForTimeout(350);
  const pasted = await node('a');
  assert.equal(pasted.parent, 'grp');
  assert.deepEqual([pasted.x, pasted.y], [before.x, before.y], 'recortar e colar manteve a posição: ' + JSON.stringify(pasted));

  assert.deepEqual(errors, []);
  console.log('PASS DES-20 tree drag reparents keeping scene position ' + JSON.stringify([after.x, after.y]) + ' with one undo, reorders within the list, and cut+paste keeps ' + JSON.stringify([pasted.x, pasted.y]));
} catch (error) {
  const p = await app.firstWindow();
  await p.screenshot({ path: 'artifacts/des20-tree-drag-failure.png' }).catch(() => {});
  throw error;
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
