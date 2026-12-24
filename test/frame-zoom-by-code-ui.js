// REV3-interface-2: o enquadramento automático da prévia (UX-23) guardava o zoom de antes da redução
// e o reaplicava em qualquer redimensionamento, mesmo depois de outro código trocar o zoom. Assim um
// zoom posto pelo aplicativo (ou por um teste) voltava sozinho ao enquadramento antigo, e a prévia
// mudava de lugar por baixo de quem estava trabalhando nela (critical-interactions-ui.js reprovou).
// Aqui: a janela pequena reduz o zoom ao abrir; o código põe 50%; a janela muda de tamanho; o zoom
// continua 50%, porque 50% cabe.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-frame-zoom-code-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  const size = (width, height) =>
    app.app.evaluate(
      ({ BrowserWindow }, [width, height]) => {
        const w = BrowserWindow.getAllWindows()[0];
        w.setSize(width, height);
        w.show();
        w.webContents.setBackgroundThrottling(false);
      },
      [width, height],
    );
  await size(1280, 720);
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const frame = () =>
    p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const zoom = () => p.evaluate(() => document.getElementById('zoom').value);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'zoom-codigo.json',
      text: JSON.stringify({ namespace: 'zoom_codigo', main: { type: 'panel', size: ['100%', '100%'] } }),
    });
    t.render();
    document.getElementById('split').click();
  });
  await frame();
  await p.waitForTimeout(300);
  const framed = Number(await zoom());
  assert.ok(framed < 1, 'a janela pequena no modo Dividido deveria reduzir o zoom ao abrir: ' + framed);
  // Abrir e trocar para Dividido no mesmo quadro: o desenho enquadrado fica dentro da prévia.
  const stage = await p.evaluate(() => {
    const viewport = document.getElementById('viewport').getBoundingClientRect(),
      c = window.studioTest.getPreview().coordinates(),
      a = c.toClient({ x: 0, y: 0 }),
      b = c.toClient({
        x: Number(document.getElementById('width').value),
        y: Number(document.getElementById('height').value),
      });
    return {
      viewport: [viewport.left, viewport.top, viewport.right, viewport.bottom],
      stage: [a.x, a.y, b.x, b.y],
    };
  });
  assert.ok(
    stage.stage[0] >= stage.viewport[0] - 0.5 &&
      stage.stage[1] >= stage.viewport[1] - 0.5 &&
      stage.stage[2] <= stage.viewport[2] + 0.5 &&
      stage.stage[3] <= stage.viewport[3] + 0.5,
    'o desenho enquadrado ficou fora da prévia: ' + JSON.stringify(stage),
  );
  // Zoom posto pelo código, sem evento de mudança: não é escolha da pessoa, mas também não é do
  // enquadramento, que não pode trocá-lo pelo valor guardado antes.
  await p.evaluate(() => {
    document.getElementById('zoom').value = '0.5';
    window.studioTest.render();
  });
  await frame();
  await size(1300, 740);
  await frame();
  await p.waitForTimeout(400);
  assert.equal(await zoom(), '0.5', 'o redimensionamento trocou o zoom posto pelo código');
  assert.deepEqual(errors, []);
  console.log('frame-zoom-by-code-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
