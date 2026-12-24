// UX-33: numa tela com screen > panel 100%, o clique sem pintura em área vazia selecionava o painel de
// tela cheia em vez de limpar a seleção (D16), e Esc só limpava a seleção múltipla. O clique em área
// vazia limpa, o painel menor continua selecionável pelo clique, e Esc com o foco na prévia limpa a
// seleção de um controle só.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-fullscreen-click-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1550, 980);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'tela_cheia.json',
      text: JSON.stringify({
        namespace: 'tela_cheia',
        main: {
          type: 'screen',
          controls: [
            {
              cheio: {
                type: 'panel',
                size: ['100%', '100%'],
                controls: [
                  {
                    menor: {
                      type: 'panel',
                      size: [120, 60],
                      anchor_from: 'top_left',
                      anchor_to: 'top_left',
                      offset: [20, 20],
                    },
                  },
                ],
              },
            },
          ],
        },
      }),
    });
    document.querySelector('#visual')?.click();
    t.render();
  });
  await p.waitForFunction(() => window.studioTest.getScene()?.items.some(n => n.runtimeName === 'menor'));
  const client = (name, dx, dy) =>
    p.evaluate(
      ([name, dx, dy]) => {
        const t = window.studioTest,
          n = t.getScene().items.find(item => item.runtimeName === name);
        return t.getPreview().coordinates().toClient({ x: n.x + n.w * dx, y: n.y + n.h * dy });
      },
      [name, dx, dy],
    );
  const selected = () =>
    p.evaluate(() => {
      const t = window.studioTest,
        key = t.getPreview().options.selected;
      return key ? t.getScene().items.find(n => n.key === key)?.runtimeName || key : null;
    });
  const click = async point => {
    await p.mouse.move(point.x, point.y);
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForTimeout(200);
  };
  await click(await client('menor', 0.5, 0.5));
  assert.equal(await selected(), 'menor', 'o painel menor continua selecionável pelo clique');
  // Área vazia, longe do painel menor, dentro do painel de 100%.
  await click(await client('cheio', 0.8, 0.8));
  assert.equal(await selected(), null, 'clique em área vazia da tela selecionou ' + (await selected()));
  await click(await client('menor', 0.5, 0.5));
  assert.equal(await selected(), 'menor');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  assert.equal(await selected(), null, 'Esc com a prévia em foco não limpou a seleção de um controle');
  assert.deepEqual(errors, []);
  console.log('fullscreen-panel-click-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
