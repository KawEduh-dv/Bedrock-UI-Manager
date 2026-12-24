// ANIM-07: gravar cadeia ou definição herdada pela timeline não duplica nem abandona chaves.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-chain-keys-'));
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
  const data = {
    namespace: 'm',
    main: {
      type: 'panel',
      size: [320, 180],
      controls: [
        { box: { type: 'image', texture: 'textures/ui/white', size: [20, 20], offset: '@m.seg_a' } },
        { kid: { type: 'image', texture: 'textures/ui/white', size: [20, 20], anims: ['@m.child'] } },
      ],
    },
    seg_a: { anim_type: 'offset', duration: 1, from: [0, 0], to: [10, 0], next: '@m.seg_b' },
    seg_b: { anim_type: 'offset', duration: 1, from: [10, 0], to: [10, 10], next: '@m.seg_c' },
    seg_c: { anim_type: 'offset', duration: 1, from: [10, 10], to: [0, 0] },
    base_anim: { anim_type: 'alpha', duration: 1, from: 0, to: 1 },
    'child@m.base_anim': { duration: 2 },
  };
  const original = Object.keys(data).sort();
  await p.evaluate(text => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    t.addDocument({ name: 'chain.json', text });
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'box'));
  }, JSON.stringify(data));
  await p.locator('#animations-tab').click();
  const keys = () => p.evaluate(() => Object.keys(window.studioTest.getDocument().data).sort());
  const open = runtimeName =>
    p.evaluate(name => {
      const t = window.studioTest,
        a = t.animationTools,
        target = t.getScene().items.find(n => n.runtimeName === name),
        reference = name === 'box' ? '@m.seg_a' : '@m.child';
      t.selectItem(target);
      const track =
        [...a.tracks.values()].find(track => track.reference === reference) ||
        a.addTrack(reference, a.targetNode(target) || target);
      a.activate(track.id);
      return track.model.points.length;
    }, runtimeName);
  assert.equal(await open('box'), 4);
  // Editar um valor do meio grava nas chaves seg_a, seg_b e seg_c.
  await p.evaluate(() => {
    const a = window.studioTest.animationTools;
    a.track.model.points[2].value = [20, 20];
    a.commit();
  });
  assert.deepEqual(await keys(), original, 'editar a cadeia não cria nem abandona chaves');
  let saved = await p.evaluate(() => structuredClone(window.studioTest.getDocument().data));
  assert.deepEqual(saved.seg_b.to, [20, 20]);
  assert.equal(saved.seg_a.next, '@m.seg_b');
  // Inserir e apagar um keyframe volta ao conjunto inicial de chaves, duas vezes seguidas.
  for (let round = 0; round < 2; round++) {
    await p.evaluate(() => window.studioTest.animationTools.insert(2.5));
    assert.equal((await keys()).length, original.length + 1);
    assert.ok((await keys()).includes('seg_a_segment_4'), 'segmento a mais com nome sem sufixo repetido');
    await p.evaluate(() => {
      const a = window.studioTest.animationTools,
        point = a.track.model.points.find(point => Math.abs(point.time - 2.5) < 0.0001);
      a.selected = new Set([point.id]);
      a.removeFrames();
    });
    assert.deepEqual(await keys(), original, 'apagar o keyframe remove o segmento que sobrou');
  }
  // Definição herdada continua na chave child@m.base_anim.
  assert.equal(await open('kid'), 2);
  await p.evaluate(() => {
    const a = window.studioTest.animationTools;
    a.track.model.points[1].value = 0.5;
    a.commit();
  });
  assert.deepEqual(await keys(), original, 'definição herdada não ganha chave child ao lado');
  saved = await p.evaluate(() => structuredClone(window.studioTest.getDocument().data));
  assert.equal(saved['child@m.base_anim'].to, 0.5);
  assert.deepEqual(errors, []);
  console.log(
    'PASS cadeia seg_a/seg_b/seg_c e definição herdada gravam nas chaves existentes; keyframe inserido e apagado volta ao conjunto inicial.',
  );
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
