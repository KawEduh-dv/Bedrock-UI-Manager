// Ctrl+Z num campo do Inspector com texto digitado e ainda não gravado desfaz o texto, nunca a
// última edição do documento. Vale também para campo que só grava por botão, como o valor da
// seleção múltipla (INS-026, revisão da INS-015). Os campos JSON (bindings, variables) abrem em
// diálogo modal, onde o atalho já fica com o texto.
//
//   node test/inspector-text-undo-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import {
  documentState,
  launch,
  openFile,
  runCases,
  screen,
  selectControl,
  uiFile,
} from './unsaved-work-helpers.js';

const data = structuredClone(screen);
const controls = async p => JSON.parse((await documentState(p)).text).main.controls;
async function start(profile) {
  const file = await uiFile(profile + '.json', data),
    session = await launch(profile);
  await openFile(session.app, session.p, file);
  await selectControl(session.p, 't');
  // Uma edição no documento, que um Ctrl+Z indevido desfaria.
  const x = session.p.getByRole('textbox', { name: 'size X', exact: true });
  await x.scrollIntoViewIfNeeded();
  await x.click();
  await session.p.keyboard.press('Control+a');
  await session.p.keyboard.type('33');
  await session.p.keyboard.press('Enter');
  await session.p.waitForTimeout(300);
  assert.deepEqual((await controls(session.p))[0].t.size, [33, 40], 'size X não foi gravado');
  return session;
}

await runCases(
  {
    'Ctrl+Z no valor da seleção múltipla com texto digitado não desfaz o documento': async () => {
      const { p } = await start('text-undo-multi');
      await p.evaluate(() => {
        const t = window.studioTest,
          find = name => t.getScene().items.find(node => node.runtimeName === name);
        t.selectItem(find('t'));
        t.selectWithModifiers(find('lab'), { ctrlKey: true });
      });
      await p.waitForTimeout(200);
      const value = p.locator('#inspector').getByRole('textbox', { name: 'Valor para todos', exact: true });
      await value.click();
      await p.keyboard.type('5');
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      assert.deepEqual(
        (await controls(p))[0].t.size,
        [33, 40],
        'Ctrl+Z no texto desfez a edição do documento',
      );
    },
  },
  'Ctrl+Z em campo de texto do Inspector',
);
