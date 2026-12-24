// UX-11: o menu Editar traz Copiar, Recortar, Colar, Duplicar e Excluir com o atalho ao lado, e
// cada item age sobre o controle selecionado como o atalho de teclado.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-edit-menu-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1450, height: 1000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'menu-editar.json',
      text: JSON.stringify({
        namespace: 'menu_editar',
        root: {
          type: 'panel',
          size: [200, 100],
          controls: [{ caixa: { type: 'image', texture: 'textures/ui/white', size: [40, 20] } }],
        },
      }),
    });
    t.select(['root', 'controls', 0, 'caixa']);
  });
  const children = () => p.evaluate(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length);
  const menu = p.locator('#studio-menu-edit');
  const item = name => menu.getByRole('menuitem', { name, exact: true });
  await menu.locator('summary').click();
  const expected = { Copiar: 'Ctrl+C', Recortar: 'Ctrl+X', Colar: 'Ctrl+V', Duplicar: 'Ctrl+D', Excluir: 'Delete' };
  for (const [name, shortcut] of Object.entries(expected)) {
    await item(name).waitFor({ timeout: 5000 });
    assert.equal(await item(name).getAttribute('aria-keyshortcuts'), shortcut, name);
  }
  // Cada nome aparece uma vez no menu.
  const names = await menu.getByRole('menuitem').allTextContents();
  for (const name of Object.keys(expected))
    assert.equal(names.filter(text => text.startsWith(name)).length, 1, name + ' repetido');
  await item('Duplicar').click();
  await p.waitForFunction(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length === 2);
  await menu.locator('summary').click();
  await item('Excluir').click();
  await p.waitForFunction(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length === 1);
  await p.evaluate(() => window.studioTest.select(['root', 'controls', 0, 'caixa']));
  await menu.locator('summary').click();
  await item('Copiar').click();
  await p.evaluate(() => window.studioTest.select(['root']));
  await menu.locator('summary').click();
  await item('Colar').click();
  // Colar pode abrir o diálogo de transferência; confirma se ele aparecer.
  const confirm = p.locator('dialog[open]').getByRole('button', { name: /^(Colar|Confirmar|Aplicar)/ });
  if (await confirm.count()) await confirm.first().click();
  await p.waitForFunction(() => JSON.parse(window.studioTest.getDocument().text).root.controls.length === 2);
  assert.equal(await children(), 2);
  assert.deepEqual(errors, []);
  console.log('edit menu ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
