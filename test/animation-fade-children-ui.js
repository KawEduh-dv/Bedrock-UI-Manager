// ANIM-48 no app real: Criar e aplicar um fade pelo editor de animações num controle com filhos liga
// propagate_alpha, como o assistente faz desde o BIB-05 (D118). Sem filhos ou com outro tipo, nada muda,
// e um Desfazer volta tudo.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-fade-filhos-'))),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));

const white = 'textures/ui/white_background',
  image = offset => ({ type: 'image', texture: white, size: [20, 20], offset });
const data = {
  namespace: 'fade',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { grupo: { type: 'panel', size: [80, 80], offset: [-80, 0], controls: [{ a: image([0, 0]) }] } },
      { sozinho: { type: 'panel', size: [60, 20], offset: [80, -40] } },
      { movel: { type: 'panel', size: [80, 80], offset: [80, 40], controls: [{ b: image([0, 0]) }] } },
    ],
  },
};
const text = () => p.evaluate(() => window.studioTest.getDocument().text),
  control = async name =>
    JSON.parse(await text())
      .main.controls.map(row => Object.entries(row)[0])
      .find(([key]) => key === name)[1];
const createPreset = async (name, preset) => {
  await p.evaluate(
    name => window.studioTest.selectItem(window.studioTest.getScene().items.find(n => n.runtimeName === name)),
    name,
  );
  await p.locator('#animation-list').getByRole('button', { name: '＋ Nova animação' }).click();
  const dialog = p.locator('dialog.animation-create-dialog');
  await dialog.getByLabel('Preset de animação').selectOption(preset);
  await dialog.getByRole('button', { name: 'Criar e aplicar', exact: true }).click();
  await p.waitForTimeout(250);
  assert.equal(await dialog.count(), 0, 'o diálogo continuou aberto');
};

try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1000 });
  await p.evaluate(data => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({ name: 'fade.json', text: JSON.stringify(data, null, 2) });
    document.getElementById('zoom').value = '1';
    t.draw();
  }, data);
  const original = await text();
  await p.locator('#animations-tab').click();
  await p.locator('#animation-list').waitFor();

  await createPreset('grupo', 'fade_in');
  const grupo = await control('grupo');
  assert.deepEqual(grupo.anims, ['@fade.grupo_anim_alpha']);
  assert.equal(grupo.propagate_alpha, true, 'fade num controle com filhos não ligou propagate_alpha');

  await createPreset('sozinho', 'fade_in');
  assert.equal(Object.hasOwn(await control('sozinho'), 'propagate_alpha'), false);

  await createPreset('movel', 'slide_left');
  assert.equal(Object.hasOwn(await control('movel'), 'propagate_alpha'), false);

  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => document.getElementById('undo').click());
    await p.waitForTimeout(150);
  }
  assert.equal(await text(), original, 'Desfazer não voltou ao arquivo original');
  assert.deepEqual(errors, []);
  console.log('PASS ANIM-48: fade do editor de animações liga propagate_alpha só em controle com filhos');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
