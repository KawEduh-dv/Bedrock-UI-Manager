// ANIM-37: configuração de spritesheet ainda inválida conta como trabalho não salvo (D3) e sair do modo
// Animação pergunta antes de descartá-la.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-sprite-pending-')),
  pack = path.join(temp, 'pack');
await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
await fs.mkdir(path.join(pack, 'textures/test'), { recursive: true });
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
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
    anim: { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: 10, fps: 8, frame_step: 7 },
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [
        { strip: { type: 'image', texture: 'textures/test/strip', size: [56, 56], uv_size: [7, 7], uv: '@tira.anim' } },
      ],
    },
  };
  await fs.writeFile(path.join(pack, 'ui/tira.json'), JSON.stringify(data, null, 2));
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
  await p.waitForFunction(() => !!window.studioTest.assets.images.get('textures/test/strip'), null, { timeout: 15000 });
  const title = () => p.evaluate(() => document.title),
    active = () => p.evaluate(() => !!window.studioTest.animationTools.active),
    saved = () => p.evaluate(() => structuredClone(window.studioTest.getDocument().data));
  assert.ok(!(await title()).startsWith('●'), 'o arquivo abriu limpo: ' + (await title()));
  await p.locator('#animations-tab').click();
  await p.locator('#animation-list .animation-list-entry', { hasText: /^\s*anim\s*$/ }).first().click();
  const inspector = p.locator('#animation-keyframe-inspector');
  const tab = inspector.getByRole('button', { name: 'Animação e keyframes' });
  if (await tab.count() && (await tab.isEnabled())) await tab.click();
  const count = inspector.getByLabel('Quantidade de quadros', { exact: true });
  await count.waitFor({ timeout: 15000 });
  // 11 quadros de 7 px não cabem na imagem de 70 px: a configuração fica só no rascunho da faixa.
  await count.fill('11');
  await count.press('Tab');
  await p.waitForTimeout(300);
  // O rascunho não pode mudar o documento: nem o texto nem os dados em memória.
  assert.equal((await saved()).anim.frame_count, 10, 'a configuração inválida mudou os dados do documento');
  assert.equal(JSON.parse(await p.evaluate(() => window.studioTest.getDocument().text)).anim.frame_count, 10);
  assert.ok((await title()).startsWith('●'), 'a configuração inválida não conta como não salva: ' + (await title()));
  // Cancelar a pergunta mantém o modo Animação e o rascunho.
  let asked = '';
  p.once('dialog', dialog => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await p.locator('#design-tab').click();
  await p.waitForTimeout(300);
  assert.match(asked, /spritesheet/, 'sair do modo Animação não perguntou');
  assert.equal(await active(), true, 'cancelar saiu do modo Animação');
  assert.ok((await title()).startsWith('●'));
  // Confirmar descarta o rascunho e o arquivo volta a contar como salvo.
  p.once('dialog', dialog => void dialog.accept());
  await p.locator('#design-tab').click();
  await p.waitForTimeout(300);
  assert.equal(await active(), false);
  assert.ok(!(await title()).startsWith('●'), 'descartado, o título continua com alteração: ' + (await title()));
  assert.equal((await saved()).anim.frame_count, 10);
  assert.deepEqual(errors, []);
  console.log('PASS spritesheet inválida conta como não salva e sair do modo Animação pergunta antes de descartar.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
