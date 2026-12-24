import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

// Dois avisos seguidos ficam no histórico; uma promessa rejeitada sem tratamento vira falha com
// texto amigável, tipo visível e detalhe técnico só para copiar.
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-notice-history-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    window.studioTest.toastArea.note('Primeiro aviso de teste');
    window.studioTest.toastArea.note('Segundo aviso de teste');
  });
  await p.evaluate(() => {
    Promise.reject(new TypeError("Cannot read properties of undefined (reading 'get')"));
  });
  const toast = p.locator('#toast');
  await p.waitForFunction(() => document.getElementById('toast').getAttribute('data-severity') === 'error', null, {
    timeout: 10000,
  });
  const text = await toast.textContent();
  assert.match(text, /erro inesperado/);
  assert(!/Cannot read properties/.test(text), text);
  assert.equal(await toast.getByRole('button', { name: 'Copiar detalhe técnico', exact: true }).count(), 1);
  await p.getByRole('button', { name: /^Avisos recentes/ }).click();
  const panel = p.getByRole('region', { name: 'Avisos recentes', exact: true });
  const items = await panel.locator('li').allTextContents();
  assert.equal(items.length, 3, JSON.stringify(items));
  assert.match(items[0], /^Falha.*erro inesperado/);
  assert(!/Cannot read properties/.test(items[0]), items[0]);
  assert.match(items[1], /^Aviso.*Segundo aviso de teste/);
  assert.match(items[2], /^Aviso.*Primeiro aviso de teste/);
  assert.equal(await panel.getByRole('button', { name: 'Copiar detalhe técnico', exact: true }).count(), 1);
  await p.keyboard.press('Escape');
  console.log('notice history: dois avisos no histórico e falha amigável com detalhe copiável');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
