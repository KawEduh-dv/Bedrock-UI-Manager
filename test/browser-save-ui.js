// Versão de navegador: Baixar JSON é a única saída do arquivo, então aba sem alterações também baixa.
// O teste serve a pasta dist sozinho e usa o Chrome ou o Edge da máquina.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchWebBrowser, serveBuild } from './environment.js';

const web = await serveBuild();
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-navegador-'));
const browser = await launchWebBrowser();
try {
  const file = path.join(temp, 'solto.json'),
    text = JSON.stringify({ namespace: 'web', main: { type: 'label', text: 'Inicial', size: [100, 20] } });
  await fs.writeFile(file, text);
  const page = await browser.newPage({ acceptDownloads: true }),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('bedrock-onboarding-v1', JSON.stringify({ dismissed: true })));
  await page.goto(web.url);
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 60000 });
  assert.equal(await page.evaluate(() => window.studio.platform), 'browser');
  const chooser = page.waitForEvent('filechooser');
  await page.evaluate(() => document.getElementById('open').click());
  await (await chooser).setFiles(file);
  await page.waitForFunction(() => window.studioTest.getDocument().data?.namespace === 'web', null, {
    timeout: 30000,
  });
  const download = async () => {
    const event = page.waitForEvent('download', { timeout: 10000 });
    await page.evaluate(() => document.getElementById('save').click());
    return fs.readFile(await (await event).path(), 'utf8');
  };
  assert.equal(await page.evaluate(() => window.studioTest.getDocument().dirty), false);
  assert.equal(await download(), text, 'aba sem alterações precisa baixar o arquivo');
  await page.evaluate(() => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], 'Editado');
    t.render();
  });
  assert.equal(JSON.parse(await download()).main.text, 'Editado');
  assert.deepEqual(errors, []);
  console.log('PASS Baixar JSON baixa com e sem alterações na versão de navegador');
} finally {
  await browser.close();
  await web.close();
  await fs.rm(temp, { recursive: true, force: true }).catch(() => {});
}
