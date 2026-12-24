// BIB-20: os guias de uso aparecem dentro da Biblioteca do aplicativo, sem abrir arquivo externo.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-library-guides-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1450, height: 1050 });
  await p.route('https://**', route => route.abort());
  await p.locator('#studio-menu-help > summary').click();
  await p.locator('[data-command-for="reference-learning"]').click();
  const book = p.locator('#reference-book');
  await book.waitFor({ state: 'visible' });
  await book.getByRole('searchbox').fill('exportar pasta');
  await book.locator('[data-entry="guide:doc-folder-export-guide"]').click();
  const detail = book.locator('.reference-detail');
  await detail.getByRole('heading', { name: 'Exportar uma UI para uma pasta', exact: true }).waitFor();
  // Guia só com parágrafos: todos aparecem, não só o primeiro.
  await detail.getByText('Registrar a UI não basta para ela aparecer no jogo', { exact: false }).waitFor();
  assert.equal(await detail.getByText('ainda não possui demonstração', { exact: false }).count(), 0);
  assert.equal(await book.locator('.reference-canvas').isVisible(), false);
  await book.getByRole('searchbox').fill('Ações e animações');
  await book.locator('[data-entry="guide:doc-actions-tutorial"]').click();
  await detail.getByRole('heading', { name: /Botão que toca uma animação/ }).waitFor();
  assert.ok((await detail.locator('.reference-steps li').count()) >= 10);
  assert.doesNotMatch(await detail.innerText(), /\*\*/);
  assert.deepEqual(errors, []);
  console.log('library guides ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
