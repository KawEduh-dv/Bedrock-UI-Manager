// DES-03, DES-04 e DES-05 no app real, com o mouse: pai do controle desenhado (D15),
// clique em contêiner sem pintura (D16) e imagem desenhada ocupando a caixa.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-draw-parent-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const { firstWindow, show, close } = await launchTestApp({ temp, env });
try {
  const p = await firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await show();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'pai.json',
      text: JSON.stringify({ namespace: 'pai', main: { type: 'panel', size: [320, 180], controls: [] } }, null, 2),
    });
    document.querySelector('#width').value = '320';
    document.querySelector('#height').value = '180';
    const zoom = document.querySelector('#zoom');
    zoom.value = '2';
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    t.render();
  });
  // Ponto na tela a partir de coordenadas da raiz da composição.
  const client = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const t = window.studioTest,
          root = t.getScene().items.find(n => n.depth === 0);
        return t.getPreview().coordinates().toClient({ x: root.x + x, y: root.y + y });
      },
      [x, y],
    );
  const drag = async (from, to, steps = 4) => {
    const a = await client(...from),
      b = await client(...to);
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    await p.mouse.move(b.x, b.y, { steps });
    await p.mouse.up();
    await p.waitForTimeout(150);
  };
  const draw = async (tool, from, to) => {
    await p.getByRole('button', { name: tool, exact: true }).click();
    await drag(from, to);
  };
  const data = () => p.evaluate(() => window.studioTest.getDocument().data);
  const names = list => (list || []).map(entry => Object.keys(entry)[0].split('@')[0]);
  const selectedName = () => p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName ?? null);
  const select = name =>
    p.evaluate(name => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === name));
    }, name);

  // DES-03: painel, imagem, texto e botão em sequência. Os três últimos são irmãos no painel.
  await draw('Desenhar painel', [20, 20], [220, 160]);
  await draw('Desenhar imagem', [30, 30], [80, 80]);
  await draw('Desenhar texto', [90, 30], [200, 50]);
  await draw('Desenhar botão', [30, 100], [120, 130]);
  let current = await data();
  assert.deepEqual(names(current.main.controls), ['panel'], 'só o painel fica na raiz');
  const panel = current.main.controls[0].panel;
  assert.deepEqual(names(panel.controls), ['image', 'label', 'button'], 'imagem, texto e botão são irmãos');
  assert.equal(panel.controls[0].image.controls, undefined, 'nada entra dentro da imagem');
  assert.equal(panel.controls[1].label.controls, undefined, 'nada entra dentro do texto');
  assert.deepEqual(panel.controls[2][Object.keys(panel.controls[2])[0]].offset, [10, 80]);
  // DES-05: a imagem desenhada ocupa a caixa desenhada.
  assert.equal(panel.controls[0].image.keep_ratio, false);
  assert.deepEqual(panel.controls[0].image.size, [50, 50]);

  // Dentro de stack_panel o segundo filho entra no stack, não no primeiro filho.
  await draw('Desenhar Stack Panel', [230, 20], [310, 170]);
  await draw('Desenhar imagem', [235, 25], [300, 45]);
  await draw('Desenhar imagem', [235, 60], [300, 80]);
  current = await data();
  const stack = current.main.controls.find(entry => Object.keys(entry)[0] === 'stack_panel').stack_panel;
  assert.equal(stack.controls?.length, 2, 'dois filhos no stack');
  assert.equal(Object.values(stack.controls[0])[0].controls, undefined, 'o segundo não entra no primeiro');

  // D15: o pai sai no pointerdown. Selecionar outro contêiner depois de armar vale.
  await select('stack_panel');
  await p.getByRole('button', { name: 'Desenhar texto', exact: true }).click();
  await select('panel');
  await drag([150, 60], [210, 75]);
  current = await data();
  assert.equal(current.main.controls[0].panel.controls.length, 4, 'o texto entrou no painel selecionado depois de armar');
  // Retângulo que começa fora do contêiner selecionado vai para o contêiner sob o ponteiro.
  await select('panel');
  await draw('Desenhar painel', [235, 100], [300, 120]);
  current = await data();
  assert.equal(current.main.controls[0].panel.controls.length, 4, 'nada novo no painel');
  assert.equal(
    current.main.controls.find(entry => Object.keys(entry)[0] === 'stack_panel').stack_panel.controls.length,
    3,
    'o painel novo entrou no stack sob o ponteiro',
  );

  // DES-04 / D16: clique em área sem pintura do painel seleciona o painel; arrastar move.
  await p.keyboard.press('Escape');
  const empty = await client(225, 175);
  await p.mouse.click(empty.x, empty.y);
  assert.equal(await selectedName(), null, 'área vazia da raiz não seleciona nada');
  const inside = await client(200, 145);
  await p.mouse.click(inside.x, inside.y);
  assert.equal(await selectedName(), 'panel', 'clique dentro do painel sem pintura seleciona o painel');
  await p.mouse.click(empty.x, empty.y);
  assert.equal(await selectedName(), null);
  const before = (await data()).main.controls[0].panel.offset;
  await drag([200, 145], [210, 150]);
  assert.equal(await selectedName(), 'panel');
  assert.deepEqual((await data()).main.controls[0].panel.offset, [before[0] + 10, before[1] + 5], 'arrastar sem seleção prévia move o painel');
  // Stack e Grid também respondem.
  await draw('Desenhar Grid', [130, 165], [220, 178]);
  await p.mouse.click(empty.x, empty.y);
  const grid = await client(215, 176);
  await p.mouse.click(grid.x, grid.y);
  assert.equal(await selectedName(), 'grid');
  const stackPoint = await client(305, 165);
  await p.mouse.click(stackPoint.x, stackPoint.y);
  assert.equal(await selectedName(), 'stack_panel');

  assert.deepEqual(errors, []);
  console.log(
    'PASS desenhar painel, imagem, texto e botão deixa os três como irmãos; stack recebe os filhos; pai calculado no pointerdown; clique e arraste em painel, grid e stack sem pintura; imagem desenhada com keep_ratio false.',
  );
} finally {
  await close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
