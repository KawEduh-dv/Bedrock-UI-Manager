// REV2-desenho-1 no app real: com a ferramenta de desenho armada, Ctrl apertado antes do
// clique desenha sem guias (D14), em vez de abrir a seleção por área e não criar nada.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-draw-ctrl-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const { firstWindow, show, close } = await launchTestApp({ temp, env });
try {
  const p = await firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await show();
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'ctrl.json',
      text: JSON.stringify({ namespace: 'ctrl', main: { type: 'panel', size: [320, 180], controls: [] } }, null, 2),
    });
    document.querySelector('#width').value = '320';
    document.querySelector('#height').value = '180';
    const zoom = document.querySelector('#zoom');
    zoom.value = '2';
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    t.render();
  });
  const client = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const t = window.studioTest,
          root = t.getScene().items.find(n => n.depth === 0);
        return t.getPreview().coordinates().toClient({ x: root.x + x, y: root.y + y });
      },
      [x, y],
    );
  const original = await p.evaluate(() => window.studioTest.getDocument().text);
  // A borda direita termina a 2 px do centro do pai (160): sem Ctrl ela encaixaria.
  await p.getByRole('button', { name: 'Desenhar painel', exact: true }).click();
  const a = await client(100, 40),
    b = await client(158, 100);
  await p.mouse.move(a.x, a.y);
  await p.keyboard.down('Control');
  await p.mouse.down();
  await p.mouse.move(b.x, b.y, { steps: 6 });
  const during = await p.evaluate(() => ({
    marquee: !document.querySelector('.marquee-outline')?.hidden,
    guides: !document.querySelector('.studio-drawing-guides')?.hidden,
  }));
  await p.mouse.up();
  await p.keyboard.up('Control');
  await p.waitForTimeout(250);
  assert.equal(during.marquee, false, 'a seleção por área não abre com a ferramenta armada');
  assert.equal(during.guides, false, 'Ctrl desliga as guias do desenho');
  const data = await p.evaluate(() => window.studioTest.getDocument().data);
  assert.notEqual(JSON.stringify(data), JSON.stringify(JSON.parse(original)), 'o desenho com Ctrl cria o controle');
  const panel = Object.values(data.main.controls[0])[0];
  assert.equal(panel.type, 'panel');
  assert.deepEqual(panel.size, [58, 60], 'sem encaixe, a borda fica onde o ponteiro soltou');
  assert.deepEqual(errors, []);
  console.log('PASS Ctrl antes do clique com a ferramenta armada desenha sem guias e não abre a seleção por área');
} finally {
  await close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
