// Vínculo entre controle e animação no app real: editar a definição não mexe no controle,
// vínculo novo mantém o valor base, arrastar não troca referência por número e remover
// não inventa valor.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';
import { parseUI } from '../src/model.js';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const samples = vanillaRoot ? path.join(vanillaRoot, 'ui') : '',
  temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-vinculo-'))),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));

const white = 'textures/ui/white_background',
  image = (size, offset, extra = {}) => ({ type: 'image', texture: white, size, offset, ...extra });
const motion = {
  namespace: 'motion',
  entra: { anim_type: 'offset', easing: 'out_cubic', duration: 1, from: [-40, 0], to: [0, 0] },
  cor: { anim_type: 'color', easing: 'linear', duration: 1, from: [1, 1, 1], to: [0.5, 0.5, 0.5] },
  base: image([40, 40], [10, 60], { color: '@motion.cor' }),
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { caixa: image([60, 60], [100, 30], { anims: ['@motion.entra'] }) },
      { 'filho@motion.base': {} },
      { quadro: image([60, 60], [-100, 40]) },
      { botao: { type: 'panel', size: [60, 20], offset: [0, -60] } },
    ],
  },
};
const legacy = {
  namespace: 'antigo',
  mv: { anim_type: 'offset', easing: 'linear', duration: 1, from: [20, 10], to: [80, 10] },
  some: { anim_type: 'alpha', easing: 'linear', duration: 1, from: 0, to: 1 },
  anda: { anim_type: 'offset', easing: 'linear', duration: 1, from: [5, 5], to: [9, 9] },
  base: image([30, 30], '@antigo.anda'),
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { movel: image([50, 50], '@antigo.mv') },
      { fantasma: { ...image([50, 50], [-80, 10]), alpha: '@antigo.some' } },
      { 'copia@antigo.base': {} },
    ],
  },
};
const sprite = {
  namespace: 'sprites',
  flip: { anim_type: 'flip_book', fps: 10, frame_count: 4, frame_step: [16, 0], initial_uv: [0, 0] },
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      {
        quadros: {
          type: 'image',
          texture: 'textures/test/sheet',
          uv_size: [16, 16],
          size: [40, 40],
          uv: '@sprites.flip',
        },
      },
    ],
  },
};
const open = (name, data) =>
  p.evaluate(
    ({ name, data }) => {
      const t = window.studioTest;
      t.settings.set('preload', false);
      t.addDocument({ name, text: JSON.stringify(data, null, 2) });
      document.getElementById('zoom').value = '1';
      t.draw();
    },
    { name, data },
  );
const text = () => p.evaluate(() => window.studioTest.getDocument().text),
  data = () => p.evaluate(() => structuredClone(window.studioTest.getDocument().data)),
  active = () => p.evaluate(() => window.studioTest.animationTools.track?.name),
  undo = async () => {
    await p.evaluate(() => document.getElementById('undo').click());
    await p.waitForTimeout(150);
  },
  control = async name =>
    (await data()).main.controls.map(row => Object.entries(row)[0]).find(([key]) => key.split('@')[0] === name)[1],
  inspector = p.locator('#animation-keyframe-inspector'),
  entry = name => p.locator('#animation-list .animation-list-entry', { hasText: name }).first();
const animationMode = async () => {
  await p.locator('#animations-tab').click();
  await p.locator('#animation-list').waitFor();
};
const designMode = async () => {
  await p.locator('#design-tab').click();
  await p.waitForTimeout(150);
};
const pickTrack = async name => {
  await entry(name).click();
  const tab = inspector.getByRole('button', { name: 'Animação e keyframes', exact: true });
  await tab.click();
  await p.evaluate(() => {
    const a = window.studioTest.animationTools;
    a.selected = new Set([a.track.model.points[1].id]);
    a.focusedPoint = a.track.model.points[1];
    a.renderInspector();
    a.updateMarkers();
  });
};
const setTime = async value => {
  const field = inspector.getByLabel('Tempo do keyframe (s)', { exact: true });
  await field.fill(String(value));
  await field.press('Tab');
  await p.waitForTimeout(120);
};
const setEasing = async value => {
  await inspector.getByLabel('Easing', { exact: true }).selectOption(value);
  await p.waitForTimeout(120);
};
const point = name =>
  p.evaluate(name => {
    const t = window.studioTest,
      n = t.getPreview().items.find(n => n.runtimeName === name);
    return t.getPreview().coordinates().toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
  }, name);
const drag = async (name, dx, dy) => {
  const start = await point(name);
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  await p.mouse.move(start.x + dx, start.y + dy, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(200);
};
const select = name =>
  p.evaluate(
    name =>
      window.studioTest.selectItem(window.studioTest.getScene().items.find(n => n.runtimeName === name)),
    name,
  );
const lastToast = () => p.locator('#toast').textContent();
const createPreset = async (name, preset) => {
  await select(name);
  await p.locator('#animation-list').getByRole('button', { name: '＋ Nova animação' }).click();
  const dialog = p.locator('dialog.animation-create-dialog');
  await dialog.getByLabel('Preset de animação').selectOption(preset);
  await dialog.getByRole('button', { name: 'Criar e aplicar', exact: true }).click();
  await p.waitForTimeout(250);
};
const removal = async name => {
  await entry(name).click({ button: 'right' });
  await p.getByRole('menuitem', { name: 'Excluir animação' }).click();
  return p.getByRole('dialog', { name: 'Excluir animação', exact: true });
};

try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1000 });

  // ANIM-01: mover keyframe e trocar easing só mudam a definição, e a faixa ativa continua a mesma.
  await open('vinculo.json', motion);
  await animationMode();
  const original = await text(),
    caixa = await control('caixa');
  await pickTrack('entra');
  await setTime(1.25);
  assert.deepEqual(await control('caixa'), caixa);
  assert.equal((await data()).entra.duration, 1.25);
  assert.equal(await active(), 'entra');
  await setEasing('in_quad');
  assert.deepEqual(await control('caixa'), caixa);
  assert.equal((await data()).entra.easing, 'in_quad');
  assert.equal(await active(), 'entra');
  await undo();
  await undo();
  assert.equal(await text(), original);

  // Controle que herda o vínculo: a edição fica na definição, sem copiar nada para a instância.
  await pickTrack('cor');
  await setEasing('out_cubic');
  assert.deepEqual(await control('filho'), {});
  assert.equal((await data()).base.color, '@motion.cor');
  assert.equal((await data()).cor.easing, 'out_cubic');
  assert.equal(await active(), 'cor');
  await undo();
  assert.equal(await text(), original);

  // ANIM-02 e ANIM-04: vínculo novo mantém o literal, e o layout continua editável sem desligar a animação.
  await createPreset('quadro', 'slide_left');
  const created = await data(),
    definition = created.quadro_anim_offset;
  assert.deepEqual(await control('quadro'), {
    ...motion.main.controls[2].quadro,
    anims: ['@motion.quadro_anim_offset'],
  });
  assert.deepEqual([definition.from, definition.to], [[-140, 40], [-100, 40]]);
  await p.getByLabel('Modo de edição do preview').selectOption('layout');
  await drag('quadro', 30, 10);
  let quadro = await control('quadro');
  assert.deepEqual(quadro.anims, ['@motion.quadro_anim_offset']);
  assert.notDeepEqual(quadro.offset, [-100, 40]);
  assert.match(await lastToast(), /A posição base mudou/);
  assert.deepEqual((await data()).quadro_anim_offset, definition);
  await undo();
  assert.deepEqual((await control('quadro')).offset, [-100, 40]);
  await p.getByLabel('Modo de edição do preview').selectOption('keyframe');
  await designMode();
  await drag('quadro', 30, 10);
  quadro = await control('quadro');
  assert.deepEqual(quadro.anims, ['@motion.quadro_anim_offset']);
  assert.notDeepEqual(quadro.offset, [-100, 40]);
  assert.deepEqual((await data()).quadro_anim_offset, definition);
  await undo();
  await animationMode();
  assert(await p.evaluate(() => window.studioTest.animationTools.track.attached));

  // ANIM-02: remover o vínculo devolve o controle como estava, sem gravar o início da animação.
  const dialog = await removal('quadro_anim_offset');
  assert.equal(await dialog.getByLabel('Valor depois de remover').count(), 0);
  await dialog.getByRole('button', { name: 'Remover vínculo desta instância', exact: true }).click();
  await p.waitForTimeout(150);
  assert.deepEqual(await control('quadro'), { ...motion.main.controls[2].quadro, anims: [] });

  // Controle sem alpha com Aparecer: excluir não deixa alpha 0 nem esconde o controle.
  await createPreset('botao', 'fade_in');
  assert.deepEqual((await control('botao')).anims, ['@motion.botao_anim_alpha']);
  const fade = await removal('botao_anim_alpha');
  await fade.getByRole('button', { name: 'Excluir definição e vínculos locais', exact: true }).click();
  await p.waitForTimeout(150);
  const botao = await control('botao');
  assert(!Object.hasOwn(botao, 'alpha'));
  assert.deepEqual(botao.anims, []);
  assert.equal((await data()).botao_anim_alpha, undefined);
  await designMode();
  assert.equal(
    await p.evaluate(() => window.studioTest.getPreview().items.find(n => n.runtimeName === 'botao').alpha),
    1,
  );

  // Referência antiga na propriedade: fica onde está, o arraste explica e nada troca por número.
  await open('antigo.json', legacy);
  const beforeLegacy = await text();
  await drag('movel', 25, 15);
  assert.equal(await text(), beforeLegacy);
  assert.match(await lastToast(), /A posição vem de uma animação/);

  // O editor de ações também não grava o início da animação como valor do controle.
  await p.evaluate(() => {
    const t = window.studioTest,
      node = t.getScene().items.find(n => n.runtimeName === 'fantasma');
    t.selectItem(node);
    t.actionEditor.open(node);
  });
  const actions = p.getByRole('dialog', { name: 'Interações e ações', exact: true });
  await actions.getByRole('button', { name: '@antigo.some · remover', exact: true }).click();
  await actions.getByRole('button', { name: 'Aplicar ações', exact: true }).click();
  await p.waitForTimeout(150);
  assert(!Object.hasOwn(await control('fantasma'), 'alpha'));
  await undo();
  assert.equal(await text(), beforeLegacy);

  await animationMode();
  await p.getByLabel('Modo de edição do preview').selectOption('layout');
  await drag('movel', 25, 15);
  assert.equal(await text(), beforeLegacy);
  await p.getByLabel('Modo de edição do preview').selectOption('keyframe');
  await pickTrack('mv');
  await setEasing('in_quad');
  assert.equal((await control('movel')).offset, '@antigo.mv');
  await undo();
  assert.equal(await text(), beforeLegacy);

  // Remover a referência antiga pergunta o valor. Sem escolha, a propriedade sai.
  const ghost = await removal('some');
  assert.deepEqual(
    (await ghost.getByLabel('Valor depois de remover').locator('option').allTextContents()).map(
      label => label.split(' · ')[0],
    ),
    ['Remover a propriedade', 'Manter o valor inicial', 'Manter o valor final'],
  );
  await ghost.getByRole('button', { name: 'Excluir definição e vínculos locais', exact: true }).click();
  await p.waitForTimeout(150);
  assert(!Object.hasOwn(await control('fantasma'), 'alpha'));
  await undo();
  assert.equal(await text(), beforeLegacy);
  const slide = await removal('mv');
  await slide.getByLabel('Valor depois de remover').selectOption('to');
  await slide.getByRole('button', { name: 'Remover vínculo desta instância', exact: true }).click();
  await p.waitForTimeout(150);
  assert.deepEqual((await control('movel')).offset, [80, 10]);
  assert(Object.hasOwn(await data(), 'mv'));
  await undo();
  assert.equal(await text(), beforeLegacy);

  // Referência herdada não sai do controle: a remoção só libera depois de escolher um valor.
  const held = await removal('anda'),
    unlink = held.getByRole('button', { name: 'Remover vínculo desta instância', exact: true });
  assert(await unlink.isDisabled());
  assert.match(await held.innerText(), /vem da definição herdada/);
  await held.getByLabel('Valor depois de remover').selectOption('from');
  await unlink.click();
  await p.waitForTimeout(150);
  assert.deepEqual(await control('copia'), { offset: [5, 5] });
  assert.equal((await data()).base.offset, '@antigo.anda');
  await undo();
  assert.equal(await text(), beforeLegacy);

  // Spritesheet: definição não toca no controle, e o tamanho do quadro grava só quando muda.
  await designMode();
  await p.evaluate(async () => {
    const t = window.studioTest,
      canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 16;
    canvas.getContext('2d').fillRect(0, 0, 64, 16);
    const picture = new Image();
    picture.src = canvas.toDataURL();
    await picture.decode();
    t.assets.images.set('textures/test/sheet', picture);
  });
  await open('sprite.json', sprite);
  await animationMode();
  const quadros = await control('quadros');
  await inspector.getByRole('button', { name: 'Animação e keyframes', exact: true }).click();
  const fps = inspector.getByLabel('FPS da spritesheet', { exact: true });
  await fps.fill('12');
  await fps.press('Tab');
  await p.waitForTimeout(120);
  assert.equal((await data()).flip.fps, 12);
  assert.deepEqual(await control('quadros'), quadros);
  const width = inspector.getByLabel('Tamanho do quadro X', { exact: true });
  await width.fill('8');
  await width.press('Tab');
  await p.waitForTimeout(120);
  assert.deepEqual(await control('quadros'), { ...quadros, uv_size: [8, 16] });

  assert.deepEqual(errors, []);
  console.log('PASS vínculo de animação: definição não toca no controle, base preservada, remoção sem valor inventado');

  // Arquivo oficial: trocar o easing não copia a árvore herdada de common.base_screen.
  await designMode();
  const available = await fs.access(path.join(samples, 'test_anims_screen.json')).then(
    () => true,
    () => false,
  );
  if (!available) {
    console.log('BLOQUEADO PELO AMBIENTE: defina STUDIO_SAMPLES com a pasta bedrock-samples');
    process.exitCode = 77;
  } else {
    const pack = path.join(temp, 'pack');
    await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
    for (const file of ['test_anims_screen.json', 'ui_common.json'])
      await fs.copyFile(path.join(samples, file), path.join(pack, 'ui', file));
    await fs.writeFile(
      path.join(pack, 'ui/_ui_defs.json'),
      JSON.stringify({ ui_defs: ['ui/test_anims_screen.json', 'ui/ui_common.json'] }),
    );
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, pack);
    await p.evaluate(async () => {
      const t = window.studioTest;
      await t.openFolder(await window.studio.folder());
      const file = t.assets.files.find(row => row.relative === 'ui/test_anims_screen.json');
      await t.prepareOpen(async () => t.addDocument(await window.studio.read(file.path)));
    });
    await p.waitForFunction(() => window.studioTest.getDocument().name === 'test_anims_screen.json');
    await animationMode();
    const official = await text();
    await pickTrack('anim_arrow_color');
    await setEasing('out_cubic');
    const edited = await text(),
      outside = value => {
        const { anim_arrow_color, ...rest } = value;
        return rest;
      };
    assert(edited.length - official.length < 60, 'o arquivo cresceu ' + (edited.length - official.length));
    assert.deepEqual(outside(await data()), outside(parseUI(official).data));
    assert.equal(await active(), 'anim_arrow_color');
    assert.deepEqual(errors, []);
    console.log('PASS arquivo oficial: trocar easing muda só a definição');
  }
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
