// Mede uma sessão inteira do app (etapa DESEMPENHO da revisão): tempo de abertura, memória e CPU
// por processo, CPU parado, quadros pedidos sem ninguém mexer, e o que sobra depois de abrir e
// fechar a mesma tela várias vezes (memória JS depois de coleta, nós do DOM, listeners, handles de
// watcher no processo principal, texturas decodificadas). Só lê os arquivos da base vanilla.
//
//   node artifacts/heavy-slot.mjs node scripts/benchmark-session.mjs [--out=arquivo.json] [--cycles=8]
//
// Precisa do dist/ atualizado (pnpm build) e da base vanilla (STUDIO_SAMPLES ou a pasta padrão).
// Os números de CPU vêm de app.getAppMetrics(): porcentagem de um núcleo desde a leitura anterior.
import { launchTestApp } from '../test/launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const option = (name, fallback) =>
  process.argv.find(arg => arg.startsWith('--' + name + '='))?.slice(name.length + 3) ?? fallback;
const cycles = Number(option('cycles', 8)),
  out = option('out', ''),
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  MB = bytes => Math.round((bytes / 1048576) * 10) / 10,
  profiling = process.argv.includes('--profile');

// Tempo próprio e inclusivo por função num perfil de CPU do renderer.
function summarize(result) {
  const nodes = new Map(result.nodes.map(node => [node.id, node])),
    parent = new Map(),
    inclusive = new Map(),
    self = new Map();
  for (const node of result.nodes) for (const child of node.children || []) parent.set(child, node.id);
  const label = node => (node.callFrame.functionName || '(anônima)') + ':' + (node.callFrame.lineNumber + 1);
  result.samples.forEach((id, i) => {
    const delta = result.timeDeltas[i] || 0,
      seen = new Set();
    self.set(label(nodes.get(id)), (self.get(label(nodes.get(id))) || 0) + delta);
    for (let current = id; current !== undefined; current = parent.get(current)) {
      const name = label(nodes.get(current));
      if (seen.has(name) || /^\((idle|program|root)\)/.test(name)) continue;
      seen.add(name);
      inclusive.set(name, (inclusive.get(name) || 0) + delta);
    }
  });
  const top = map =>
    [...map]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([name, micro]) => Math.round(micro / 1000) + ' ms ' + name);
  return { inclusive: top(inclusive), self: top(self) };
}

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-session-benchmark-')),
  report = { at: new Date().toISOString(), cycles };
const launchStart = performance.now();
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const page = await app.firstWindow();
  report.firstWindowMs = Math.round(performance.now() - launchStart);
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  report.readyMs = Math.round(performance.now() - launchStart);
  if (app.app)
    await app.app.evaluate(({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0];
      window.webContents.setBackgroundThrottling(false);
      // Janela de teste nasce escondida, e o Chromium só dá 1 quadro por segundo a ela: cada espera de
      // pintura (paintOpportunity) leva 2 s e a abertura parece 2 s mais lenta. showInactive mostra sem
      // roubar o foco (a fila heavy-slot ainda põe tudo numa área de trabalho escondida).
      window.showInactive();
    });
  const cdp = await page.context().newCDPSession(page);
  // A primeira abertura acontece com a janela ainda escondida. Recarregar com a janela visível dá o
  // tempo de inicialização do renderer como a pessoa vê (com o cache de disco já quente).
  if (profiling) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
  }
  const reloadStart = performance.now();
  await page.reload();
  await page.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  report.reloadReadyMs = Math.round(performance.now() - reloadStart);
  console.log('recarregar até pronto ' + report.reloadReadyMs + ' ms');
  if (profiling) {
    report.startupProfile = summarize((await cdp.send('Profiler.stop')).profile);
    console.log(['perfil inicialização', '  inclusivo:', ...report.startupProfile.inclusive.map(row => '   ' + row), '  próprio:', ...report.startupProfile.self.map(row => '   ' + row)].join('\n'));
  }

  // Memória e CPU por processo, mais os handles abertos do processo principal (FSEventWrap é um
  // fs.watch vivo).
  const processes = async () =>
    app.app
      ? app.app.evaluate(({ app }) => {
          const kinds = {};
          for (const kind of process.getActiveResourcesInfo()) kinds[kind] = (kinds[kind] || 0) + 1;
          return {
            metrics: app.getAppMetrics().map(row => ({
              type: row.type,
              workingSetKB: row.memory.workingSetSize,
              privateKB: row.memory.privateBytes,
              cpu: Math.round(row.cpu.percentCPUUsage * 10) / 10,
            })),
            mainHeapMB: Math.round((process.memoryUsage().heapUsed / 1048576) * 10) / 10,
            resources: kinds,
          };
        })
      : null;
  const renderer = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage'),
      dom = await cdp.send('Memory.getDOMCounters');
    const page_ = await page.evaluate(() => {
      const t = window.studioTest;
      return {
        tabs: document.querySelectorAll('#tabs .tab-close').length,
        textures: t.assets.images.size,
        decodedMB: Math.round(((t.assets.decodedBytes || 0) / 1048576) * 10) / 10,
        imageListeners: t.assets.imageListeners?.size ?? null,
        fileListeners: t.assets.fileListeners?.size ?? null,
        workers: window.__benchWorkers ?? null,
      };
    });
    return { heapMB: MB(heap.usedSize), nodes: dom.nodes, jsEventListeners: dom.jsEventListeners, ...page_ };
  };
  // Conta Workers criados e quadros pedidos a partir daqui (o que já existia antes não entra).
  await page.evaluate(() => {
    const NativeWorker = window.Worker;
    window.__benchWorkers = { created: 0, terminated: 0 };
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args);
        window.__benchWorkers.created++;
      }
      terminate() {
        window.__benchWorkers.terminated++;
        return super.terminate();
      }
    };
    const native = window.requestAnimationFrame.bind(window);
    window.__benchFrames = 0;
    window.requestAnimationFrame = callback => {
      window.__benchFrames++;
      return native(callback);
    };
  });
  const idle = async label => {
    await wait(1500);
    await processes();
    const frames = await page.evaluate(() => window.__benchFrames);
    await wait(5000);
    const sample = await processes(),
      after = await page.evaluate(() => window.__benchFrames);
    return { label, framesIn5s: after - frames, cpu: sample.metrics.map(row => row.type + ' ' + row.cpu + '%') };
  };

  report.afterReady = { processes: await processes(), renderer: await renderer() };
  report.idleEmpty = await idle('sem arquivo aberto');

  const open = name =>
    page.evaluate(async name => {
      const t = window.studioTest,
        file = t.assets.files.find(row => row.relative === 'ui/' + name);
      if (!file) throw Error('Arquivo da base ausente: ' + name);
      const start = performance.now();
      await t.prepareOpen(async () => t.addDocument(await window.studio.read(file.path)));
      await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - start);
    }, name);
  // Com --profile, grava o perfil de CPU do renderer durante a abertura (nomes legíveis só com build
  // sem minificar: vite build --minify false --base=./).
  report.profiles = {};
  const profiled = async (label, run) => {
    if (!profiling) return run();
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    await cdp.send('Profiler.start');
    try {
      return await run();
    } finally {
      report.profiles[label] = summarize((await cdp.send('Profiler.stop')).profile);
      const { inclusive, self } = report.profiles[label];
      console.log(['perfil ' + label, '  inclusivo:', ...inclusive.map(row => '   ' + row), '  próprio:', ...self.map(row => '   ' + row)].join('\n'));
    }
  };
  const settle = () => page.waitForFunction(() => window.studioTest.preparation.pending === 0, null, { timeout: 120000 });

  report.opens = [];
  for (const name of ['anvil_screen.json', 'inventory_screen.json', 'hud_screen.json', 'start_screen.json']) {
    const ms = await profiled(name, async () => {
      const ms = await open(name);
      await settle();
      return ms;
    });
    report.opens.push({ name, ms });
    console.log('abrir ' + name + ' ' + ms + ' ms');
  }
  report.afterOpen = { processes: await processes(), renderer: await renderer() };
  report.idleOpen = await idle('4 arquivos abertos');

  // Abre e fecha a mesma tela. Se algo acumula, cresce a cada volta.
  report.loop = [];
  for (let cycle = 1; cycle <= cycles; cycle++) {
    const ms = await (cycle === 2 ? profiled : (label, run) => run())('chest_screen.json reaberto', async () => {
      const ms = await open('chest_screen.json');
      await settle();
      return ms;
    });
    await page.evaluate(() => document.getElementById('close-tab').click());
    await wait(300);
    const row = { cycle, openMs: ms, ...(await renderer()), mainResources: (await processes()).resources };
    report.loop.push(row);
    console.log(
      'volta ' + cycle + ': ' + ms + ' ms, heap ' + row.heapMB + ' MB, nós ' + row.nodes + ', listeners ' + row.jsEventListeners,
    );
  }
  const first = report.loop[1] || report.loop[0],
    last = report.loop.at(-1);
  report.loopGrowth = {
    fromCycle: first.cycle,
    toCycle: last.cycle,
    heapMB: Math.round((last.heapMB - first.heapMB) * 10) / 10,
    nodes: last.nodes - first.nodes,
    jsEventListeners: last.jsEventListeners - first.jsEventListeners,
    textures: last.textures - first.textures,
  };
  // Abre e fecha telas diferentes. Cache preso ao documento fechado cresce aqui a cada tela nova,
  // mesmo que a volta com a mesma tela fique parada.
  report.distinct = [];
  for (const name of ['furnace_screen.json', 'beacon_screen.json', 'enchanting_screen.json', 'brewing_stand_screen.json', 'loom_screen.json', 'smithing_table_screen.json']) {
    const ms = await open(name);
    await settle();
    await page.evaluate(() => document.getElementById('close-tab').click());
    await wait(300);
    const row = { name, openMs: ms, ...(await renderer()) };
    report.distinct.push(row);
    console.log('outra tela ' + name + ': ' + ms + ' ms, heap ' + row.heapMB + ' MB, nós ' + row.nodes + ', abas ' + row.tabs);
  }
  report.distinctGrowthMB = Math.round((report.distinct.at(-1).heapMB - report.distinct[0].heapMB) * 10) / 10;
  report.final = { processes: await processes(), longTasks: await page.evaluate(() => window.studioTest.performanceStats.longTasks || []) };
  console.log(JSON.stringify({ readyMs: report.readyMs, idleEmpty: report.idleEmpty, idleOpen: report.idleOpen, loopGrowth: report.loopGrowth }, null, 1));
  if (out) {
    await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
    await fs.writeFile(out, JSON.stringify(report, null, 2));
    console.log('Gravado em ' + out);
  }
} finally {
  await app.close().catch(() => {});
  if (temp.startsWith(path.join(os.tmpdir(), 'studio-session-benchmark-')))
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
