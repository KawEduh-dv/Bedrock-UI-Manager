// ANIM-35 no app real: no modo Animação, redimensionar segue a D14. Imagem não trava a proporção da
// textura sozinha, Shift mantém a proporção do retângulo atual e Ctrl (não Shift) desliga as guias.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-anim-shift-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
const near = (actual, expected, label) =>
  assert(Math.abs(actual - expected) < 0.01, `${label}: ${actual} != ${expected}`);

try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1050 });
  // Textura com uv_size 2:1 numa caixa 1:1: a trava antiga puxava a altura para a proporção da textura.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'shift.json',
      text: JSON.stringify({
        namespace: 'shift',
        main: {
          type: 'panel',
          size: [500, 300],
          controls: [
            {
              img: {
                type: 'image',
                texture: 'textures/ui/white_background',
                uv_size: [16, 8],
                size: [60, 60],
                offset: [-100, 0],
              },
            },
          ],
        },
      }),
    });
    document.getElementById('zoom').value = '1';
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'img'));
    const a = t.animationTools;
    a.open();
    a.autoKey.checked = true;
    a.scrub(0);
    t.draw();
  });
  const rect = () =>
      p.evaluate(() => {
        const n = window.studioTest.getPreview().items.find(n => n.runtimeName === 'img');
        return { x: n.x, y: n.y, w: n.w, h: n.h };
      }),
    corner = position =>
      p.evaluate(position => {
        const t = window.studioTest;
        t.selectItem(t.getScene().items.find(n => n.runtimeName === 'img'));
        t.draw();
        const n = t.getPreview().items.find(n => n.runtimeName === 'img');
        return t.getPreview().coordinates().toClient({ x: n.x + n.w * position[0], y: n.y + n.h * position[1] });
      }, position),
    undo = async () => {
      await p.evaluate(() => document.getElementById('undo').click());
      await p.waitForTimeout(150);
    };
  const start = await rect();

  // Sem Shift, a alça da direita só muda a largura (Ctrl depois do clique desliga as guias, D128).
  let point = await corner([1, 0.5]);
  await p.mouse.move(point.x, point.y);
  await p.mouse.down();
  await p.keyboard.down('Control');
  await p.mouse.move(point.x + 20, point.y, { steps: 4 });
  near((await rect()).w, start.w + 20, 'largura sem Shift');
  near((await rect()).h, start.h, 'altura sem Shift (a imagem travou a proporção da textura)');
  await p.mouse.up();
  await p.keyboard.up('Control');
  await undo();

  // Com Shift no canto, a proporção é a do retângulo atual (1:1), não a da textura (2:1).
  point = await corner([1, 1]);
  await p.mouse.move(point.x, point.y);
  await p.keyboard.down('Shift');
  await p.mouse.down();
  await p.mouse.move(point.x + 30, point.y + 10, { steps: 4 });
  const kept = await rect();
  await p.mouse.up();
  await p.keyboard.up('Shift');
  assert(kept.w > start.w, `Shift não redimensionou: ${JSON.stringify(kept)}`);
  near(kept.w / kept.h, start.w / start.h, 'proporção com Shift');
  await undo();

  // As guias: Shift não as desliga mais; Ctrl desliga.
  const snap = await p.evaluate(() => {
    const host = window.studioTest.animationTools.host,
      candidates = [{ x: [0, 50, 100], y: [0, 50, 100], bounds: { x: 0, y: 0, w: 100, h: 100 }, parent: true }],
      proposed = { x: 2, y: 30, w: 20, h: 20 };
    return {
      shift: host.snapPreview(proposed, candidates, { shiftKey: true }, null).rect.x,
      ctrl: host.snapPreview(proposed, candidates, { ctrlKey: true }, null).rect.x,
    };
  });
  assert.equal(snap.shift, 0, 'Shift ainda desliga as guias');
  assert.equal(snap.ctrl, 2, 'Ctrl não desligou as guias');
  assert.deepEqual(errors, []);
  console.log('PASS ANIM-35: modo Animação sem trava de textura, Shift mantém proporção e Ctrl desliga as guias');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
