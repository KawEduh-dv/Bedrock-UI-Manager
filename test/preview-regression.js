import {testResults} from './environment.js';
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-regression-'));
const env = { ...process.env, STUDIO_TEST: '1' }; delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ executablePath: process.env.STUDIO_EXECUTABLE, args: [...(process.env.STUDIO_EXECUTABLE ? [] : ['.']), '--user-data-dir=' + path.join(temp, 'profile')], env });
try {
  const page = await app.firstWindow(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 60000 });
  for (const name of ['server_form', 'hud_screen', 'play_screen', 'inventory_screen', 'cartography_screen', 'furnace_screen', 'anvil_screen', 'chest_screen', 'how_to_play_screen']) {
    await page.evaluate(async name => { const f = window.studioTest.assets.files.find(f => f.relative === 'ui/' + name + '.json'); window.studioTest.addDocument(await window.studio.read(f.path)); }, name);
    await page.waitForTimeout(500);
    const stats = await page.evaluate(() => { const s = window.studioTest.getScene(); return { nodes: s.items.length, images: s.items.filter(n => n.value.type === 'image' && window.studioTest.assets.images.get(n.value.texture)?.naturalWidth).length, graphics: s.items.filter(n => ['image','label','custom'].includes(n.value.type) && n.w > 0 && n.h > 0 && n.x < 480 && n.y < 270 && n.x + n.w > 0 && n.y + n.h > 0 && n.alpha > 0).length }; });
    console.log(name, stats); assert(stats.graphics > 3, name + ' is empty');
    await page.locator('#fit').click(); if (!process.env.STUDIO_EXECUTABLE) await page.screenshot({ path: testResults+'preview-' + name + '.png' });
  }
  // Native close: cancel keeps the window, discard closes it. No real file changed.
  await page.evaluate(() => { window.studioTest.getDocument().setText(window.studioTest.getDocument().text + '\n'); window.studioTest.render(); });
  await app.evaluate(({dialog}) => { dialog.showMessageBox = async () => ({response:2}); });
  await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].close()); await page.waitForTimeout(150); assert(!page.isClosed());
  assert.deepEqual(errors, []);
  await app.evaluate(({dialog}) => { dialog.showMessageBox = async () => ({response:1}); });
  const closed = page.waitForEvent('close'); await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].close()); await closed;
  console.log('PASS broad preview audit and native close cancel/discard');
} finally { await app.close().catch(() => {}); await fs.rm(temp, {recursive:true,force:true,maxRetries:4,retryDelay:500}); }
