import {runCommand,openTreeFile} from './ui-commands.js';
import {testResults,requireVanillaBase} from './environment.js';
import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
await requireVanillaBase();
import os from 'node:os';
import { zipSync, strToU8, unzipSync, strFromU8 } from 'fflate';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-features-ui-'));
const env = { ...process.env, STUDIO_TEST: '1' }; delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({ executablePath: process.env.STUDIO_EXECUTABLE, args: [...(process.env.STUDIO_EXECUTABLE ? [] : ['.']), '--user-data-dir=' + path.join(temp, 'profile')], cwd: process.cwd(), env });
try {
  const page = await app.firstWindow(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 60000 });
  for (const name of ['how_to_play_screen', 'chest_screen']) {
    await page.evaluate(async name => {
      const file = window.studioTest.assets.files.find(f => f.relative === 'ui/' + name + '.json');
      window.studioTest.addDocument(await window.studio.read(file.path));
    }, name);
    await page.waitForFunction(() => window.studioTest.getScene().items.filter(n => n.value.type === 'image' && !n.hidden && !n.stateHidden && !n.editorHidden && n.alpha > 0 && /\.(png|jpe?g)$/i.test(window.studioTest.assets.texturePath(n.value.texture) || '')).every(n => ['ready', 'error', 'missing'].includes(window.studioTest.assets.imageStatus.get(n.value.texture)?.state)), null, { timeout: 30000 });
    const stats = await page.evaluate(() => {
      const s = window.studioTest.getScene();
      return { nodes: s.items.length, images: s.items.filter(n => n.value.type === 'image' && window.studioTest.assets.images.get(n.value.texture)?.naturalWidth).length, localized: s.items.some(n => n.value.text === 'Inventário' || n.value.text === 'Em movimento'), unresolved: s.warnings.filter(w => w.includes('Referência não resolvida: ') && !w.includes('$')) };
    });
    console.log(name, stats); assert(stats.nodes > 100 && stats.images > 10 && stats.localized); assert.deepEqual(stats.unresolved, []);
    await page.locator('#fit').click();
    if (!process.env.STUDIO_EXECUTABLE) await page.screenshot({ path: testResults + name + '.png' });
  }
  const archive = path.join(temp, 'custom.zip');
  await fs.writeFile(archive, zipSync({ 'pack/ui/test.json': strToU8(JSON.stringify({ namespace: 'zip_test', 'main@common.base_screen': { $screen_content: 'zip_test.body' }, body: { type: 'panel', size: [200, 100], controls: [{ bg: { type: 'image', texture: 'textures/ui/dialog_background_hollow_1', size: ['100%', '100%'] } }, { title: { type: 'label', text: 'custom.key', size: [100, 20] } }] } })), 'pack/texts/pt_BR.lang': strToU8('custom.key=Imagem do ZIP') }));
  await app.evaluate(({ dialog }, archive) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [archive] }); }, archive);
  await runCommand(page,'archive');
  await page.waitForFunction(() => window.studioTest.assets.files.some(f => f.relative === 'ui/test.json'));
  await openTreeFile(page,'ui/test.json');
  await page.waitForFunction(() => window.studioTest.getScene().items.some(n => n.value.text === 'Imagem do ZIP'), null, { timeout: 15000 });
  const sourceImage = await page.evaluate(() => window.studioTest.assets.texturePath('textures/ui/White'));
  const image = path.join(temp, 'custom.png'); await fs.copyFile(sourceImage, image);
  await app.evaluate(({ dialog }, image) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [image] }); }, image);
  await runCommand(page,'resources'); await page.locator('#custom-image-path').fill('textures/ui/custom.png'); await page.locator('#import-image').click();
  await page.waitForFunction(() => !!window.studioTest.assets.texturePath('textures/ui/custom'));
  const output = path.join(temp, 'export.zip');
  await app.evaluate(({ dialog }, output) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: output }); }, output);
  await page.locator('#export-zip').click();await page.getByRole('dialog',{name:'Compatibilidade da exportação',exact:true}).getByRole('button',{name:'Continuar exportação',exact:true}).click();
  await page.waitForFunction(() => document.querySelector('#toast').textContent.startsWith('ZIP exportado:'));
  const entries = unzipSync(new Uint8Array(await fs.readFile(output)));
  assert(entries['textures/ui/custom.png']); assert.equal(strFromU8(entries['texts/pt_BR.lang']), 'custom.key=Imagem do ZIP');
  await page.locator('#close-resources').click();
  await page.evaluate(() => window.studioTest.addDocument({ text: JSON.stringify({ namespace: 'simulation', main: { type: 'panel', size: [200, 100], controls: [{ title: { type: 'label', text: '#title_text', alpha: '$opacity', visible: '#show_title', size: [180, 20] } }] } }) }));
  const originalText = await page.evaluate(() => window.studioTest.getDocument().text);
  await page.locator('#simulation-tab').click();
  const search = page.locator('#simulation>input');
  await search.fill('#title_text');
  await page.locator('[data-parameter="#title_text"] input[aria-label="#title_text"]').fill('Título ao vivo');
  await page.waitForFunction(() => window.studioTest.getScene().items.some(n => n.value.text === 'Título ao vivo'));
  await search.fill('#show_title');
  const show = page.locator('[data-parameter="#show_title"]'); await show.locator('select').selectOption('boolean');
  await show.locator('input[type=checkbox]').check();
  await page.waitForFunction(() => window.studioTest.getScene().items.some(n => n.name === 'title'));
  await show.locator('input[type=checkbox]').uncheck();
  await page.waitForFunction(() => !window.studioTest.getScene().items.some(n => n.name === 'title'));
  await show.locator('input[type=checkbox]').check();
  await search.fill('$opacity');
  const opacity = page.locator('[data-parameter="$opacity"]'); await opacity.locator('select').selectOption('slider');
  await opacity.locator('input[type=number][aria-label="$opacity"]').fill('0.35');
  await page.waitForFunction(() => window.studioTest.getScene().items.some(n => n.name === 'title' && n.alpha === 0.35));
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().text), originalText);
  if (!process.env.STUDIO_EXECUTABLE) await page.screenshot({ path: testResults+'simulation.png' });
  assert.deepEqual(errors, []);
  console.log('Features UI PASS: automatic vanilla base, How to Play/chest graphics, LANG, namespaces, ZIP wrapper import, image copy, ZIP export, live text/boolean/slider simulation without JSON mutation.');
} finally {
  await app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.destroy(); }); await app.close();
  assert(temp.startsWith(path.join(os.tmpdir(), 'bui-features-ui-'))); await fs.rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 500 });
}
