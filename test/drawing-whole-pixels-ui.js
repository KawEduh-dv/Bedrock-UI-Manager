// DES-17: desenhar fora do zoom de 100% (150%, roda do mouse) grava size e offset inteiros,
// contados a partir do pai; com a opção desligada, a área segue o ponteiro como antes.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-drawing-pixels-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show());
  // Pai centralizado: x = (320 - 181) / 2 = 69,5, posição fracionária de propósito.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'drawing-pixels.json',
      text: JSON.stringify({
        namespace: 'drawing_pixels',
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [
            { parent: { type: 'panel', size: [181, 111], anchor_from: 'center', anchor_to: 'center', controls: [] } },
          ],
        },
      }),
    });
    document.getElementById('zoom').value = '1.5';
    t.draw();
  });
  // Pontos de tela inteiros cujo valor na cena é fracionário, para provar o arredondamento.
  const points = () =>
    p.evaluate(() => {
      const t = window.studioTest,
        n = t.getScene().items.find(n => n.runtimeName === 'parent'),
        c = t.getPreview().coordinates(),
        pick = (sx, sy) => {
          const base = c.toClient({ x: sx, y: sy });
          for (let dx = 0; dx < 6; dx++)
            for (let dy = 0; dy < 6; dy++) {
              const point = { clientX: Math.round(base.x) + dx, clientY: Math.round(base.y) + dy },
                scene = c.fromClient(point);
              if (!Number.isInteger(scene.x - n.x) && !Number.isInteger(scene.y - n.y))
                return { x: point.clientX, y: point.clientY };
            }
          throw Error('nenhum ponto fracionário perto de ' + sx + ',' + sy);
        };
      return { zoom: Number(document.getElementById('zoom').value), a: pick(n.x + 13, n.y + 17), b: pick(n.x + 61, n.y + 49) };
    });
  const draw = async () => {
    await p.evaluate(() => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === 'parent'));
    });
    await p.locator('[data-draw-control="panel"]').click();
    const pos = await points();
    await p.mouse.move(pos.a.x, pos.a.y);
    await p.mouse.down();
    await p.mouse.move(pos.b.x, pos.b.y, { steps: 4 });
    await p.mouse.up();
    const value = await p.evaluate(() => Object.values(window.studioTest.getDocument().data.main.controls[0].parent.controls.at(-1))[0]);
    return { zoom: pos.zoom, value };
  };
  const integers = ({ value }) => [...value.size, ...value.offset].every(Number.isInteger);

  const at150 = await draw();
  assert.equal(at150.zoom, 1.5);
  assert(integers(at150), 'a 150%: ' + JSON.stringify(at150.value));

  const box = await p.locator('#canvas').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.wheel(0, -120);
  await p.waitForTimeout(250);
  const wheel = await draw();
  assert.notEqual(wheel.zoom, 1.5, 'a roda mudou o zoom');
  assert(integers(wheel), 'zoom pela roda (' + wheel.zoom + '): ' + JSON.stringify(wheel.value));

  // Opção desligada: a área segue o ponteiro e pode ter fração.
  await p.evaluate(() => (window.studioTest.drawControls.host.wholePixels = () => false));
  const free = await draw();
  assert(!integers(free), 'com a opção desligada: ' + JSON.stringify(free.value));

  assert.deepEqual(errors, []);
  console.log(
    'PASS DES-17 integer geometry at 150% ' + JSON.stringify(at150.value.size) + ' and wheel zoom ' + wheel.zoom + ' ' + JSON.stringify(wheel.value.size) + '; option off keeps ' + JSON.stringify(free.value.size),
  );
} catch (error) {
  const p = await app.firstWindow();
  await p.screenshot({ path: 'artifacts/des17-whole-pixels-failure.png' }).catch(() => {});
  throw error;
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
