// Parâmetro e texto de botão herdado num pack parcial, no app real.
import assert from 'node:assert/strict';
import { openPartialPack } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, errors, text, data, dirty, select, labels, undo, protectedClean } = session;
try {
  const original = await text();

  // INS-009: parâmetro em um botão muda só ele, no pack, sem tocar no template.
  await select('primeiro');
  await p.evaluate(() => {
    for (const group of document.querySelectorAll('#inspector details')) group.open = true;
  });
  const parameter = p.getByRole('button', { name: 'Editar $button_font_size', exact: true }).first();
  await parameter.scrollIntoViewIfNeeded();
  await parameter.click();
  const editor = p.getByRole('dialog', { name: 'Editar parâmetro de template', exact: true });
  await editor.getByLabel('Valor JSON do parâmetro').fill('"large"');
  await editor.getByRole('button', { name: 'Aplicar parâmetro no JSON', exact: true }).click();
  await p.waitForTimeout(400);
  assert.deepEqual((await data())['menu/lista/primeiro'], { '$button_font_size': 'large' });
  assert.deepEqual([...new Set(await labels('primeiro'))], ['large']);
  assert.deepEqual([...new Set(await labels('segundo'))], ['normal']);
  assert(await dirty());
  await protectedClean();
  await undo();
  assert.equal(await text(), original);

  // A instância declara $button_text: o valor dela é o que o diálogo mostra e o que muda.
  await select('primeiro');
  await p.evaluate(() => {
    for (const group of document.querySelectorAll('#inspector details')) group.open = true;
  });
  await p.getByRole('button', { name: 'Editar $button_text', exact: true }).first().click();
  const area = editor.getByLabel('Valor JSON do parâmetro');
  assert.equal(JSON.parse(await area.inputValue()), 'Um');
  await area.fill('"Iniciar"');
  await editor.getByRole('button', { name: 'Aplicar parâmetro no JSON', exact: true }).click();
  await p.waitForTimeout(400);
  assert.deepEqual((await data())['menu/lista/primeiro'], { '$button_text': 'Iniciar' });
  assert.deepEqual(
    await p.evaluate(() => [
      ...new Set(
        window.studioTest
          .getScene()
          .items.filter(n => n.value.type === 'label' && n.path.join('/').includes('primeiro@'))
          .map(n => n.value.text),
      ),
    ]),
    ['Iniciar'],
  );
  await undo();
  assert.equal(await text(), original);

  // INS-010: pelo botão, valendo nos quatro estados e sem copiar controls.
  await select('primeiro');
  const typography = p.locator('#inspector .typography-inspector');
  await typography.waitFor();
  await typography.getByLabel('Tamanho da fonte', { exact: true }).selectOption('large');
  await p.waitForTimeout(400);
  assert.deepEqual((await data())['menu/lista/primeiro'], { '$button_font_size': 'large' });
  assert.deepEqual(await labels('primeiro'), ['large', 'large', 'large', 'large']);
  // Sem o mouse sobre o botão o estado muda e o texto continua igual.
  await p.mouse.move(5, 5);
  await p.waitForTimeout(200);
  assert.deepEqual([...new Set(await labels('primeiro'))], ['large']);
  await undo();
  assert.equal(await text(), original);

  // Pelo label de um estado: o mesmo campo de propriedade edita o botão inteiro.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(
      t
        .getScene()
        .items.find(
          n =>
            n.value.type === 'label' &&
            n.path.join('/').includes('primeiro@') &&
            n.path.join('/').includes('hover@'),
        ),
    );
  });
  await p.waitForTimeout(200);
  await p
    .locator('#inspector')
    .getByLabel('Propriedade font_size', { exact: true })
    .first()
    .selectOption('small');
  await p.waitForTimeout(400);
  assert.deepEqual(await labels('primeiro'), ['small', 'small', 'small', 'small']);
  assert.deepEqual((await data())['menu/lista/primeiro'], { '$button_font_size': 'small' });
  await undo();
  assert.equal(await text(), original);

  // Cor: um parâmetro por estado, todos recebem o valor numa só gravação.
  await select('segundo');
  await typography.waitFor();
  await p.locator('#inspector .typography-inspector').getByLabel('Cor do texto R', { exact: true }).fill('0');
  await p
    .locator('#inspector .typography-inspector')
    .getByLabel('Cor do texto R', { exact: true })
    .press('Tab');
  await p.waitForTimeout(400);
  const override = (await data())['menu/lista/segundo'];
  assert.deepEqual(Object.keys(override).sort(), [
    '$default_text_color',
    '$hover_text_color',
    '$locked_text_color',
    '$pressed_text_color',
  ]);
  await undo();
  assert.equal(await text(), original);

  assert.deepEqual(errors, []);
  console.log(
    'PASS parâmetro e tipografia de botão herdado: só a instância muda, nos quatro estados, sem copiar controls.',
  );
} finally {
  await session.close();
}
