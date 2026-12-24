// Edição de propriedade em controle herdado num pack parcial, no app real. Cada passo
// confere o texto do arquivo do pack, a aba protegida e o que a prévia mostra.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { openPartialPack, partial } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, errors, pack, text, data, select, value, undo, key, protectedClean } = session;
try {
  const original = await text();
  assert.equal(original.replaceAll('\r\n', '\n'), partial);

  // LAC-02: uma seta em controle herdado grava só a chave pai/filho.
  await select('titulo');
  await key('ArrowRight');
  let current = await data();
  assert.equal(current.menu.modifications.length, 1, 'modifications não pode sumir');
  assert.equal(current.menu.controls, undefined, 'a árvore não pode ser copiada');
  assert.deepEqual(current['menu/titulo'], { offset: [1, -60] });
  assert.ok((await text()).includes('Minha marca entra na frente'));
  assert.ok((await text()).length - original.length < 60, 'o arquivo cresce só com o override');
  assert.deepEqual(await value('titulo', 'offset'), [1, -60]);
  assert.match(await p.locator('#toast').textContent(), /override de menu\/titulo/);
  await protectedClean();
  // Uma segunda seta volta para a mesma entrada.
  await key('ArrowRight');
  current = await data();
  assert.deepEqual(current['menu/titulo'], { offset: [2, -60] });
  assert.equal((await text()).match(/menu\/titulo/g).length, 1);
  // O Inspector mostra que a propriedade agora é do pack e diz onde grava.
  await p.locator('#inspector').getByText('Gravação no pack como override').first().waitFor();
  await undo();
  await undo();
  assert.equal(await text(), original);
  assert.deepEqual(await value('titulo', 'offset'), [0, -60]);

  // O override salvo e desfeito some da prévia: a cópia antiga do disco não pode valer.
  await select('titulo');
  await key('ArrowRight');
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+s');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.ok((await fs.readFile(path.join(pack, 'ui/tela.json'), 'utf8')).includes('menu/titulo'));
  await undo();
  assert.deepEqual(await value('titulo', 'offset'), [0, -60]);
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+s');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);

  // Controle de outro namespace com arquivo aberto no pack: o override vai para esse arquivo.
  const composed = JSON.stringify(
    {
      namespace: 'outro',
      main: { type: 'panel', size: [320, 180], controls: [{ 'm@tela.menu': {} }, { 'c@alheia.caixa': {} }] },
    },
    null,
    2,
  );
  await p.evaluate(source => window.studioTest.addDocument({ name: 'outro.json', text: source }), composed);
  await p.waitForFunction(() => window.studioTest.getScene().items.some(n => n.runtimeName === 'titulo'));
  await select('titulo');
  await key('ArrowLeft');
  assert.equal(await text(), composed, 'a aba ativa não declara este controle');
  const packText = () =>
    p.evaluate(
      () =>
        window.studioTest
          .navigationSources()
          .find(row => row.name === 'tela.json' && row.document && !row.document.readOnly).text,
    );
  assert.ok((await packText()).includes('"menu/titulo"'));
  assert.deepEqual(await value('titulo', 'offset'), [-1, -60]);
  // A entrada já existe, e a gravação em outra aba continua dizendo onde foi parar.
  await p.evaluate(() => {
    document.querySelector('#toast').textContent = '';
  });
  await key('ArrowLeft');
  assert.match(await p.locator('#toast').textContent(), /Gravado em tela.json/);
  await undo();
  await undo();
  assert.equal(await packText(), original);

  // D12: namespace sem arquivo no pack. A cópia só acontece com um sim.
  await select('dentro');
  await key('ArrowLeft');
  const question = p.getByRole('dialog', { name: 'Copiar controles para este arquivo', exact: true });
  await question.waitFor();
  assert.match(await question.textContent(), /caracteres/);
  await question.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await p.waitForTimeout(200);
  assert.equal(await text(), composed, 'cancelar não grava nada');
  assert.deepEqual(await value('dentro', 'offset'), [0, 0], 'cancelar devolve a prévia');
  await select('dentro');
  await key('ArrowLeft');
  await question.getByRole('button', { name: 'Copiar e aplicar', exact: true }).click();
  await p.waitForTimeout(300);
  assert.deepEqual(await value('dentro', 'offset'), [-1, 0]);
  assert.ok((await data()).main.controls[1]['c@alheia.caixa'].controls);
  await undo();
  assert.equal(await text(), composed);

  // Definição do próprio arquivo com dois usos: a pessoa escolhe entre copiar e mudar a origem.
  const twice = JSON.stringify(
    {
      namespace: 'dois',
      cartao: {
        type: 'panel',
        size: [60, 20],
        controls: [{ nome: { type: 'label', text: 'a', size: [40, 10], offset: [0, 0] } }],
      },
      main: {
        type: 'panel',
        size: [200, 100],
        controls: [{ 'c1@dois.cartao': { offset: [0, -20] } }, { 'c2@dois.cartao': { offset: [0, 20] } }],
      },
    },
    null,
    2,
  );
  await p.evaluate(source => window.studioTest.addDocument({ name: 'dois.json', text: source }), twice);
  await p.waitForFunction(() => window.studioTest.getScene().items.some(n => n.runtimeName === 'nome'));
  await select('nome');
  await key('ArrowRight');
  await question.waitFor();
  await question.getByRole('button', { name: 'Editar a definição compartilhada', exact: true }).click();
  await p.waitForTimeout(300);
  assert.deepEqual((await data()).cartao.controls[0].nome.offset, [1, 0]);
  assert.deepEqual(
    await p.evaluate(() =>
      window.studioTest
        .getScene()
        .items.filter(n => n.runtimeName === 'nome')
        .map(n => n.value.offset),
    ),
    [
      [1, 0],
      [1, 0],
    ],
  );
  await undo();
  assert.equal(await text(), twice);

  assert.deepEqual(errors, []);
  console.log(
    'PASS pack parcial: seta grava só a chave pai/filho, mantém modifications, e a cópia só acontece com confirmação.',
  );
} finally {
  await session.close();
}
