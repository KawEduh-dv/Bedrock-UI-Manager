// Gravar um campo do Inspector redesenha o painel: Tab precisa levar ao campo seguinte, e
// Ctrl+Z com o foco num campo sem edição pendente desfaz a edição do documento (INS-015).
//
//   node test/inspector-focus-history-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { documentState, launch, openFile, runCases, screen, selectControl, uiFile } from './unsaved-work-helpers.js';

const size = async p => JSON.parse((await documentState(p)).text).main.controls[0].t.size;
const focused = p => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);

await runCases(
  {
    'size X, Tab, size Y e Ctrl+Z com foco no campo': async () => {
      const file = await uiFile('focus.json', screen),
        { app, p } = await launch('focus');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const x = p.getByRole('textbox', { name: 'size X', exact: true });
      await x.scrollIntoViewIfNeeded();
      await x.click();
      await p.keyboard.press('Control+a');
      await p.keyboard.type('33');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 40], 'size X não foi gravado');
      assert.equal(await focused(p), 'size Y', 'o foco não foi para o campo seguinte');
      await p.keyboard.press('Control+a');
      await p.keyboard.type('21');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 21], 'size Y não foi gravado');
      assert.equal(await focused(p), 'size Y', 'Enter tirou o foco do campo');
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 40], 'Ctrl+Z no campo não desfez a edição');
      await p.keyboard.press('Control+y');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 21], 'Ctrl+Y no campo não refez a edição');
      // Com texto digitado e ainda não gravado, Ctrl+Z é do próprio campo.
      await p.keyboard.press('Control+a');
      await p.keyboard.type('5');
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 21], 'Ctrl+Z com texto pendente desfez o documento');
    },
  },
  'foco e histórico nos campos do Inspector',
);
