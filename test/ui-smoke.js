import {runCommand,openTreeFile,openQuickInsert} from './ui-commands.js';
import {testResults,requireVanillaBase} from './environment.js';
import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
await requireVanillaBase();
import path from 'node:path';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bedrock-studio-ui-'));
const env = { ...process.env, STUDIO_TEST: '1' }; delete env.ELECTRON_RUN_AS_NODE;
const executablePath = process.env.STUDIO_EXECUTABLE;
const app = await electron.launch({ executablePath, args: [...(executablePath ? [] : ['.']), '--user-data-dir=' + path.join(temp, 'profile')], cwd: process.cwd(), env, timeout: 60000 });
try {
  const page = await app.firstWindow();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.waitForFunction(() => window.studioTest?.getDocument().valid);
  await page.waitForFunction(() => window.studioTest.ready, null, { timeout: 60000 });
  assert.equal(await page.locator('.node-row').count(), 5);
  await page.getByRole('button', { name: 'title', exact: true }).click();
  const text = page.getByRole('textbox',{name:'Texto do label',exact:true});
  await text.fill('Teste de edição'); await page.getByRole('button',{name:'Aplicar texto ao JSON',exact:true}).click();
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[1].title.text), 'Teste de edição');
  await page.locator('#undo').click();
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[1].title.text), 'Bedrock UI Manager');
  await page.locator('#redo').click();
  await page.locator('#duplicate').click(); assert.equal(await page.locator('.node-row').count(), 6);
  await page.locator('#delete').click(); assert.equal(await page.locator('.node-row').count(), 5);
  await page.evaluate(() => {
    window.studioTest.editor.dispatch({ changes: { from: 0, to: window.studioTest.editor.state.doc.length, insert: '{"broken":' } });
  });
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().text), '{"broken":');
  await page.locator('.issue.error').first().waitFor();
  await page.locator('#undo').click();
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().valid), true);
  // An actual native save dialog is replaced only inside this test process.
  const target = path.join(temp, 'saved.json');
  await app.evaluate(({ dialog }, target) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: target }); }, target);
  await page.locator('#save').click();
  await page.waitForFunction(() => !window.studioTest.getDocument().dirty);
  const saved = await fs.readFile(target, 'utf8'); assert.match(saved, /Teste de edição/);
  await runCommand(page,'samples');
  await page.waitForFunction(() => window.studioTest.assets.files.length > 200, { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#filecount').textContent.length > 0);
  await openTreeFile(page,'ui/achievement_screen.json');await page.waitForFunction(()=>window.studioTest.getDocument().data.namespace==='achievement');await page.locator('dialog.operation-preview').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().readOnly), true);
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.namespace), 'achievement');
  await page.locator('#file-search').fill('textures/ui/');
  await page.locator('.addon-file-row.is-file').filter({ has: page.locator('.addon-file-glyph.image') }).first().click();
  await page.locator('#asset-preview img').waitFor();
  await page.locator('#new').click();
  await openQuickInsert(page); await page.getByRole('button', { name: 'Texto', exact: true }).click(); await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[0].label.type), 'label');
  // Pointer manipulation changes the actual JSON, with one undo step per drag.
  await page.evaluate(() => window.studioTest.settings.set('guides', false));
  const [from, to] = await page.evaluate(() => { const c = window.studioTest.getPreview().coordinates(), n = window.studioTest.getScene().items.find(n => n.runtimeName === 'label'); return [c.toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 }), c.toClient({ x: n.x + n.w / 2 + 10, y: n.y + n.h / 2 + 10 })]; });
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[0].label.offset), [10, 10]);
  await page.locator('#undo').click();
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().data.main.controls[0].label.offset), undefined);
  await page.locator('#split').click();
  assert.deepEqual(errors, []);
  // Some Windows GPU drivers do not capture a hidden renamed packaged EXE.
  // Source-run capture is used for visual QA; the packaged run checks behavior.
  if (!executablePath) await page.screenshot({ path: testResults+'smoke.png' });
  console.log('UI PASS: inspector/code sync, undo/redo, duplicate/delete, invalid source retention, native save, sample pack index/open, asset preview, templates, canvas drag/undo, no renderer errors.');
} finally {
  await app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.destroy(); });
  await app.close(); await fs.rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 500 });
}
