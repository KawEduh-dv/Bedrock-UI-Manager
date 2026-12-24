// INS-020: Esc cancela o arraste e a digitação, campo focado seleciona texto e Shift é rápido.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-scrub-esc-'));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'scrub-esc.json',
      text: JSON.stringify({
        namespace: 'scrub_esc',
        main: { type: 'panel', size: [320, 180], controls: [{ target: { type: 'image', size: [80, 40], alpha: 0.5, layer: 3 } }] },
      }),
    });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'target'));
  });
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  const state = () =>
    page.evaluate(() => {
      const d = window.studioTest.getDocument(),
        target = d.data.main.controls[0].target;
      return { alpha: target.alpha, layer: target.layer, undo: d.undoStack.length, dirty: d.dirty };
    });
  const start = await state();
  const alpha = page.locator('#inspector input[aria-label="Propriedade alpha"]');
  await alpha.scrollIntoViewIfNeeded();
  assert.equal(await alpha.evaluate(e => getComputedStyle(e).cursor), 'ew-resize', 'O campo sem foco mostra que pode ser arrastado');
  const drag = async (input, dx) => {
    const box = await input.boundingBox(),
      y = box.y + box.height / 2,
      x = box.x + box.width * 0.4;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 8 });
  };
  // 1. Esc no meio do arraste devolve o valor e não grava ao soltar.
  await drag(alpha, 40);
  assert.notEqual(await alpha.inputValue(), '0.5', 'O arraste mexe no campo antes do Esc');
  await page.keyboard.press('Escape');
  assert.equal(await alpha.inputValue(), '0.5', 'Esc devolve o valor de antes');
  await page.mouse.up();
  assert.deepEqual(await state(), start, 'Soltar depois do Esc não grava');
  // 2. Campo já focado: o mouse seleciona o texto, sem mudar o valor.
  const focused = page.locator('#inspector input[aria-label="Propriedade alpha"]');
  await focused.click();
  await drag(focused, 40);
  await page.mouse.up();
  assert.equal(await focused.inputValue(), '0.5', 'Arrastar no campo focado não muda o valor');
  assert.deepEqual(await state(), start);
  // 3. Esc na digitação devolve o texto de antes e a prévia.
  await focused.fill('0.9');
  await page.keyboard.press('Escape');
  assert.equal(await focused.inputValue(), '0.5', 'Esc desfaz a digitação');
  await page.locator('#inspector input[aria-label="Propriedade layer"]').click();
  assert.deepEqual(await state(), start, 'Sair do campo depois do Esc não grava');
  // 4. Shift é rápido: 8 px depois do início valem 20 passos de 0,01.
  await page.locator('#tree-search').focus();
  const fresh = page.locator('#inspector input[aria-label="Propriedade alpha"]');
  await page.keyboard.down('Shift');
  await drag(fresh, 8);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await page.waitForTimeout(200);
  const fast = await state();
  assert.equal(fast.alpha, 0.7, 'Shift multiplica o passo por 10: ' + JSON.stringify(fast));
  assert.equal(fast.undo, start.undo + 1, 'O arraste vira uma edição só');
  assert.deepEqual(errors, []);
  console.log('PASS Arraste numérico: Esc cancela arraste e digitação, campo focado seleciona texto, Shift rápido.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
