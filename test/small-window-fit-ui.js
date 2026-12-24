// UX-23: em 1280x720 a prévia abria cortada, com o zoom fixo maior que o espaço. Ao abrir um arquivo
// numa janela pequena, o desenho da prévia fica inteiro dentro de #viewport, nos modos Visual e
// Dividido.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-small-window-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1280, 720);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'pequena.json',
      text: JSON.stringify({ namespace: 'pequena', main: { type: 'panel', size: ['100%', '100%'] } }),
    });
    t.render();
  });
  const frame = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const measure = () =>
    p.evaluate(() => {
      const viewport = document.getElementById('viewport').getBoundingClientRect(),
        t = window.studioTest,
        c = t.getPreview().coordinates(),
        width = Number(document.getElementById('width').value),
        height = Number(document.getElementById('height').value),
        a = c.toClient({ x: 0, y: 0 }),
        b = c.toClient({ x: width, y: height });
      return {
        viewport: { left: viewport.left, top: viewport.top, right: viewport.right, bottom: viewport.bottom },
        stage: { left: a.x, top: a.y, right: b.x, bottom: b.y },
        zoom: document.getElementById('zoom').value,
        inner: [innerWidth, innerHeight],
      };
    });
  const inside = m =>
    m.stage.left >= m.viewport.left - 0.5 &&
    m.stage.top >= m.viewport.top - 0.5 &&
    m.stage.right <= m.viewport.right + 0.5 &&
    m.stage.bottom <= m.viewport.bottom + 0.5;
  for (const mode of ['visual', 'split']) {
    await p.evaluate(mode => document.getElementById(mode)?.click(), mode);
    await frame();
    await p.waitForTimeout(300);
    const m = await measure();
    console.log(mode, JSON.stringify(m));
    assert.ok(inside(m), mode + ': a prévia não cabe em #viewport ' + JSON.stringify(m));
  }
  console.log('small-window-fit-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
