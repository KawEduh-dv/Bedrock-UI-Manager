// D7: quem escreve sem passar pelo planejador também não toca na referência protegida.
import assert from 'node:assert/strict';
import { openPartialPack } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, errors, protectedClean } = session;
const tabs = () =>
  p.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent));
try {
  // A referência entra por uma fonte extra: pelo estúdio de variáveis ela também fica protegida.
  await p.locator('#studio-menu-resources > summary').click();
  await p.getByRole('menuitem', { name: 'Variáveis e Definições' }).click();
  await p.locator('.variable-studio button', { hasText: 'Variáveis locais e herdadas' }).first().click();
  await p.locator('.variable-studio input').first().fill('button_font_size');
  // Com a base vanilla achada, ela também declara $button_font_size: a linha certa é a da fonte extra.
  await p
    .locator('.variable-studio button.variable-studio-entry[title*="referencia"]', { hasText: '$button_font_size' })
    .first()
    .click();
  await p
    .locator('.variable-studio input[aria-label*="alor"],.variable-studio textarea[aria-label*="alor"]')
    .first()
    .fill('large');
  await p.getByRole('button', { name: 'Aplicar valor no JSON' }).click();
  await p.waitForTimeout(500);
  assert.match(await p.locator('.variable-studio').innerText(), /referência protegida/);
  assert(!(await tabs()).some(name => name.startsWith('●')), 'a referência não pode ficar alterada: ' + (await tabs()));
  await protectedClean();
  assert.deepEqual(
    await p.evaluate(() =>
      window.studioTest
        .navigationSources()
        .filter(row => row.document?.path?.includes('referencia'))
        .map(row => row.document.readOnly),
    ),
    [true],
  );
  assert.deepEqual(errors, []);
  console.log('PASS referência protegida não recebe gravação pelo estúdio de variáveis.');
} finally {
  await session.close();
}
