import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

// A demonstração da curva spring diz na Biblioteca que a prévia ainda é linear, e a de binding
// mostra um valor pelo tipo, não a frase "valor simulado".
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-library-demo-warning-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.show();
    win.webContents.setBackgroundThrottling(false);
  });
  const status = () => p.evaluate(() => window.studioTest.referenceBook.demoStatus.textContent);
  await p.evaluate(() => window.studioTest.referenceBook.openEntry('easing:spring'));
  await p.waitForFunction(() => /spring/.test(window.studioTest.referenceBook.demoStatus?.textContent || ''), null, {
    timeout: 10000,
  });
  assert.match(await status(), /prévia linear/);
  await p.evaluate(() => window.studioTest.referenceBook.openEntry('property:#slider_value'));
  await p.waitForFunction(() => /controles calculados/.test(window.studioTest.referenceBook.demoStatus?.textContent || ''));
  const scene = await p.evaluate(() => window.studioTest.referenceBook.demoScene.items.map(n => n.value.text).filter(Boolean));
  assert.deepEqual(scene, ['0.5']);
  console.log('library demo: aviso de spring na Biblioteca e binding com valor pelo tipo');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
