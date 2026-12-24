// Mede o soltar de um arraste com o mouse real (BLD-14): tempo do pointerup até o segundo quadro,
// quadro mais longo depois de soltar e quanto do soltar foi layout. A tela é gerada aqui, com o
// tamanho das grandes da base (inventory_screen tem 841 controles), e todos os controles ficam
// escritos no próprio arquivo: soltar grava o offset direto, sem pergunta de cópia.
//
//   node artifacts/heavy-slot.mjs node scripts/benchmark-drag.mjs [--out=arquivo.json] [--rounds=5] [--profile]
//
// --profile grava o perfil de CPU do último soltar na maior tela e imprime as funções que mais
// custaram (tempo inclusivo). Para ler os nomes, faça o build sem minificar (vite build --minify false).
//
// Precisa do dist/ atualizado (pnpm build).
import { launchTestApp } from '../test/launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const option = (name, fallback) =>
  process.argv.find(arg => arg.startsWith('--' + name + '='))?.slice(name.length + 3) ?? fallback;
const rounds = Number(option('rounds', 5)),
  out = option('out', ''),
  profile = process.argv.includes('--profile');
function summarize(result) {
  const nodes = new Map(result.nodes.map(node => [node.id, node])),
    parent = new Map(),
    inclusive = new Map();
  for (const node of result.nodes) for (const child of node.children || []) parent.set(child, node.id);
  result.samples.forEach((id, i) => {
    const seen = new Set();
    for (let current = id; current !== undefined; current = parent.get(current)) {
      const frame = nodes.get(current).callFrame,
        name = (frame.functionName || '(anônima)') + (frame.lineNumber >= 0 ? ':' + (frame.lineNumber + 1) : '');
      if (seen.has(name) || /^\((idle|program|root)\)$/.test(name)) continue;
      seen.add(name);
      inclusive.set(name, (inclusive.get(name) || 0) + (result.timeDeltas[i] || 0));
    }
  });
  return [...inclusive]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([name, micro]) => Math.round(micro / 1000) + ' ms ' + name);
}

// Grade de painéis, cada um com moldura, título e células: perto de `total` controles, todos dentro
// da tela padrão de 480x270.
export function screen(total) {
  const columns = 9,
    cells = 8,
    perPanel = 3 + cells * 2,
    panels = Math.ceil(total / perPanel),
    controls = [];
  for (let i = 0; i < panels; i++) {
    const children = [
      { frame: { type: 'image', texture: 'textures/ui/white', size: ['100%', '100%'], alpha: 0.2 } },
      {
        title: {
          type: 'label',
          text: 'P' + i,
          offset: [2, 1],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
        },
      },
    ];
    for (let c = 0; c < cells; c++)
      children.push({
        ['cell_' + c]: {
          type: 'panel',
          size: [8, 8],
          offset: [2 + (c % 4) * 11, 14 + Math.floor(c / 4) * 11],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          controls: [
            { icon: { type: 'image', texture: 'textures/ui/white', size: ['100% - 2px', '100% - 2px'] } },
          ],
        },
      });
    controls.push({
      ['panel_' + i]: {
        type: 'panel',
        size: [48, 48],
        offset: [4 + (i % columns) * 52, 4 + Math.floor(i / columns) * 52],
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        controls: children,
      },
    });
  }
  return { namespace: 'arraste', main: { type: 'panel', size: ['100%', '100%'], controls } };
}

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-drag-benchmark-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } }),
  report = { at: new Date().toISOString(), rounds, drags: [] };
const median = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 90000 });
  await p.setViewportSize({ width: 1550, height: 980 });
  await app.show?.();
  if (app.app)
    await app.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.setBackgroundThrottling(false),
    );
  for (const total of [200, 400, 840]) {
    const text = JSON.stringify(screen(total), null, 2);
    await p.evaluate(text => window.studioTest.addDocument({ name: 'arraste.json', text }), text);
    await p.waitForFunction(() => window.studioTest.preparation.pending === 0, null, { timeout: 120000 });
    await p.locator('#visual').click();
    await p.waitForTimeout(500);
    const samples = [];
    for (let round = 0; round < rounds; round++) {
      // Um painel visível diferente a cada rodada, pego pelo canto da moldura.
      const target = await p.evaluate(round => {
        const t = window.studioTest,
          v = t.getPreview(),
          canvas = document.getElementById('canvas').getBoundingClientRect(),
          found = [];
        for (const n of t.getScene().items) {
          if (!/^panel_\d+$/.test(n.runtimeName)) continue;
          const q = v.coordinates().toClient({ x: n.x + n.w - 3, y: n.y + n.h - 3 });
          if (
            q.x < canvas.left + 4 ||
            q.y < canvas.top + 4 ||
            q.x > canvas.right - 30 ||
            q.y > canvas.bottom - 30
          )
            continue;
          found.push({ name: n.runtimeName, x: q.x, y: q.y });
        }
        return found[Math.floor(found.length / 2) + round] || found[round] || null;
      }, round);
      if (!target) throw Error('Nenhum painel visível na prévia');
      const before = await p.evaluate(() => window.studioTest.getDocument().text);
      await p.mouse.move(target.x, target.y);
      await p.mouse.down();
      for (let i = 1; i <= 20; i++) {
        await p.mouse.move(target.x + i, target.y + i * 0.5);
        await p.waitForTimeout(16);
      }
      await p.evaluate(() => {
        const t = window.studioTest,
          state = (window.__drop = { frames: [], misses: t.performanceStats.misses });
        addEventListener(
          'pointerup',
          () => {
            state.at = performance.now();
            let last = state.at;
            const frame = now => {
              state.frames.push(now - last);
              last = now;
              if (state.frames.length === 1) state.layoutMs = t.performanceStats.layoutMs;
              if (state.frames.length === 2) state.firstFrames = now - state.at;
              if (now - state.at < 1500) requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
          },
          { capture: true, once: true },
        );
      });
      const cdp =
        profile && total === 840 && round === rounds - 1 ? await p.context().newCDPSession(p) : null;
      if (cdp) {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
        await cdp.send('Profiler.start');
      }
      await p.mouse.up();
      if (cdp) {
        await p.waitForTimeout(1000);
        const raw = (await cdp.send('Profiler.stop')).profile;
        report.profile = summarize(raw);
        // O perfil inteiro abre no DevTools (aba Performance, Load profile) para ver quem chama quem.
        if (out) await fs.writeFile(out.replace(/\.json$/, '') + '.cpuprofile', JSON.stringify(raw));
        console.log(report.profile.join('\n'));
      }
      await p.waitForTimeout(1700);
      const dialog = await p.evaluate(
        () => document.querySelector('dialog[open]')?.getAttribute('aria-label') || '',
      );
      if (dialog) throw Error('Soltar abriu um diálogo: ' + dialog);
      const row = await p.evaluate(before => {
        const t = window.studioTest,
          state = window.__drop;
        return {
          dropToFrameMs: state.firstFrames === undefined ? null : Math.round(state.firstFrames),
          longestFrameMs: Math.round(Math.max(...state.frames)),
          layoutMs: Math.round(state.layoutMs || 0),
          layouts: t.performanceStats.misses - state.misses,
          changed: t.getDocument().text !== before,
        };
      }, before);
      samples.push({ ...row, target: target.name });
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(400);
    }
    const summary = {
      controls: await p.evaluate(() => window.studioTest.getScene().items.length),
      target: samples[0].target,
      dropToFrameMs: median(samples.map(s => s.dropToFrameMs)),
      longestFrameMs: median(samples.map(s => s.longestFrameMs)),
      layoutMs: median(samples.map(s => s.layoutMs)),
      changed: samples.every(s => s.changed),
      samples,
    };
    report.drags.push(summary);
    console.log(JSON.stringify({ ...summary, samples: undefined }));
  }
  if (out) await fs.writeFile(out, JSON.stringify(report, null, 1));
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
