// UX-24: no tema claro, o status (3,67:1), o nome UI MANAGER e o rótulo da prévia (3,78:1) ficavam
// abaixo de 4,5:1, e a tela principal tinha textos de 9 e 10 px. A varredura mede o contraste de todo
// texto visível da tela principal contra o primeiro fundo opaco atrás dele, nos dois temas, e o
// tamanho mínimo de 11 px.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-light-contrast-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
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
      name: 'contraste.json',
      text: JSON.stringify({ namespace: 'contraste', main: { type: 'panel', controls: [{ titulo: { type: 'label', text: 'Oi' } }] } }),
    });
    t.render();
  });
  const sweep = () =>
    p.evaluate(() => {
      const rgb = value => (value.match(/[\d.]+/g) || []).map(Number);
      const luminance = ([r, g, b]) => {
        const c = [r, g, b].map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const background = element => {
        for (let e = element; e; e = e.parentElement) {
          const c = rgb(getComputedStyle(e).backgroundColor);
          if (c.length === 3 || (c.length === 4 && c[3] === 1)) return c.slice(0, 3);
        }
        return rgb(getComputedStyle(document.body).backgroundColor).slice(0, 3);
      };
      const out = [];
      const roots = document.querySelectorAll('header, footer, .studio-menubar, #tabs, .viewbar, .canvas-label, .workspace-edge, #tree');
      for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = node.textContent.trim(),
            element = node.parentElement;
          if (!text || !element.getClientRects().length) continue;
          const style = getComputedStyle(element);
          if (style.visibility === 'hidden' || Number(style.opacity) === 0 || element.closest('[hidden],[aria-hidden=true],button:disabled'))
            continue;
          // O conteúdo de um details fechado não aparece, mas ainda devolve retângulos.
          let closed = false;
          for (let d = element.closest('details'); d && !closed; d = d.parentElement?.closest('details'))
            closed = !d.open && !element.closest('summary')?.parentElement?.isSameNode(d);
          if (closed) continue;
          const color = rgb(style.color);
          if (color.length === 4 && color[3] < 1) continue;
          const a = luminance(color.slice(0, 3)),
            b = luminance(background(element)),
            ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          out.push({ text: text.slice(0, 40), ratio: Math.round(ratio * 100) / 100, size: parseFloat(style.fontSize), where: element.id || element.className || element.tagName });
        }
      }
      return out;
    });
  // Na área de trabalho escondida a transição de cor não avança: sem ela, a cor medida é a final.
  await p.addStyleTag({ content: '*{transition:none!important}' });
  const failures = [];
  for (const theme of ['dark', 'light']) {
    await p.evaluate(theme => window.studioTest.settings.set('theme', theme), theme);
    await p.waitForFunction(theme => document.body.classList.contains('light') === (theme === 'light'), theme);
    await p.waitForTimeout(200);
    const rows = await sweep();
    assert.ok(rows.some(r => /status/.test(r.where)), theme + ': a varredura não achou o status');
    for (const row of rows) {
      if (row.ratio < 4.5) failures.push(theme + ' contraste ' + row.ratio + ': ' + JSON.stringify(row));
      if (row.size < 11) failures.push(theme + ' letra de ' + row.size + ' px: ' + JSON.stringify(row));
    }
  }
  assert.deepEqual(failures, []);
  console.log('light-contrast-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
