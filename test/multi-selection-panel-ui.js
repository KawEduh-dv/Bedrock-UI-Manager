// Seleção múltipla: setas movem todos os selecionados, o painel só grava propriedade comum com o
// mesmo validador do Inspector e mostra valor misto, e trocar de aba zera a seleção (INS-016).
//
//   node test/multi-selection-panel-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { documentState, launch, openFile, runCases, screen, uiFile } from './unsaved-work-helpers.js';

const controls = async p => {
  const list = JSON.parse((await documentState(p)).text).main.controls;
  return { t: list[0].t, lab: list[1].lab };
};
async function selectBoth(p) {
  await p.evaluate(() => {
    const t = window.studioTest,
      find = name => t.getScene().items.find(node => node.runtimeName === name);
    t.selectItem(find('t'));
    t.selectWithModifiers(find('lab'), { ctrlKey: true });
  });
  await p.waitForTimeout(200);
}
async function start(profile) {
  const file = await uiFile(profile + '.json', screen),
    session = await launch(profile);
  await openFile(session.app, session.p, file);
  await selectBoth(session.p);
  return session;
}

await runCases(
  {
    'setas movem os dois selecionados': async () => {
      const { p } = await start('multi-arrows');
      await p.evaluate(() => document.activeElement?.blur());
      await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(400);
      const moved = await controls(p);
      assert.deepEqual([moved.t.offset, moved.lab.offset], [
        [11, 20],
        [11, 100],
      ]);
    },
    'painel recusa valor inválido, mostra valor misto e grava valor comum': async () => {
      const { p } = await start('multi-panel');
      const panel = p.locator('#inspector'),
        property = panel.getByRole('combobox', { name: 'Propriedade comum', exact: true }),
        value = panel.getByRole('textbox', { name: 'Valor para todos', exact: true });
      assert(!(await property.locator('option').allTextContents()).includes('texture'), 'texture não é comum');
      await property.selectOption('offset');
      assert.equal(await value.inputValue(), '', 'valor misto aparece como um dos valores');
      assert.match((await value.getAttribute('placeholder')) || '', /Valores diferentes/);
      await property.selectOption('alpha');
      await value.fill('7');
      await panel.getByRole('button', { name: 'Aplicar a todos', exact: true }).click();
      await p.waitForTimeout(250);
      assert.equal((await controls(p)).t.alpha, undefined, 'alpha 7 foi gravado');
      assert.match(await panel.getByRole('status').innerText(), /fora da faixa/);
      await value.fill('0,5');
      await panel.getByRole('button', { name: 'Aplicar a todos', exact: true }).click();
      await p.waitForTimeout(300);
      const after = await controls(p);
      assert.deepEqual([after.t.alpha, after.lab.alpha], [0.5, 0.5]);
    },
    'trocar de aba zera a seleção múltipla': async () => {
      const { p } = await start('multi-tabs');
      await p.evaluate(() =>
        window.studioTest.addDocument({
          name: 'outro.json',
          text: JSON.stringify({ namespace: 'o', main: { type: 'panel', size: [10, 10] } }),
        }),
      );
      await p.waitForTimeout(300);
      await p.locator('#tabs .tab', { hasText: 'multi-tabs.json' }).click();
      await p.waitForTimeout(400);
      await selectBoth(p);
      assert.equal(await p.evaluate(() => window.studioTest.multiSelection.size), 2);
      await p.locator('#tabs .tab', { hasText: 'outro.json' }).click();
      await p.waitForTimeout(400);
      assert.equal(await p.evaluate(() => window.studioTest.multiSelection.size), 0, 'a seleção passou para a outra aba');
      assert.doesNotMatch(await p.locator('#inspector').innerText(), /ELEMENTOS SELECIONADOS/);
    },
  },
  'seleção múltipla no Inspector',
);
