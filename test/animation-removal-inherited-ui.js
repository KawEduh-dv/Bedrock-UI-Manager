// ANIM-45 no app real: excluir uma animação que outra definição herda (`filho@ns.nome`) não pode apagar
// a base. O diálogo explica o motivo, desliga a exclusão e o arquivo continua igual.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-heranca-anim-'))),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));

const white = 'textures/ui/white_background',
  image = (offset, extra = {}) => ({ type: 'image', texture: white, size: [40, 40], offset, ...extra });
const data = {
  namespace: 'heranca',
  aparece: { anim_type: 'alpha', easing: 'linear', duration: 1, from: 0, to: 1 },
  'lento@heranca.aparece': { duration: 3 },
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { caixa: image([-60, 0], { anims: ['@heranca.aparece'] }) },
      { outra: image([60, 0], { anims: ['@heranca.lento'] }) },
    ],
  },
};

try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.setViewportSize({ width: 1600, height: 1000 });
  await p.evaluate(data => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({ name: 'heranca.json', text: JSON.stringify(data, null, 2) });
    document.getElementById('zoom').value = '1';
    t.draw();
  }, data);
  const original = await p.evaluate(() => window.studioTest.getDocument().text);
  await p.locator('#animations-tab').click();
  await p.locator('#animation-list').waitFor();
  const entries = p.locator('#animation-list .animation-list-entry'),
    texts = await entries.allTextContents(),
    index = texts.findIndex(text => text.includes('aparece') && !text.includes('lento'));
  assert.ok(index >= 0, 'entrada aparece não encontrada: ' + JSON.stringify(texts));
  await entries.nth(index).click({ button: 'right' });
  await p.getByRole('menuitem', { name: 'Excluir animação' }).click();
  const dialog = p.getByRole('dialog', { name: 'Excluir animação', exact: true });
  await dialog.waitFor();
  assert.match(await dialog.textContent(), /Outra definição herda desta animação.*lento@heranca\.aparece/);
  const remove = dialog.getByRole('button', { name: 'Excluir definição e vínculos locais', exact: true });
  assert.equal(await remove.isDisabled(), true, 'a exclusão continuou disponível com um herdeiro');
  await remove.click({ force: true }).catch(() => {});
  await p.waitForTimeout(150);
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().text), original);
  assert.deepEqual(errors, []);
  console.log('PASS ANIM-45: definição herdada não é excluída e o diálogo explica o motivo');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
