// ANIM-06: spritesheet nova criada com a aba Animação ativa, campos preenchidos fora de ordem.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-sprite-new-')),
  pack = path.join(temp, 'pack');
await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
await fs.mkdir(path.join(pack, 'textures/test'), { recursive: true });
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1050 });
  // Tira horizontal de 70x7: 10 quadros de 7x7.
  const png = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 70;
    c.height = 7;
    const ctx = c.getContext('2d');
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'hsl(' + i * 36 + ',90%,50%)';
      ctx.fillRect(i * 7, 0, 7, 7);
    }
    return c.toDataURL().split(',')[1];
  });
  await fs.writeFile(path.join(pack, 'textures/test/strip.png'), Buffer.from(png, 'base64'));
  const data = {
    namespace: 'tira',
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [{ strip: { type: 'image', texture: 'textures/test/strip', size: [56, 56] } }],
    },
  };
  await fs.writeFile(path.join(pack, 'ui/tira.json'), JSON.stringify(data));
  await app.app.evaluate(
    ({ dialog }, root) => (dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] })),
    pack,
  );
  await p.evaluate(async () => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    await t.openFolder(await window.studio.folder());
    const f = t.assets.files.find(f => f.relative === 'ui/tira.json');
    await t.prepareOpen(async () => t.addDocument(await window.studio.read(f.path)));
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'strip'));
  });
  // A tira precisa estar carregada para o quadro de partida vir dela (ANIM-36).
  await p.waitForFunction(() => !!window.studioTest.assets.images.get('textures/test/strip'), null, { timeout: 15000 });
  await p.locator('#animations-tab').click();
  const inspector = p.locator('#animation-keyframe-inspector'),
    doc = () => p.evaluate(() => structuredClone(window.studioTest.getDocument().data));
  // Aba Animação ativa antes de criar: era aqui que o diálogo travava.
  const animationTab = inspector.getByRole('button', { name: 'Animação e keyframes' });
  if (await animationTab.isEnabled()) await animationTab.click();
  await p.locator('#animation-list').getByRole('button', { name: '＋ Nova animação' }).click();
  const dialog = p.locator('dialog.animation-create-dialog');
  await dialog.getByLabel('Propriedade animada').selectOption('flip_book');
  await dialog.getByRole('button', { name: 'Criar e aplicar' }).click();
  assert.equal(
    await p.locator('dialog.animation-create-dialog[open]').count(),
    0,
    'o diálogo não pode travar: ' + ((await dialog.count()) ? await dialog.innerText() : ''),
  );
  assert.equal(
    await p.evaluate(() => [...window.studioTest.animationTools.tracks.values()].filter(t => !t.reference).length),
    0,
    'nenhuma faixa em rascunho pode sobrar',
  );
  let saved = await doc();
  const name = Object.keys(saved).find(key => saved[key]?.anim_type === 'flip_book');
  assert.ok(name, 'a definição flip_book foi criada');
  assert.equal(typeof saved[name].frame_step, 'number', 'frame_step sai como número');
  // ANIM-36: sem uv_size nem metadados, a tira 70x7 já começa com quadro 7x7 e 10 quadros.
  assert.deepEqual(saved.main.controls[0].strip.uv_size, [7, 7], 'uv_size da tira gravado na criação');
  assert.equal(saved[name].frame_count, 10, 'quantidade de quadros da tira na criação');
  await inspector.getByRole('button', { name: 'Animação e keyframes' }).click();
  await inspector.getByLabel('Tamanho do quadro X', { exact: true }).waitFor({ timeout: 15000 });
  const labels = await inspector.locator('label.field > span').allTextContents();
  assert.ok(!labels.includes('Tempo do keyframe (s)'), 'flip_book não mostra campos de keyframe: ' + labels);
  // Ordem fora do natural: quantidade primeiro (ainda não cabe), altura antes da largura.
  for (const [label, value] of [
    ['Quantidade de quadros', 10],
    ['Tamanho do quadro Y', 7],
    ['Tamanho do quadro X', 7],
  ]) {
    const field = inspector.getByLabel(label, { exact: true });
    await field.fill(String(value));
    await field.press('Tab');
    await p.waitForTimeout(150);
  }
  saved = await doc();
  assert.deepEqual(saved.main.controls[0].strip.uv_size, [7, 7]);
  assert.equal(saved[name].frame_count, 10);
  assert.equal(saved[name].frame_step, 7, 'frame_step acompanha a largura do quadro');
  assert.equal(saved[name].next, undefined);
  assert.equal(await inspector.locator('.animation-sprite-frames button').count(), 10);
  // Parar no último quadro grava looping:false, não next.
  await inspector.getByRole('checkbox', { name: 'Loop da spritesheet', exact: true }).uncheck();
  saved = await doc();
  assert.equal(saved[name].looping, false);
  assert.equal(saved[name].next, undefined);
  await p.locator('#design-tab').click();
  const uv = await p.evaluate(() => {
    const t = window.studioTest;
    t.playback.enabled = true;
    t.playback.running = false;
    t.playback.event = 'screen.enter';
    t.playback.time = 0.15;
    t.draw();
    return t.getScene().items.find(n => n.runtimeName === 'strip').value.uv;
  });
  assert.deepEqual(uv, [7, 0], 'a prévia avança um quadro de 7 px');
  assert.deepEqual(errors, []);
  console.log(
    'PASS flip_book novo com a aba Animação ativa: sem faixa fantasma, campos de sprite, preenchimento fora de ordem grava uv_size [7,7], 10 quadros, frame_step 7 e looping:false.',
  );
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
