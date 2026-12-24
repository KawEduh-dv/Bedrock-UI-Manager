// UX-21: cada comando aparece uma vez por menu, sem pares com o mesmo efeito, sem item morto e com
// nomes que dizem o que abrem. Também confere a lista de instâncias, que mostrava "[undefined]".
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-menu-commands-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.onboarding, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1550, height: 980 });
  // Nome visível de cada botão dos menus, sem o atalho mostrado ao lado.
  const inventory = await p.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('.studio-menubar > details[id^="studio-menu-"]')].map(menu => [
        menu.id.replace('studio-menu-', ''),
        [...menu.querySelectorAll('button')]
          .filter(button => !button.closest('dialog'))
          .map(button => {
            const copy = button.cloneNode(true);
            copy.querySelector('.studio-menu-shortcut')?.remove();
            return copy.textContent.trim() || button.getAttribute('aria-label') || '';
          })
          .filter(Boolean),
      ]),
    ),
  );
  if (process.env.MENU_INVENTORY) console.log(JSON.stringify(inventory));
  const repeated = [];
  for (const [menu, labels] of Object.entries(inventory))
    for (const label of new Set(labels))
      if (labels.filter(other => other === label).length > 1) repeated.push(menu + ': ' + label);
  assert.deepEqual(repeated, [], 'itens repetidos\n' + JSON.stringify(inventory, null, 1));
  const all = Object.values(inventory).flat();
  // Pares com o mesmo efeito: só um de cada fica.
  for (const pair of [
    ['Padrão', 'Restaurar layout padrão'],
    ['Preview ampliado', 'Maximizar preview'],
    ['Subinterfaces / contexto', 'Cenários desta UI'],
  ])
    assert.equal(pair.filter(label => all.includes(label)).length, 1, pair.join(' / '));
  // Item sem efeito visível e nomes enganosos.
  for (const label of ['Ferramentas secundárias', 'Presets', 'Editor de texturas'])
    assert.ok(!all.includes(label), label);
  assert.ok(inventory.view.includes('Ferramentas de desenho'));
  assert.equal(all.filter(label => label === 'Central de Aprendizado').length, 1, 'Central de Aprendizado repetida');
  assert.ok(inventory.resources.includes('Texturas'));
  // Ferramentas de desenho no menu Exibir esconde e mostra as ferramentas de desenho.
  await p.locator('#studio-menu-view > summary').click();
  const drawToggle = p.locator('#studio-menu-view').getByRole('button', { name: 'Ferramentas de desenho', exact: true });
  await drawToggle.click();
  await p.waitForFunction(() => !document.querySelector('.studio-tool-rail')?.offsetParent);
  if (!(await drawToggle.isVisible())) await p.locator('#studio-menu-view > summary').click();
  await drawToggle.click();
  await p.waitForFunction(() => !!document.querySelector('.studio-tool-rail')?.offsetParent);
  // Instância com referência não resolvida mostra o tipo como não resolvido.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({
      name: 'instancias.json',
      text: JSON.stringify({
        namespace: 'instancias',
        main: { type: 'panel', size: [100, 50], controls: [{ 'acao@namespace_inexistente.botao': {} }] },
      }),
    });
  });
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'instancias.json');
  await p.evaluate(() =>
    [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Composição e layers').click(),
  );
  const list = p.locator('dialog[open]', { hasText: 'Instâncias resolvidas' });
  await list.waitFor();
  const rows = await list.getByRole('button').allTextContents();
  assert.ok(rows.some(row => row.includes('acao [tipo não resolvido]')), rows.join(' | '));
  assert.ok(!rows.some(row => row.includes('undefined')), rows.join(' | '));
  assert.deepEqual(errors, []);
  console.log('menu commands ui ok');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
