// FID-16: a prévia abre num zoom inteiro e Ajustar prefere zoom inteiro, para a fonte de
// pixel ficar com traços regulares. Abaixo de 100% o Ajustar continua fracionário, porque
// é o único jeito de caber; os zooms fracionários do menu continuam disponíveis.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-integer-zoom-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1550, 980);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const result = await p.evaluate(async () => {
    const t = window.studioTest,
      zoom = document.getElementById('zoom'),
      frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    t.settings.set('preload', false);
    const initial = zoom.value,
      options = [...zoom.options].map(o => o.value);
    t.addDocument({
      name: 'integer-zoom.json',
      text: JSON.stringify({ namespace: 'integer_zoom', main: { type: 'panel', size: [100, 50] } }),
    });
    await frame();
    const viewport = document.getElementById('viewport'),
      fits = [];
    for (const [width, height] of [
      [320, 180],
      [480, 270],
      [4096, 4096],
    ]) {
      document.getElementById('width').value = width;
      document.getElementById('height').value = height;
      document.getElementById('width').dispatchEvent(new Event('change'));
      await frame();
      document.getElementById('fit').click();
      await frame();
      const raw = Math.min((viewport.clientWidth - 48) / width, (viewport.clientHeight - 48) / height);
      fits.push({ width, height, raw, zoom: Number(zoom.value) });
    }
    return { initial, options, fits };
  });
  console.log(JSON.stringify(result));
  assert.ok(Number.isInteger(Number(result.initial)), 'zoom inicial inteiro: ' + result.initial);
  assert.ok(result.options.includes('1.5'), '150% continua no menu');
  for (const fit of result.fits)
    if (fit.raw >= 1) {
      assert.ok(Number.isInteger(fit.zoom), 'Ajustar com espaço sobrando dá zoom inteiro: ' + JSON.stringify(fit));
      assert.equal(fit.zoom, Math.floor(fit.raw + 1e-9), 'Ajustar usa o maior inteiro que cabe: ' + JSON.stringify(fit));
    } else assert.ok(Math.abs(fit.zoom - fit.raw) < 0.01, 'abaixo de 100% o Ajustar continua fracionário: ' + JSON.stringify(fit));
  assert.ok(result.fits.some(fit => fit.raw >= 1 && !Number.isInteger(fit.raw)), 'cenário com ajuste fracionário acima de 100%');
  assert.ok(result.fits.some(fit => fit.raw < 1), 'cenário abaixo de 100%');
  console.log('PASS zoom inteiro ao abrir e no Ajustar (FID-16).');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
