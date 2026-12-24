import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

// Nos dois temas, a marca ✓ de um checkbox marcado precisa contrastar com o fundo (pelo menos 3:1)
// e o fundo marcado precisa ser diferente do desmarcado.
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-checkbox-theme-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
const measure = page =>
  page.evaluate(() => {
    const rgb = value => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const luminance = color =>
      color
        .map(c => c / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a, b) => {
      const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const checked = document.getElementById('grid'),
      unchecked = document.getElementById('clean');
    checked.checked = true;
    unchecked.checked = false;
    const box = rgb(getComputedStyle(checked).backgroundColor),
      mark = rgb(getComputedStyle(checked, '::after').color),
      off = rgb(getComputedStyle(unchecked).backgroundColor);
    return { box, mark, off, mark_contrast: contrast(box, mark), state_contrast: contrast(box, off) };
  });
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  for (const theme of ['dark', 'light']) {
    await p.evaluate(theme => window.studioTest.settings.set('theme', theme), theme);
    await p.waitForFunction(theme => document.body.classList.contains('light') === (theme === 'light'), theme);
    const result = await measure(p);
    assert(result.mark_contrast >= 3, theme + ': ✓ com contraste ' + JSON.stringify(result));
    assert(result.state_contrast >= 1.5, theme + ': marcado igual ao desmarcado ' + JSON.stringify(result));
    console.log(theme, JSON.stringify(result));
  }
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
