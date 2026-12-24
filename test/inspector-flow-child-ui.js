// Filho de stack ou grid no Inspector: os campos mostram e mudam o próprio filho (INS-012), as
// restrições de layout ficam à vista e a âncora sem efeito avisa (INS-013), e os campos
// calculados têm prévia, gravam sem diálogo e mantêm a seleção (INS-014).
//
//   node test/inspector-flow-child-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { documentState, launch, openFile, runCases, selectControl, uiFile } from './unsaved-work-helpers.js';

const scene = (box, child = { type: 'panel' }) => ({
  namespace: 'f',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      {
        box: {
          size: [200, 100],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          offset: [20, 20],
          ...box,
          controls: ['s1', 's2', 's3'].map(name => ({ [name]: { ...child, size: [40, 20] } })),
        },
      },
    ],
  },
});
const geometry = (p, source = 'scene') =>
  p.evaluate(
    ({ source }) => {
      const t = window.studioTest,
        items = source === 'preview' ? t.getPreview().items : t.getScene().items;
      return Object.fromEntries(
        items.filter(n => /^(s\d|box)$/.test(n.runtimeName)).map(n => [n.runtimeName, [n.x, n.y, n.w, n.h]]),
      );
    },
    { source },
  );
const written = async p => JSON.parse((await documentState(p)).text).main.controls[0].box;
const selectedName = p => p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName || null);
async function open(name, box, child) {
  const file = await uiFile(name + '.json', scene(box, child)),
    session = await launch(name);
  await openFile(session.app, session.p, file);
  return session;
}

const cases = {};
for (const [title, box] of [
  ['stack', { type: 'stack_panel', orientation: 'horizontal' }],
  ['grid', { type: 'grid', grid_dimensions: [3, 1] }],
])
  cases['INS-012 ' + title + ': Posição X é a do filho e grava offset só nele'] = async () => {
    const { p } = await open('ins012-' + title, box);
    await selectControl(p, 's2');
    const before = await geometry(p),
      field = p.getByRole('spinbutton', { name: 'Posição X calculada', exact: true });
    assert.equal(Number(await field.inputValue()), before.s2[0], 'o campo mostra a posição do contêiner');
    assert.doesNotMatch(
      await p.locator('#inspector').innerText(),
      /movem o contêiner inteiro/,
      'o aviso ainda diz que o offset move o contêiner',
    );
    await field.fill(String(before.s2[0] + 10));
    await field.press('Tab');
    await p.waitForTimeout(300);
    const after = await geometry(p),
      json = await written(p);
    assert.deepEqual(json.offset, [20, 20], 'o contêiner mudou de offset');
    assert.deepEqual(json.controls[1].s2.offset, [10, 0], 'o offset do filho não foi gravado');
    assert.equal(after.s2[0], before.s2[0] + 10, 'o filho não andou');
    assert.deepEqual([after.box, after.s1, after.s3], [before.box, before.s1, before.s3], 'outro controle andou');
  };

cases['INS-013 stack: restrição à vista, âncora sem efeito avisa e use_child_anchors pelo diálogo'] =
  async () => {
    const { p } = await open('ins013', { type: 'stack_panel', orientation: 'vertical' });
    await selectControl(p, 's2');
    const note = p.getByRole('note', { name: 'Restrições de layout', exact: true });
    assert.match(await note.innerText(), /stack_panel/);
    assert.match(await note.innerText(), /box/);
    const noteTop = (await note.boundingBox()).y,
      firstGroup = (await p.locator('#inspector details[data-inspector-group]').first().boundingBox()).y;
    assert(noteTop < firstGroup, 'a explicação fica abaixo dos grupos');
    const before = await geometry(p);
    await p.getByRole('button', { name: 'Âncoras · 3×3', exact: true }).click();
    const dialog = p.getByRole('dialog', { name: 'Editar âncoras' });
    assert.match(await dialog.innerText(), /box/, 'o diálogo não nomeia o pai');
    assert.match(await dialog.innerText(), /use_child_anchors/, 'o diálogo não cita use_child_anchors');
    await dialog.getByRole('button', { name: 'Superior direito · anchor_from', exact: true }).click();
    await p.waitForTimeout(300);
    assert.equal((await written(p)).controls[1].s2.anchor_from, 'top_right');
    assert.deepEqual((await geometry(p)).s2, before.s2, 'a âncora mudou a geometria');
    assert.match(await dialog.getByRole('status').innerText(), /sem efeito/, 'gravou calado');
    await dialog.getByRole('button', { name: 'Ligar use_child_anchors no contêiner pai', exact: true }).click();
    await p.waitForTimeout(300);
    assert.equal((await written(p)).use_child_anchors, true, 'use_child_anchors não foi gravado');
    assert.notEqual((await geometry(p)).s2[0], before.s2[0], 'a âncora segue sem efeito');
  };

cases['INS-013 stack: filho clicado no canvas explica a seleção no topo do Inspector'] = async () => {
  const { p } = await open('ins013-canvas', { type: 'stack_panel', orientation: 'vertical' }, {
    // Painel vazio não recebe o clique; imagem sim.
    type: 'image',
    texture: 'textures/ui/white_background',
  });
  const point = await p.evaluate(() => {
    const t = window.studioTest,
      node = t.getPreview().items.find(n => n.runtimeName === 's2');
    return t.getPreview().coordinates().toClient({ x: node.x + node.w / 2, y: node.y + node.h / 2 });
  });
  await p.mouse.click(point.x, point.y);
  await p.waitForTimeout(400);
  assert.equal(await selectedName(p), 'box', 'o clique no filho não selecionou o stack');
  const note = p.locator('#inspector').getByText('Elemento clicado: s2 · Contêiner selecionado: box', { exact: true }),
    child = p.getByRole('button', { name: 'Inspecionar filho clicado', exact: true });
  // Sem rolar o Inspector: a explicação e o botão ficam dentro da área visível do painel que rola.
  const place = await child.evaluate(button => {
    let area = button.parentElement;
    while (area && !(area.scrollHeight > area.clientHeight && /auto|scroll/.test(getComputedStyle(area).overflowY)))
      area = area.parentElement;
    const visible = area ? area.getBoundingClientRect() : { top: 0, bottom: innerHeight },
      box = button.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, from: visible.top, to: Math.min(visible.bottom, innerHeight) };
  });
  assert(
    place.top >= place.from && place.bottom <= place.to,
    'botão fora da área visível: y=' + Math.round(place.top) + ', área ' + Math.round(place.from) + '-' + Math.round(place.to),
  );
  const firstGroup = (await p.locator('#inspector details[data-inspector-group]').first().boundingBox()).y;
  assert((await note.boundingBox()).y < firstGroup, 'a explicação fica abaixo dos grupos');
  await child.click();
  await p.waitForTimeout(300);
  assert.equal(await selectedName(p), 's2', 'o botão não selecionou o filho');
};

cases['INS-014 Largura calculada: prévia ao vivo, sem diálogo e com a seleção'] = async () => {
  const { p } = await open('ins014', { type: 'stack_panel', orientation: 'horizontal' });
  await selectControl(p, 's2');
  assert.equal(
    await p.getByRole('spinbutton', { name: 'Posição X calculada', exact: true }).getAttribute('step'),
    '1',
  );
  const width = p.getByRole('spinbutton', { name: 'Largura calculada', exact: true });
  await width.fill('60');
  await p.waitForTimeout(250);
  assert.equal((await geometry(p, 'preview')).s2[2], 60, 'a prévia não acompanha o campo');
  await width.press('Tab');
  await p.waitForTimeout(300);
  assert.equal(await p.locator('dialog[open]').count(), 0, 'abriu diálogo para gravar a largura');
  assert.deepEqual((await written(p)).controls[1].s2.size, [60, 20]);
  assert.equal(await selectedName(p), 's2', 'a seleção se perdeu ao gravar');
  await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(group => (group.open = true)));
  await p.getByRole('button', { name: 'Próximo no contêiner', exact: true }).click();
  await p.waitForTimeout(300);
  assert.deepEqual(
    (await written(p)).controls.map(entry => Object.keys(entry)[0]),
    ['s1', 's3', 's2'],
  );
  assert.equal(await selectedName(p), 's2', 'a seleção se perdeu ao reordenar');
};
await runCases(cases, 'filho de stack e grid no Inspector');
