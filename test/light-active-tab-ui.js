// UX-34: no tema claro a faixa de abas tem o fundo do painel, e a aba ativa usava o mesmo fundo, porque
// 'body.light .tab.active' perdia para '.studio-workspace #tabs>.tab.active'. A aba ativa precisa de
// um fundo próprio no tema claro, e o tema escuro continua como estava.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-light-active-tab-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    for (const name of ['um.json', 'dois.json'])
      t.addDocument({ name, text: JSON.stringify({ namespace: name.slice(0, -5), main: { type: 'panel' } }) });
    t.render();
  });
  const colors = () =>
    p.evaluate(() => {
      const strip = document.getElementById('tabs'),
        activeTab = strip.querySelector('.tab.active'),
        other = strip.querySelector('.tab:not(.active)');
      return {
        strip: getComputedStyle(strip).backgroundColor,
        active: getComputedStyle(activeTab).backgroundColor,
        inactive: getComputedStyle(other).backgroundColor,
      };
    });
  // A janela de teste fica numa área de trabalho escondida, onde a transição de cor não avança:
  // sem transição, a cor medida é a final.
  await p.addStyleTag({ content: '*{transition:none!important}' });
  const dark = await colors();
  assert.notEqual(dark.active, dark.strip, 'tema escuro: aba ativa com o fundo da faixa ' + JSON.stringify(dark));
  await p.evaluate(() => window.studioTest.settings.set('theme', 'light'));
  await p.waitForFunction(() => document.body.classList.contains('light'));
  const light = await colors();
  assert.notEqual(light.active, light.strip, 'tema claro: aba ativa com o fundo da faixa ' + JSON.stringify(light));
  assert.equal(light.active, 'rgb(212, 227, 202)', 'tema claro: aba ativa usa --menu-hover ' + JSON.stringify(light));
  console.log('light-active-tab-ui ok', JSON.stringify({ dark, light }));
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
