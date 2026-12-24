// Propriedades que os samples usam têm caminho no painel, e propriedade que não vale para o tipo
// aparece com aviso e botão de remover, em vez de sumir (INS-018).
//
//   node test/inspector-property-coverage-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { documentState, launch, openFile, runCases, screen, selectControl, uiFile } from './unsaved-work-helpers.js';

const fixture = structuredClone(screen);
Object.assign(fixture.main.controls[0].t, { text: 'sobrou', font_size: 'large' });
fixture.main.controls.push({
  box: { type: 'stack_panel', size: [100, 40], use_child_anchors: true, controls: [] },
});
const controls = async p => {
  const list = JSON.parse((await documentState(p)).text).main.controls;
  return { t: list[0].t, lab: list[1].lab, box: list[2].box };
};
async function start(profile) {
  const file = await uiFile(profile + '.json', fixture),
    session = await launch(profile);
  await openFile(session.app, session.p, file);
  return session;
}

await runCases(
  {
    'label: font_type, line_padding, min_size e max_size em Adicionar propriedade': async () => {
      const { p } = await start('coverage-add');
      await selectControl(p, 'lab');
      await p.getByRole('button', { name: '+ Adicionar propriedade', exact: true }).click();
      const dialog = p.getByRole('dialog', { name: 'Adicionar propriedade' }),
        choice = dialog.getByRole('combobox', { name: 'Propriedade compatível' }),
        options = await choice.locator('option').allTextContents();
      for (const name of ['font_type', 'line_padding', 'min_size', 'max_size'])
        assert(options.includes(name), name + ' não está na lista');
      await choice.selectOption('font_type');
      await dialog.getByRole('textbox', { name: 'Valor da nova propriedade' }).fill('smooth');
      await dialog.getByRole('button', { name: 'Adicionar ao JSON', exact: true }).click();
      await p.waitForTimeout(300);
      assert.equal((await controls(p)).lab.font_type, 'smooth');
      await selectControl(p, 'lab');
      assert.equal(await p.locator('#inspector .property-editor[data-property="font_type"]').count(), 1);
    },
    'stack: use_child_anchors tem campo próprio': async () => {
      const { p } = await start('coverage-stack');
      await selectControl(p, 'box');
      assert.equal(await p.locator('#inspector .property-editor[data-property="use_child_anchors"]').count(), 1);
    },
    'image com text: aviso e remoção': async () => {
      const { p } = await start('coverage-incompatible');
      await selectControl(p, 't');
      const group = p.locator('#inspector details[data-inspector-group="incompatible"]');
      assert.equal(await group.count(), 1, 'propriedades incompatíveis somem do painel');
      assert.match(await group.innerText(), /text/);
      assert.match(await group.innerText(), /font_size/);
      assert.match(await group.innerText(), /image/);
      await group.getByRole('button', { name: 'Remover text', exact: true }).click();
      await p.waitForTimeout(300);
      const t = (await controls(p)).t;
      assert.equal(t.text, undefined, 'text não foi removido');
      assert.equal(t.font_size, 'large', 'removeu outra propriedade');
    },
  },
  'propriedades no painel do Inspector',
);
