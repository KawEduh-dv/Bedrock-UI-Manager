// FID-14, por pixel no canvas real, em modo Limpo: grayscale (direto e por #grayscale),
// cor padrão branca do label, locked_color e locked_alpha com pai enabled: false.
// O comportamento exato no jogo ainda precisa ser confirmado no Minecraft (D30).
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-visual-properties-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
const at = (x, y, extra = {}) => ({ anchor_from: 'top_left', anchor_to: 'top_left', offset: [x, y], ...extra });
const label = (text, extra = {}) => ({ type: 'label', text, font_scale_factor: 2, size: [60, 24], layer: 5, ...at(0, 0), ...extra });
const ui = {
  namespace: 'visual_properties',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { back: { type: 'image', texture: 'textures/test/black', size: [320, 180], ...at(0, 0), layer: 1 } },
      { gray: { type: 'image', texture: 'textures/test/red', size: [20, 20], grayscale: true, ...at(10, 10), layer: 5 } },
      { plain: { type: 'image', texture: 'textures/test/red', size: [20, 20], ...at(40, 10), layer: 5 } },
      {
        bound: {
          type: 'image',
          texture: 'textures/test/red',
          size: [20, 20],
          ...at(70, 10),
          layer: 5,
          property_bag: { '#locked': true },
          bindings: [{ binding_type: 'view', source_property_name: '(#locked)', target_property_name: '#grayscale' }],
        },
      },
      { white_box: { type: 'panel', size: [60, 24], ...at(10, 50), controls: [{ white: label('MMM') }] } },
      {
        locked_box: {
          type: 'panel',
          size: [60, 24],
          enabled: false,
          ...at(10, 90),
          controls: [{ locked: label('MMM', { locked_color: [1, 0, 0] }) }],
        },
      },
      {
        free_box: {
          type: 'panel',
          size: [60, 24],
          ...at(100, 90),
          controls: [{ free: label('MMM', { locked_color: [1, 0, 0] }) }],
        },
      },
      {
        faded_box: {
          type: 'panel',
          size: [60, 24],
          enabled: false,
          ...at(10, 130),
          controls: [{ faded: label('MMM', { locked_alpha: 0.5 }) }],
        },
      },
    ],
  },
};
try {
  const p = await app.firstWindow();
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const result = await p.evaluate(async ui => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    const bitmap = async color => {
      const c = document.createElement('canvas');
      c.width = c.height = 4;
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, 4, 4);
      const image = new Image();
      image.src = c.toDataURL();
      await image.decode();
      return image;
    };
    const textures = { 'textures/test/red': await bitmap('#ff0000'), 'textures/test/black': await bitmap('#000000') };
    const install = () => {
      for (const [key, image] of Object.entries(textures)) {
        t.assets.images.set(key, image);
        t.assets.imageStatus.set(key, { state: 'ready' });
      }
    };
    install();
    t.addDocument({ name: 'visual-properties.json', text: JSON.stringify(ui) });
    document.getElementById('clean').checked = true;
    const debug = document.getElementById('debug');
    if (debug) debug.checked = false;
    install();
    t.draw();
    const preview = t.getPreview(),
      ctx = preview.canvas.getContext('2d'),
      m = preview.coordinates().drawing,
      cx = x => m[0] * x + m[4],
      cy = y => m[3] * y + m[5],
      node = name => t.getScene().items.find(n => n.runtimeName === name),
      center = name => {
        const n = node(name);
        return [...ctx.getImageData(Math.floor(cx(n.x + n.w / 2)), Math.floor(cy(n.y + n.h / 2)), 1, 1).data];
      },
      // Pixel mais claro dentro do controle (o miolo do texto, sem antialias).
      brightest = name => {
        const n = node(name),
          x0 = Math.floor(cx(n.x)),
          y0 = Math.floor(cy(n.y)),
          w = Math.max(1, Math.ceil(cx(n.x + n.w)) - x0),
          h = Math.max(1, Math.ceil(cy(n.y + n.h)) - y0),
          d = ctx.getImageData(x0, y0, w, h).data;
        let best = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i += 4)
          if (d[i] + d[i + 1] + d[i + 2] > best[0] + best[1] + best[2]) best = [d[i], d[i + 1], d[i + 2], d[i + 3]];
        return best;
      };
    return {
      gray: center('gray'),
      plain: center('plain'),
      bound: center('bound'),
      white: brightest('white'),
      locked: brightest('locked'),
      free: brightest('free'),
      faded: brightest('faded'),
    };
  }, ui);
  console.log(JSON.stringify(result));
  const checks = [],
    check = (label, ok, detail) => checks.push({ label, ok: !!ok, detail }),
    isGray = c => Math.abs(c[0] - c[1]) <= 3 && Math.abs(c[1] - c[2]) <= 3 && c[0] > 20,
    isRed = c => c[0] > 200 && c[1] < 40 && c[2] < 40;
  check('grayscale true desenha a imagem em cinza', isGray(result.gray), result.gray);
  check('sem grayscale a imagem continua vermelha', isRed(result.plain), result.plain);
  check('#grayscale por binding desenha em cinza', isGray(result.bound), result.bound);
  check('label sem color é branco', result.white[0] >= 250 && result.white[1] >= 250 && result.white[2] >= 250, result.white);
  check('locked_color vale com pai enabled: false', isRed(result.locked), result.locked);
  check('locked_color não vale com pai habilitado', !isRed(result.free) && result.free[1] >= 250, result.free);
  check('locked_alpha 0.5 deixa o texto pela metade', result.faded[0] > 100 && result.faded[0] < 160, result.faded);
  for (const c of checks) console.log((c.ok ? 'ok   ' : 'FALHA') + ' FID-14 ' + c.label + (c.ok ? '' : ' ' + JSON.stringify(c.detail)));
  assert.deepEqual(
    checks.filter(c => !c.ok).map(c => c.label),
    [],
  );
  console.log('PASS propriedades visuais (FID-14); comportamento do jogo ainda a confirmar no Minecraft.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
