// D31 no app real: seta num controle cuja definição é usada em vários lugares pergunta
// antes de mudar todos; cancelar não grava nada; confirmar grava uma vez para todos.
// Controle de um uso só continua gravando sem pergunta.
import assert from 'node:assert/strict';
import { openPartialPack } from './inherited-pack-fixture.js';

const session = await openPartialPack(),
  { p, errors, text, select, key, undo, protectedClean } = session;
try {
  const original = await text(),
    question = p.getByRole('dialog', { name: 'Mudar todos os usos', exact: true }),
    offsets = () =>
      p.evaluate(() =>
        window.studioTest
          .getScene()
          .items.filter(n => n.runtimeName === 'rotulo')
          .map(n => JSON.stringify(n.value.offset ?? null)),
      );
  const before = await offsets();
  assert.ok(before.length > 1, 'a definição rotulo aparece em vários lugares');

  // Seta: a pergunta aparece antes de gravar.
  await select('rotulo');
  await key('ArrowRight');
  await question.waitFor({ timeout: 5000 });
  assert.match(await question.textContent(), /usos/);
  assert.equal(await text(), original, 'nada é gravado enquanto a pergunta está aberta');
  await question.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await p.waitForTimeout(300);
  assert.equal(await text(), original, 'cancelar não grava nada');
  assert.deepEqual(await offsets(), before, 'cancelar devolve a prévia');
  await protectedClean();

  // Esc também cancela.
  await select('rotulo');
  await key('ArrowRight');
  await question.waitFor({ timeout: 5000 });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  assert.equal(await question.count(), 0);
  assert.equal(await text(), original, 'Esc não grava nada');

  // Confirmar grava e muda todos os usos juntos.
  await select('rotulo');
  await key('ArrowRight');
  await question.waitFor({ timeout: 5000 });
  await question.getByRole('button', { name: 'Mudar todos os usos', exact: true }).click();
  await p.waitForTimeout(400);
  assert.notEqual(await text(), original, 'confirmar grava');
  const after = await offsets();
  assert.ok(
    after.every(value => value === after[0]) && after[0] !== before[0],
    'todos os usos mudam juntos: ' + after.join(' '),
  );
  await protectedClean();
  await undo();
  assert.equal(await text(), original, 'um Ctrl+Z desfaz');

  // Um uso só: grava direto, sem pergunta.
  await select('titulo');
  await key('ArrowRight');
  assert.equal(await question.count(), 0, 'controle de um uso não pergunta');
  assert.notEqual(await text(), original);
  await undo();
  assert.equal(await text(), original);

  assert.deepEqual(errors, []);
  console.log(
    'PASS definição compartilhada: a seta pergunta antes de mudar todos os usos, Cancelar e Esc não gravam, confirmar muda todos e desfaz em um passo; um uso só grava sem pergunta.',
  );
} finally {
  await session.close();
}
