// DES-32: arrastar no canvas um filho de Stack Panel move o contêiner inteiro, e o status diz isso
// já no primeiro arraste. No modo Keyframe o mesmo gesto anima só o filho, e o status também diz.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-flow-notice-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
  const white = extra => ({ type: 'image', texture: 'textures/ui/white', size: [40, 40], ...extra });
  const doc = {
    namespace: 'aviso',
    mv: { anim_type: 'offset', from: [0, 0], to: [0, 0], duration: 1 },
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [
        {
          stack: {
            type: 'stack_panel',
            orientation: 'horizontal',
            size: [120, 40],
            controls: [{ s1: white() }, { s2: white({ anims: ['@aviso.mv'] }) }, { s3: white() }],
          },
        },
      ],
    },
  };
  await p.evaluate(doc => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    // Nome longo de propósito: com ele o status do arraste passa da largura do rodapé.
    t.addDocument({ name: 'aviso-de-arraste-em-filho-de-stack-panel-com-nome-longo.json', text: JSON.stringify(doc) });
    document.getElementById('zoom').value = '1';
    t.draw();
  }, doc);
  const center = () =>
    p.evaluate(() => {
      const t = window.studioTest,
        n = t.getPreview().items.find(n => n.runtimeName === 's2');
      return t.getPreview().coordinates().toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
    });
  // A página não pode ganhar barra de rolagem nem mover o canvas por causa do texto do status.
  const frame = () =>
    p.evaluate(() => ({
      left: document.getElementById('canvas').getBoundingClientRect().left,
      overflow: document.documentElement.scrollHeight > innerHeight,
    }));
  // Status lido com o botão ainda apertado: é o que a pessoa vê durante o arraste.
  const dragStatus = async () => {
    const s = await center();
    await p.mouse.move(s.x, s.y);
    const before = await frame();
    await p.mouse.down();
    await p.mouse.move(s.x + 20, s.y + 10, { steps: 5 });
    await p.waitForTimeout(150);
    const status = await p.evaluate(() => document.getElementById('status').textContent),
      during = await frame();
    // O aviso longo quebrava em duas linhas, passava do rodapé e a barra de rolagem estreitava o
    // palco: o canvas andava 5 px no meio do gesto e o controle pulava junto (container-selection-ui).
    assert.equal(during.overflow, false, 'o status do arraste fez a página rolar: ' + status);
    assert.equal(during.left, before.left, 'o canvas andou durante o arraste: ' + status);
    await p.mouse.up();
    await p.waitForTimeout(250);
    return status;
  };

  const layout = await dragStatus();
  assert.match(layout, /O Stack Panel decide a posição deste filho/, 'arraste sem aviso no status: ' + layout);
  assert.match(layout, /stack › s2/);
  assert.equal(
    await p.evaluate(() => window.studioTest.getPreview().options.selected),
    await p.evaluate(() => window.studioTest.getScene().items.find(n => n.runtimeName === 'stack').key),
    'fora da Animação o arraste continua movendo o contêiner',
  );
  await p.keyboard.press('Control+z');

  await p.evaluate(() => {
    const t = window.studioTest,
      n = t.getScene().items.find(n => n.runtimeName === 's2');
    t.selectItem(n);
    t.animationTools.open(n);
  });
  await p.locator('#animation-list .animation-list-entry', { hasText: /^\s*mv\s*$/ }).first().click();
  await p.getByLabel('Modo de edição do preview').selectOption('keyframe');
  await p.evaluate(() => window.studioTest.animationTools.scrub(0));
  await p.waitForTimeout(200);
  const keyframe = await dragStatus();
  assert.match(keyframe, /Filho de Stack Panel: no modo Keyframe o arraste anima só este filho/, 'Keyframe sem aviso: ' + keyframe);
  assert.deepEqual(errors, []);
  console.log('PASS arraste de filho de Stack Panel avisa no status, fora da Animação e no modo Keyframe');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
