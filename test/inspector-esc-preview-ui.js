// Esc num campo do Inspector devolve o texto de antes e não pode deixar prévia presa: depois de
// um Ctrl+Z, o canvas mostra o mesmo valor do JSON (revisão da INS-020 com a INS-007).
//
//   node test/inspector-esc-preview-ui.js [regex do nome do caso]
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

const size = async p => JSON.parse((await documentState(p)).text).main.controls[0].t.size;
const width = p =>
  p.evaluate(() => window.studioTest.getScene().items.find(item => item.runtimeName === 't').w);

await runCases(
  {
    'Esc depois de digitar e Ctrl+Z: o canvas segue o JSON': async () => {
      const file = await uiFile('esc-preview.json', screen),
        { app, p } = await launch('esc-preview');
      await openFile(app, p, file);
      await selectControl(p, 't');
      const x = () => p.getByRole('textbox', { name: 'size X', exact: true });
      await x().scrollIntoViewIfNeeded();
      await x().click();
      await p.keyboard.press('Control+a');
      await p.keyboard.type('33');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [33, 40], 'size X não foi gravado');
      // Digita outro valor e desiste com Esc: o campo volta a 33.
      await x().click();
      await p.keyboard.press('Control+a');
      await p.keyboard.type('50');
      await p.waitForTimeout(150);
      assert.equal(await width(p), 50, 'a prévia não mostrou o valor digitado');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(150);
      assert.equal(await x().inputValue(), '33', 'Esc não devolveu o texto de antes');
      assert.equal(await width(p), 33, 'Esc não devolveu a prévia ao JSON');
      // Desfazer a gravação: JSON e canvas voltam juntos a 80.
      await p.evaluate(() => document.activeElement?.blur());
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      assert.deepEqual(await size(p), [80, 40], 'Ctrl+Z não desfez a gravação');
      assert.equal(await width(p), 80, 'o canvas ficou com a prévia de antes do Esc');
    },
  },
  'Esc no Inspector sem prévia presa',
);
