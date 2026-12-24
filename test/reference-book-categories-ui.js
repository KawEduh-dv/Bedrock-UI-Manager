// BIB-08: the Library opens on the requested entry, shows each category once and
// keeps the entry the person chose across a search and a reopen.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-reference-categories-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
  await p.setViewportSize({ width: 1450, height: 1050 });
  await p.route('https://**', route => route.abort());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  const book = p.locator('#reference-book');
  const open = async () => {
    await p.locator('#studio-menu-help > summary').click();
    await p.locator('[data-command-for="reference-learning"]').click();
    await book.waitFor({ state: 'visible' });
  };
  const selected = () => p.evaluate(() => window.studioTest.referenceBook.selectedEntry?.id);
  await open();
  assert.equal(await selected(), 'property:size');
  assert.equal(await book.locator('[data-entry="property:size"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await book.locator('.reference-pages').count(), 0);
  const groups = await book.locator('.reference-list > details').evaluateAll(nodes => nodes.map(n => n.dataset.group));
  assert.deepEqual(groups, [...new Set(groups)]);
  for (const group of ['property', 'control', 'binding', 'animation', 'recipe']) assert.ok(groups.includes(group), group);
  assert.deepEqual(groups.slice(0, 5), ['property', 'control', 'binding', 'animation', 'recipe']);
  // A closed category fills in when opened.
  const recipes = book.locator('.reference-list > details[data-group="recipe"]');
  assert.equal(await recipes.evaluate(n => n.open), false);
  await recipes.locator('summary').first().click();
  await recipes.locator('[data-entry="recipe:button_fade_in"]').waitFor();
  // Choose offset, search something else, clear: offset comes back.
  await book.locator('[data-entry="property:offset"]').click();
  assert.equal(await selected(), 'property:offset');
  await book.getByRole('searchbox').fill('flip_book');
  assert.notEqual(await selected(), 'property:offset');
  await book.getByRole('searchbox').fill('');
  assert.equal(await selected(), 'property:offset');
  assert.equal(await book.locator('[data-entry="property:offset"]').getAttribute('aria-pressed'), 'true');
  // Search, close and reopen: still offset.
  await book.getByRole('searchbox').fill('cor');
  await book.getByRole('button', { name: 'Fechar', exact: true }).click();
  await book.waitFor({ state: 'hidden' });
  await open();
  assert.equal(await selected(), 'property:offset');
  assert.equal(await book.getByRole('searchbox').inputValue(), '');
  assert.deepEqual(errors, []);
  console.log('PASS Library opens on size, groups each category once without pages and keeps the chosen entry.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
