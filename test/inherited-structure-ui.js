// Excluir, duplicar e reordenar controle herdado num pack parcial, no app real. Tudo vai
// para o pack pelo mesmo planejador das propriedades, e Ctrl+Z desfaz o documento certo.
import assert from 'node:assert/strict';
import { openPartialPack, partial } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, errors, text, data, dirty, names, select, undo, key, protectedClean } = session;
try {
  // Logo depois de abrir, a cena vem do worker: a origem de cada filho precisa ser o documento
  // de verdade, e não uma cópia, senão o planejador não reconhece o que o arquivo escreveu.
  assert.deepEqual(
    await p.evaluate(() => {
      const t = window.studioTest,
        menu = t.getScene().items.find(n => n.runtimeName === 'menu');
      return menu.controlOrigins.map(row => t.registry.documents.includes(row.data));
    }),
    [true, true, true],
  );
  // Controle que o próprio pack inseriu sai da inserção: excluir não deixa um `remove` no arquivo.
  await select('marca');
  await key('Delete');
  assert.deepEqual((await data()).menu.modifications, []);
  assert(!(await names()).includes('marca'));
  await undo();
  assert.equal(await text(), partial.replaceAll('\n', (await text()).includes('\r\n') ? '\r\n' : '\n'));

  // LAC-03: Delete grava no pack e Ctrl+Z desfaz o documento certo, sem tocar no texto digitado.
  await p.evaluate(() => {
    const t = window.studioTest,
      d = t.getDocument();
    d.setText(d.text.replace('// Minha marca', '// Nota da pessoa. Minha marca'));
    t.render();
  });
  const noted = await text();
  await select('segundo');
  await key('Delete');
  let current = await data();
  assert.deepEqual(current['menu/lista'].modifications, [
    { array_name: 'controls', operation: 'remove', control_name: 'segundo' },
  ]);
  assert.equal(current.menu.modifications.length, 1);
  assert(!(await names()).includes('segundo'), 'a prévia precisa refletir a exclusão');
  assert(await dirty());
  await protectedClean();
  await undo();
  assert.equal(await text(), noted);
  assert((await names()).includes('segundo'));

  // Ctrl+D: a cópia entra no pack como inserção depois do original.
  await select('primeiro');
  await key('Control+d');
  current = await data();
  assert.deepEqual(current['menu/lista'].modifications, [
    {
      array_name: 'controls',
      operation: 'insert_after',
      control_name: 'primeiro',
      value: [{ 'primeiro_2@tela.botao': { '$button_text': 'Um' } }],
    },
  ]);
  assert.equal(await p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName), 'primeiro_2');
  await protectedClean();
  await undo();
  assert.equal(await text(), noted);
  // Quem tem árvore escrita dentro dele leva tudo junto: pergunta e mostra o que entra.
  await select('lista');
  await key('Control+d');
  const copy = p.getByRole('dialog', { name: 'Copiar controles para este arquivo', exact: true });
  await copy.waitFor();
  assert.match(await copy.textContent(), /2 controles dentro dele/);
  await copy.getByRole('button', { name: 'Cancelar', exact: true }).click();
  assert.equal(await text(), noted);

  // Reordenar também vai para o pack, como operação de mover.
  await select('segundo');
  await p.evaluate(() => window.studioTest.reorderControls(-1));
  await p.waitForTimeout(300);
  current = await data();
  assert.match(current['menu/lista'].modifications[0].operation, /^move_/);
  assert.deepEqual(
    await p.evaluate(() =>
      window.studioTest
        .getScene()
        .items.find(n => n.runtimeName === 'lista')
        .kids.map(n => n.runtimeName),
    ),
    ['segundo', 'primeiro'],
  );
  await undo();
  assert.equal(await text(), noted);

  // Desanexar filhos com herança: o nome na lista traz o `@`, e o da cena não.
  await p.evaluate(() => {
    const t = window.studioTest,
      items = t.getScene().items.filter(n => ['primeiro', 'segundo'].includes(n.runtimeName));
    t.selectItem(items[0]);
    t.multiSelection.clear();
    for (const item of items) t.multiSelection.add(item.key);
    t.render();
  });
  await p
    .locator('#inspector')
    .getByRole('button', { name: 'Mover seleção como elementos independentes', exact: true })
    .click();
  const detach = p.getByRole('dialog', { name: 'Mover seleção como elementos independentes', exact: true });
  await detach.getByRole('button', { name: 'Confirmar e desanexar', exact: true }).click();
  await p.waitForTimeout(400);
  const kids = name =>
    p.evaluate(
      name =>
        window.studioTest
          .getScene()
          .items.find(n => n.runtimeName === name)
          .kids.map(n => n.runtimeName),
      name,
    );
  assert.deepEqual(await kids('lista'), []);
  assert.deepEqual(await kids('menu'), ['marca', 'titulo', 'lista', 'primeiro', 'segundo']);
  await protectedClean();
  await undo();
  assert.equal(await text(), noted);

  assert.deepEqual(errors, []);
  console.log(
    'PASS pack parcial: Delete, Ctrl+D e reordenar gravam no pack, sem tocar na referência, e Ctrl+Z desfaz o documento certo.',
  );
} finally {
  await session.close();
}
