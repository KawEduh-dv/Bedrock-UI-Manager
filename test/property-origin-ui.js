// INS-023: "Ver origem" mostra de onde vem o valor sem mudar o alcance da edição,
// e o livro abre a biblioteca de referência offline.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-property-origin-'));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'property-origin.json',
      text: JSON.stringify({
        namespace: 'origem',
        card: { type: 'image', texture: 'textures/ui/white', size: [40, 20] },
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [{ 'a@origem.card': { offset: [0, 0] } }, { 'b@origem.card': { offset: [0, 40] } }],
        },
      }),
    });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'a'));
  });
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  await page.getByRole('button', { name: 'Ver origem de size', exact: true }).click();
  const dialog = page.locator('dialog.property-origin');
  await dialog.waitFor({ timeout: 5000 });
  const text = await dialog.textContent();
  assert.match(text, /property-origin\.json/, 'Mostra o arquivo de origem');
  assert.match(text, /\[40,20\]/, 'Mostra o valor guardado lá');
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
  // Depois de ver a origem, editar size continua mexendo só nesta instância.
  const width = page.locator('#inspector input[aria-label="size X"]');
  await width.fill('60');
  await width.press('Tab');
  await page.waitForTimeout(200);
  const data = await page.evaluate(() => window.studioTest.getDocument().data);
  assert.deepEqual(data.card.size, [40, 20], 'A definição compartilhada não muda: ' + JSON.stringify(data));
  assert.equal(data.main.controls[0]['a@origem.card'].size?.[0], 60, 'A instância recebe o valor');
  assert.equal(data.main.controls[1]['b@origem.card'].size, undefined, 'A outra instância não muda');
  // O livro abre o verbete da biblioteca offline, sem sair do aplicativo.
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  await page.getByRole('button', { name: 'Abrir documentação de size', exact: true }).first().click();
  const book = await page.evaluate(() => {
    const r = window.studioTest.referenceBook;
    return { open: !!r.dialog?.open, text: r.dialog?.textContent?.slice(0, 4000) || '' };
  });
  assert.equal(book.open, true, 'A biblioteca de referência abre');
  assert.match(book.text, /size/);
  assert.deepEqual(errors, []);
  console.log('PASS Ver origem não muda o alcance da edição e o livro abre a referência offline.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
