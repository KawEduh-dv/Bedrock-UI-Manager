// BIB-12 e BIB-13: a ajuda do Inspector e do hover abre a entrada local da Biblioteca, e a fonte online
// abre exatamente o endereço exibido, inclusive para nomes com dígitos e maiúsculas.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-local-help-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await launchTestApp({ temp, env }),
  failures = [];
const check = (id, ok, detail) => {
  console.log((ok ? 'ok ' : 'FALHA ') + id + (detail ? ' ' + JSON.stringify(detail) : ''));
  if (!ok) failures.push(id + (detail ? ' ' + JSON.stringify(detail) : ''));
};
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
  await p.setViewportSize({ width: 1450, height: 950 });
  await app.app.evaluate(({ shell }) => {
    globalThis.openedURLs = [];
    shell.openExternal = async url => {
      globalThis.openedURLs.push(url);
    };
  });
  const opened = () => app.app.evaluate(() => globalThis.openedURLs.slice());
  const book = p.getByRole('dialog', { name: 'Biblioteca de referência offline', exact: true });
  const closeBook = () => p.evaluate(() => window.studioTest.referenceBook.dialog.close());
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'local_help.json',
      text: JSON.stringify(
        {
          namespace: 'local_help',
          main: {
            type: 'panel',
            size: [320, 180],
            controls: [
              {
                caption: {
                  type: 'label',
                  text: 'Ajuda',
                  text_alignment: 'left',
                  font_type: 'smooth',
                  studio_custom_value: 1,
                  color1: [1, 1, 1, 1],
                },
              },
            ],
          },
        },
        null,
        2,
      ),
    });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'caption'));
  });

  // BIB-13: o ícone do Inspector abre a entrada local, sem chamar o navegador.
  const heading = p.locator('#inspector .property-editor[data-property=text_alignment]>.property-editor-heading');
  await heading.waitFor();
  await heading.getByRole('button', { name: 'Abrir documentação de text_alignment', exact: true }).click();
  const local = await book
    .waitFor({ timeout: 5000 })
    .then(() => p.evaluate(() => window.studioTest.referenceBook.selectedId))
    .catch(() => null);
  check('BIB-13 Inspector abre a entrada local', local === 'property:text_alignment' && !(await opened()).length, {
    local,
    opened: await opened(),
  });
  if (local) {
    const detail = await book.locator('.reference-detail h3').first().textContent();
    check('BIB-13 entrada mostrada', detail === 'text_alignment', detail);
    await closeBook();
  }

  // BIB-13: propriedade adicional conhecida pelo catálogo tem ajuda; desconhecida avisa que é preservada.
  // font_type ganhou campo próprio no INS-018; color1 (custom render) continua sem campo num label.
  await p.evaluate(() => {
    const extra = document.querySelector('#inspector details[data-inspector-group=additional]');
    if (extra) extra.open = true;
  });
  const extra = p.locator('#inspector details[data-inspector-group=additional]');
  const extraHelp = extra.getByRole('button', { name: 'Abrir documentação de color1', exact: true });
  const hasExtraHelp = (await extraHelp.count()) === 1;
  check('BIB-13 ajuda nas propriedades adicionais', hasExtraHelp);
  if (hasExtraHelp) {
    await extraHelp.click();
    await book.waitFor({ timeout: 5000 });
    check(
      'BIB-13 propriedade adicional abre a entrada',
      (await p.evaluate(() => window.studioTest.referenceBook.selectedId)) === 'property:color1',
    );
    await closeBook();
  }
  check(
    'BIB-13 propriedade desconhecida explicada',
    (await extra.innerText().catch(() => '')).includes('Propriedade fora do catálogo'),
  );

  // BIB-12: a fonte online abre o endereço exibido, inclusive para color1, ttsSectionContainer e looping.
  for (const name of ['color1', 'ttsSectionContainer', 'looping', 'size']) {
    await p.evaluate(() => window.studioTest.referenceBook.open());
    await p.evaluate(name => {
      const book = window.studioTest.referenceBook;
      book.select(book.catalog.find(row => row.id === 'property:' + name));
    }, name);
    const shown = await p.evaluate(() => window.studioTest.referenceBook.selectedEntry?.source);
    const count = (await opened()).length;
    await book.getByRole('button', { name: 'Abrir fonte online', exact: true }).click();
    await p.waitForTimeout(300);
    const urls = await opened();
    check('BIB-12 fonte de ' + name, urls.length === count + 1 && urls.at(-1) === shown, {
      shown,
      opened: urls.slice(count),
    });
    await closeBook();
  }

  // BIB-12 e BIB-13 no hover do código: color1 abre a fonte exibida sem erro, e há atalho para a Biblioteca.
  await p.locator('#code').click();
  await p.waitForFunction(() => window.studioTest.editor.workspace?.editor.getModel());
  const point = await p.evaluate(() => {
    const e = window.studioTest.editor;
    return e.coordsAtPos(e.state.doc.toString().indexOf('"color1"') + 3);
  });
  await p.mouse.move(point.left + 1, point.top + 5);
  const hover = p.locator('.monaco-hover:not(.hidden)').first();
  await hover.waitFor();
  const before = (await opened()).length;
  await hover.getByRole('link', { name: 'Abrir documentação desta propriedade', exact: true }).click();
  await p.waitForTimeout(300);
  const color1 = await p.evaluate(() => window.studioTest.referenceBook.catalog.find(r => r.id === 'property:color1').source);
  check('BIB-12 hover de color1', (await opened()).slice(before).at(-1) === color1, (await opened()).slice(before));
  await p.mouse.move(10, 10);
  await p.mouse.move(point.left + 1, point.top + 5);
  await hover.waitFor();
  const localLink = hover.getByRole('link', { name: 'Abrir na Biblioteca', exact: true });
  if ((await localLink.count()) === 1) {
    await localLink.click();
    await book.waitFor({ timeout: 5000 });
    check(
      'BIB-13 hover abre a entrada local',
      (await p.evaluate(() => window.studioTest.referenceBook.selectedId)) === 'property:color1',
    );
    await closeBook();
  } else check('BIB-13 hover abre a entrada local', false, 'sem link');
  check('sem erros de página', errors.length === 0, errors);
  assert.deepEqual(failures, []);
  console.log('PASS ajuda local no Inspector e no hover; fonte online igual à exibida');
} finally {
  await app.close();
  if (temp.startsWith(path.join(os.tmpdir(), 'studio-local-help-')))
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
