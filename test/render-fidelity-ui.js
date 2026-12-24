// Fidelidade do render (frente fidelidade, etapa 1), por pixel no canvas real, em modo Limpo:
// FID-06 label default numa linha, sem recorte; FID-07 alinhamento pelo anchor; FID-08 hotbar sem
// botão sintético e com slots; FID-09 tiled por eixo estica o outro eixo, tiled_scale e tiled com uv.
// O comportamento do jogo nesses pontos ainda precisa ser confirmado no Minecraft (D30).
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-render-fidelity-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
const at = (x, y, extra = {}) => ({ anchor_from: 'top_left', anchor_to: 'top_left', offset: [x, y], ...extra });
const red = [1, 0, 0];
const row = (name, y, label) => ({
  [name]: {
    type: 'panel',
    size: [200, 12],
    ...at(0, y),
    controls: [{ [name + '_label']: { type: 'label', text: 'Oi', size: [200, 12], color: red, layer: 5, ...label } }],
  },
});
const ui = {
  namespace: 'render_fidelity',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      // FID-07
      row('middle', 60, { anchor_from: 'top_middle', anchor_to: 'top_middle' }),
      row('right', 75, { anchor_from: 'top_right', anchor_to: 'top_right' }),
      row('omitted', 90, {}),
      row('explicit', 105, { anchor_from: 'top_right', anchor_to: 'top_right', text_alignment: 'left' }),
      // FID-06
      {
        narrow: {
          type: 'panel',
          size: [30, 12],
          ...at(0, 125),
          controls: [{ fuel: { type: 'label', text: 'Combustível', color: red, layer: 5, ...at(0, 0) } }],
        },
      },
      // FID-08
      { btn: { type: 'button', size: [20, 20], ...at(10, 145), layer: 5 } },
      {
        hotbar: {
          type: 'panel',
          size: ['100%c', 22],
          ...at(60, 150),
          controls: [{ slots: { type: 'custom', renderer: 'hotbar_slots_renderer', size: [0, 22], ...at(0, 0), layer: 5 } }],
        },
      },
      // FID-09
      { strip: { type: 'image', texture: 'textures/test/strip', size: [100, 20], tiled: 'y', ...at(210, 0), layer: 5 } },
      {
        checker: {
          type: 'image',
          texture: 'textures/test/checker',
          size: [16, 16],
          tiled: true,
          tiled_scale: [2, 2],
          ...at(210, 30),
          layer: 5,
        },
      },
      {
        region: {
          type: 'image',
          texture: 'textures/test/row',
          size: [8, 4],
          tiled: 'x',
          uv: [1, 0],
          uv_size: [2, 1],
          ...at(210, 60),
          layer: 5,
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
    const bitmap = async (w, h, paint) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      paint(g);
      const image = new Image();
      image.src = c.toDataURL();
      await image.decode();
      return image;
    };
    const textures = {
      'textures/test/strip': await bitmap(30, 1, g => {
        g.fillStyle = '#00ff00';
        g.fillRect(0, 0, 30, 1);
      }),
      'textures/test/checker': await bitmap(2, 2, g => {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 2, 2);
        g.fillStyle = '#000';
        g.fillRect(1, 0, 1, 1);
        g.fillRect(0, 1, 1, 1);
      }),
      'textures/test/row': await bitmap(4, 1, g => {
        ['#ff0000', '#0000ff', '#00ff00', '#ffff00'].forEach((color, x) => {
          g.fillStyle = color;
          g.fillRect(x, 0, 1, 1);
        });
      }),
    };
    for (let i = 0; i < 9; i++)
      textures['textures/ui/hotbar_' + i] = await bitmap(20, 22, g => {
        g.fillStyle = `rgb(${20 * i},${200 - 10 * i},255)`;
        g.fillRect(0, 0, 20, 22);
      });
    const install = () => {
      for (const [key, image] of Object.entries(textures)) {
        t.assets.images.set(key, image);
        t.assets.imageStatus.set(key, { state: 'ready' });
      }
    };
    install();
    t.addDocument({ name: 'render-fidelity.json', text: JSON.stringify(ui) });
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
      pixel = (x, y) => [...ctx.getImageData(Math.floor(cx(x)), Math.floor(cy(y)), 1, 1).data],
      node = name => t.getScene().items.find(n => n.runtimeName === name),
      isRed = (d, i) => d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 90,
      // Faixa horizontal dos pixels vermelhos dentro de um retângulo, em fração da largura.
      redSpan = (x, y, w, h) => {
        const x0 = Math.floor(cx(x)),
          y0 = Math.floor(cy(y)),
          pw = Math.max(1, Math.ceil(cx(x + w)) - x0),
          ph = Math.max(1, Math.ceil(cy(y + h)) - y0),
          d = ctx.getImageData(x0, y0, pw, ph).data;
        let min = Infinity,
          max = -Infinity,
          count = 0;
        for (let yy = 0; yy < ph; yy++)
          for (let xx = 0; xx < pw; xx++)
            if (isRed(d, (yy * pw + xx) * 4)) {
              count++;
              min = Math.min(min, xx);
              max = Math.max(max, xx);
            }
        return count ? { count, left: min / pw, right: (max + 1) / pw } : { count };
      },
      span = name => {
        const n = node(name);
        return redSpan(n.x, n.y, n.w, n.h);
      },
      narrow = node('narrow'),
      fuel = node('fuel'),
      btn = node('btn'),
      slots = node('slots'),
      strip = node('strip'),
      checker = node('checker'),
      region = node('region');
    return {
      fid06: {
        width: fuel.w,
        beyond: redSpan(narrow.x + narrow.w + 1, narrow.y, 40, narrow.h).count,
      },
      fid07: {
        middle: span('middle_label'),
        right: span('right_label'),
        omitted: span('omitted_label'),
        explicit: span('explicit_label'),
      },
      fid08: {
        button: pixel(btn.x + 10, btn.y + 10),
        slot0: pixel(slots.x + 10, slots.y + 11),
        slot8: pixel(slots.x + 8 * 20 + 10, slots.y + 11),
      },
      fid09: {
        stripFar: pixel(strip.x + 90, strip.y + 10.5),
        checker: pixel(checker.x + 2.5, checker.y + 0.5),
        regionSecond: pixel(region.x + 1.5, region.y + 2),
        regionRepeat: pixel(region.x + 2.5, region.y + 2),
      },
    };
  }, ui);
  await p.screenshot({ path: 'artifacts/render-fidelity-ui.png' });
  const near = (actual, expected) =>
    actual.slice(0, 3).every((value, i) => Math.abs(value - expected[i]) <= 3);
  const checks = [];
  const check = (id, label, ok, detail) => checks.push({ id, label, ok: !!ok, detail });
  const { fid06, fid07, fid08, fid09 } = result;
  check('FID-06', 'label default tem a largura do texto numa linha', fid06.width > 30, fid06.width);
  check('FID-06', 'texto que passa do pai aparece inteiro, sem recorte', fid06.beyond > 0, fid06.beyond);
  check('FID-07', 'anchor top_middle centraliza', fid07.middle.count && fid07.middle.left > 0.35 && fid07.middle.right < 0.65, fid07.middle);
  check('FID-07', 'anchor top_right alinha à direita', fid07.right.count && fid07.right.left > 0.8, fid07.right);
  check('FID-07', 'anchor omitido continua à esquerda', fid07.omitted.count && fid07.omitted.right < 0.2, fid07.omitted);
  check('FID-07', 'text_alignment explícito vence o anchor', fid07.explicit.count && fid07.explicit.right < 0.2, fid07.explicit);
  check('FID-08', 'botão sem estados não pinta retângulo verde', !near(fid08.button, [66, 92, 82]) && !near(fid08.button, [159, 188, 169]), fid08.button);
  check('FID-08', 'hotbar_slots_renderer pinta hotbar_0 e hotbar_8', near(fid08.slot0, [0, 200, 255]) && near(fid08.slot8, [160, 120, 255]), fid08);
  check('FID-09', 'tiled y estica a faixa na largura', near(fid09.stripFar, [0, 255, 0]), fid09.stripFar);
  check('FID-09', 'tiled_scale 2 dobra o período', near(fid09.checker, [0, 0, 0]), fid09.checker);
  check('FID-09', 'tiled com uv repete a região', near(fid09.regionSecond, [0, 255, 0]) && near(fid09.regionRepeat, [0, 0, 255]), fid09);
  for (const c of checks) console.log((c.ok ? 'ok   ' : 'FALHA') + ' ' + c.id + ' ' + c.label + (c.ok ? '' : ' ' + JSON.stringify(c.detail)));
  assert.deepEqual(
    checks.filter(c => !c.ok).map(c => c.id + ' ' + c.label),
    [],
  );
  console.log('PASS fidelidade do render por pixel (FID-06, FID-07, FID-08, FID-09); comportamento do jogo ainda a confirmar no Minecraft.');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
