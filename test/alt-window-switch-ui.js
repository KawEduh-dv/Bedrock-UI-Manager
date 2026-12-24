// REV3-interface-1: Alt apertado e solto sozinho foca o menu Arquivo (UX-24). No Windows, Alt+Tab
// entrega à janela o Alt apertado antes de ela perder o foco e, na volta, o Alt solto. Sem esquecer o
// Alt quando a janela perde o foco, voltar ao aplicativo por Alt+Tab levava o foco ao menu Arquivo.
// O teste aperta Alt, tira o foco da janela (evento blur, o que a troca de janela dispara) e solta Alt.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-alt-switch-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1550, 980);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const menuFocused = () =>
    p.evaluate(() => !!document.activeElement?.closest('.studio-menubar > .studio-command-menu'));
  await p.locator('footer').hover();
  // Alt+Tab: o Alt chega, a janela perde o foco, e o Alt solto chega depois da volta.
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.down('Alt');
  await p.evaluate(() => window.dispatchEvent(new FocusEvent('blur')));
  await p.keyboard.up('Alt');
  await p.waitForTimeout(150);
  assert.equal(await menuFocused(), false, 'Alt solto depois de trocar de janela focou o menu Arquivo');
  // Alt sozinho, sem troca de janela, continua focando o menu.
  await p.keyboard.press('Alt');
  await p.waitForTimeout(150);
  assert.equal(await menuFocused(), true, 'Alt sozinho deixou de focar o menu Arquivo');
  assert.deepEqual(errors, []);
  console.log('alt-window-switch-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
