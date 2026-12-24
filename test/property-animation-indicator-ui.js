// INS-021: linha animada por anims avisa no Inspector, e filho sem offset ganha faixa direto.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-anim-indicator-'));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow(),
    errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'anim-indicator.json',
      text: JSON.stringify({
        namespace: 'ind',
        mover: { anim_type: 'offset', easing: 'linear', duration: 1, from: [0, 0], to: [90, 0] },
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [
            {
              box: {
                type: 'stack_panel',
                size: [120, 80],
                controls: [
                  { s1: { type: 'image', texture: 'textures/ui/white', size: [40, 20], offset: [10, 0], anims: ['@ind.mover'] } },
                  { s2: { type: 'image', texture: 'textures/ui/white', size: [40, 20] } },
                ],
              },
            },
          ],
        },
      }),
    });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 's1'));
  });
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  const indicator = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#inspector .property-editor')].find(r =>
      r.querySelector('strong')?.textContent === 'offset',
    );
    return {
      animated: row?.dataset.animated || '',
      text: row?.querySelector('.property-animated')?.textContent || '',
      size: [...document.querySelectorAll('#inspector .property-editor')]
        .find(r => r.querySelector('strong')?.textContent === 'size')
        ?.querySelector('.property-animated')?.textContent || '',
    };
  });
  assert.equal(indicator.animated, 'true', 'A linha offset diz que está animada: ' + JSON.stringify(indicator));
  assert.match(indicator.text, /Animado por anims · ind\.mover/);
  assert.equal(indicator.size, '', 'size não tem animação e não ganha aviso');
  // Filho sem offset explícito: o botão aparece no grupo de animações e cria a faixa direto.
  await page.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 's2'));
  });
  await page.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
  const animate = page.locator('#inspector').getByRole('button', { name: 'Animar offset', exact: true });
  assert.equal(await animate.count(), 1, 'Há um botão Animar offset para o filho sem offset');
  await animate.click();
  const state = await page.evaluate(() => {
    const a = window.studioTest.animationTools;
    return { active: a.active, track: a.track?.model?.type, status: a.status?.textContent || '' };
  });
  assert.equal(state.active, true);
  assert.equal(state.track, 'offset');
  assert.match(state.status, /parte do lugar que o stack ou grid dá ao controle/, JSON.stringify(state));
  assert.deepEqual(errors, []);
  console.log('PASS Inspector avisa a linha animada por anims e anima offset de filho de stack sem valor fixo.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true });
}
