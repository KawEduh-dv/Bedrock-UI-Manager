// DES-27: mover e redimensionar pelo canvas a 150% grava offset e size inteiros, como o desenho
// (D77). O arraste anda uma distância de tela que vale fração de pixel na cena, sem guias (Ctrl).
// Vale também para o slot de item, que grava size e os parâmetros de tamanho do slot juntos.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-drag-pixels-')),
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
      name: 'drag-pixels.json',
      text: JSON.stringify({
        namespace: 'drag_pixels',
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [
            {
              box: { type: 'panel', size: [60, 40], offset: [20, 20], anchor_from: 'top_left', anchor_to: 'top_left' },
            },
            {
              slot: {
                type: 'panel',
                '$cell_image_size|default': [18, 18],
                size: [18, 18],
                offset: [200, 20],
                anchor_from: 'top_left',
                anchor_to: 'top_left',
              },
            },
          ],
        },
      }),
    });
    document.getElementById('zoom').value = '1.5';
    t.draw();
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'box'));
  });
  const box = () => window.studioTest.getDocument().data.main.controls[0].box,
    slot = () => window.studioTest.getDocument().data.main.controls[1].slot;
  // Ponto de tela do canto ou do centro do controle, e a distância de tela que dá fração na cena.
  const points = (where, name) =>
    p.evaluate(([where, name]) => {
      const t = window.studioTest,
        n = t.getScene().items.find(n => n.runtimeName === name),
        c = t.getPreview().coordinates(),
        start = c.toClient(where === 'se' ? { x: n.x + n.w, y: n.y + n.h } : { x: n.x + n.w / 2, y: n.y + n.h / 2 }),
        a = { x: Math.round(start.x), y: Math.round(start.y) };
      for (let d = 20; d < 40; d++) {
        const from = c.fromClient({ clientX: a.x, clientY: a.y }),
          to = c.fromClient({ clientX: a.x + d, clientY: a.y + d });
        if (!Number.isInteger(to.x - from.x) && !Number.isInteger(to.y - from.y))
          return { a, b: { x: a.x + d, y: a.y + d }, zoom: Number(document.getElementById('zoom').value) };
      }
      throw Error('nenhuma distância fracionária');
    }, [where, name]);
  const drag = async (where, name = 'box') => {
    const pos = await points(where, name);
    assert.equal(pos.zoom, 1.5);
    await p.mouse.move(pos.a.x, pos.a.y);
    await p.mouse.down();
    await p.keyboard.down('Control');
    await p.mouse.move(pos.b.x, pos.b.y, { steps: 5 });
    await p.mouse.up();
    await p.keyboard.up('Control');
    await p.waitForTimeout(200);
    return p.evaluate(name === 'box' ? box : slot);
  };

  const moved = await drag('center');
  assert.notDeepEqual(moved.offset, [20, 20], 'o arraste não moveu o controle');
  assert(moved.offset.every(Number.isInteger), 'mover a 150%: ' + JSON.stringify(moved.offset));

  const resized = await drag('se');
  assert.notDeepEqual(resized.size, [60, 40], 'o arraste não redimensionou o controle');
  assert(resized.size.every(Number.isInteger), 'redimensionar a 150%: ' + JSON.stringify(resized.size));

  // Slot de item: o redimensionamento grava size e $cell_image_size pelo caminho próprio do slot.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'slot'));
  });
  const slotted = await drag('se', 'slot');
  assert.notDeepEqual(slotted.size, [18, 18], 'o arraste não redimensionou o slot');
  for (const key of ['size', '$cell_image_size', '$item_renderer_size'])
    assert(slotted[key]?.every(Number.isInteger), 'slot a 150%, ' + key + ': ' + JSON.stringify(slotted[key]));
  assert.deepEqual(errors, []);
  console.log('PASS mover e redimensionar a 150% gravam pixels inteiros', JSON.stringify({ resized, slotted }));
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
