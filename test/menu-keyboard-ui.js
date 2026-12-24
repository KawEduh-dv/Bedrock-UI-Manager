// UX-24: setas esquerda e direita não trocavam de menu, e nem Alt nem F10 levavam o foco à barra de
// menus. Com um menu aberto, a seta passa ao menu vizinho e foca o primeiro item; com o menu fechado,
// passa o foco ao título vizinho. Alt sozinho e F10 focam o primeiro menu.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-menu-keyboard-')),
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
  const focus = () =>
    p.evaluate(() => {
      const a = document.activeElement,
        menu = a?.closest('.studio-command-menu');
      return {
        menu: menu?.id || null,
        summary: a?.tagName === 'SUMMARY' && a.parentElement === menu,
        open: [...document.querySelectorAll('.studio-menubar > .studio-command-menu[open]')].map(d => d.id),
      };
    });
  await p.locator('#studio-menu-file > summary').focus();
  await p.keyboard.press('ArrowDown');
  await p.waitForFunction(() => document.activeElement?.closest('#studio-menu-file [role=menu]'));
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
  let state = await focus();
  assert.equal(state.menu, 'studio-menu-edit', 'seta direita num menu aberto não passou a Editar: ' + JSON.stringify(state));
  assert.equal(state.summary, false, 'o foco deveria ir a um item de Editar: ' + JSON.stringify(state));
  assert.deepEqual(state.open, ['studio-menu-edit']);
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(150);
  state = await focus();
  assert.equal(state.menu, 'studio-menu-file', 'seta esquerda não voltou a Arquivo: ' + JSON.stringify(state));
  assert.deepEqual(state.open, ['studio-menu-file']);
  // Do primeiro menu, a seta esquerda dá a volta até o último.
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(150);
  state = await focus();
  assert.equal(state.menu, 'studio-menu-help', 'seta esquerda no primeiro menu não foi ao último: ' + JSON.stringify(state));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(100);
  // Menu fechado: a seta só passa o foco ao título vizinho.
  await p.locator('#studio-menu-file > summary').focus();
  await p.keyboard.press('ArrowRight');
  state = await focus();
  assert.deepEqual(state, { menu: 'studio-menu-edit', summary: true, open: [] }, 'menu fechado: ' + JSON.stringify(state));
  // F10 e Alt sozinho levam o foco ao primeiro menu.
  for (const key of ['F10', 'Alt']) {
    await p.evaluate(() => document.activeElement?.blur());
    await p.locator('footer').hover();
    await p.keyboard.press(key);
    await p.waitForTimeout(150);
    state = await focus();
    assert.deepEqual(state, { menu: 'studio-menu-file', summary: true, open: [] }, key + ': ' + JSON.stringify(state));
  }
  // Alt como modificador (Alt+seta) não leva o foco ao menu.
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.down('Alt');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.up('Alt');
  await p.waitForTimeout(150);
  assert.equal((await focus()).menu, null, 'Alt usado com outra tecla focou o menu');
  assert.deepEqual(errors, []);
  console.log('menu-keyboard-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
