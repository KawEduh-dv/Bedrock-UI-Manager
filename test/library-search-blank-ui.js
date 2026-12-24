// BIB-30: a busca com só espaços se comporta como a busca vazia (categorias fechadas, na ordem do
// livro). BIB-31: "scroll" traz scroll_view em primeiro. BIB-27: a demonstração de localize usa os
// mesmos arquivos de idioma da prévia principal.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-library-blank-')),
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
  const book = p.locator('#reference-book'),
    search = book.getByRole('searchbox');
  await book.waitFor({ state: 'visible' });
  const groups = () =>
    book.evaluate(root =>
      [...root.querySelectorAll('.reference-group')].map(group => ({ id: group.dataset.group, open: group.open })),
    );
  await search.fill('');
  const empty = await groups();
  await search.fill('   ');
  await p.waitForTimeout(300);
  const blank = await groups();
  assert.deepEqual(
    blank.map(group => group.id),
    empty.map(group => group.id),
    'só espaços mudou a ordem das categorias',
  );
  assert.ok(blank.filter(group => group.open).length <= 1, 'só espaços abriu ' + blank.filter(g => g.open).length + ' categorias');
  await search.fill('a');
  await p.waitForTimeout(300);
  const status = await book.locator('.reference-status, [role="status"]').first().textContent().catch(() => '');
  const [found, total] = (status.match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1).map(Number);
  assert.ok(found && total && found < total / 2, 'uma letra trouxe ' + status);
  await search.fill('scroll');
  await p.waitForTimeout(300);
  assert.equal(await book.locator('.reference-entry').first().getAttribute('data-entry'), 'control:scroll_view');
  await search.fill('localize');
  await book.locator('[data-entry="property:localize"]').click();
  await p.waitForFunction(() => window.studioTest.referenceBook.demoScene?.items.some(n => n.runtimeName === 'reference'));
  const localized = await p.evaluate(() => {
    const t = window.studioTest,
      items = t.referenceBook.demoScene.items,
      text = name => items.find(n => n.runtimeName === name)?.value.text;
    return { example: text('example'), reference: text('reference'), expected: t.assets.translate('gui.done') };
  });
  assert.equal(localized.example, 'gui.done');
  assert.equal(localized.reference, localized.expected, 'a demonstração não usa o idioma carregado');
  console.log('idioma carregado:', localized.expected !== 'gui.done');
  assert.deepEqual(errors, []);
  console.log('library search blank ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
