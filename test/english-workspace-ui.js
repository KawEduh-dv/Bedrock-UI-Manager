// UX-26: no modo English, parte da tela principal seguia em português ('Ready · arquivos locais',
// 'Depurar interações', 'Abrir documentação de color'). A varredura abre um arquivo, seleciona um
// label e lê todo texto, title e aria-label da tela principal (menus, abas, Hierarquia, prévia,
// Inspector e rodapé). Nomes do formato (label, size, anchor_from) e o conteúdo do usuário ficam
// em inglês ou fora da conta.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-english-workspace-'));
// Mesmo critério de english-interface-ui.js: acento do português ou palavra curta muito comum.
const native = new Set(['Português (Brasil)']);
const portuguese = text =>
  !native.has(text) && (/[ãõçáéíóúâêôà]/i.test(text) || /\b(de|da|dos|das|para|com|não|uma|ao|em|ou|arquivos?|prévia)\b/i.test(text));
const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
try {
  const p = await app.firstWindow();
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1550, 980);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
  await p.waitForFunction(() => document.documentElement.lang === 'en');
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'sample.json',
      text: JSON.stringify({
        namespace: 'sample',
        main: { type: 'panel', size: [200, 100], controls: [{ title: { type: 'label', text: 'Hello', size: [80, 10] } }] },
      }),
    });
    t.render();
  });
  await p.waitForFunction(() => window.studioTest.getScene()?.items.some(n => n.runtimeName === 'title'));
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'title'));
  });
  await p.waitForTimeout(800);
  const texts = await p.evaluate(() => {
    const out = new Set(),
      skip = 'code, pre, .monaco-editor, textarea, .reference-json, #tabs .tab, .tree-name, [data-user-content]';
    for (const root of document.querySelectorAll('header, #tabs, .left, .right, .viewbar, .toolbar, footer')) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent.trim(),
          element = node.parentElement;
        if (!text || element.closest(skip) || !element.getClientRects().length) continue;
        if (element.closest('[hidden]')) continue;
        out.add(text);
      }
      for (const element of root.querySelectorAll('[title], [aria-label]')) {
        if (element.closest(skip) || !element.getClientRects().length) continue;
        for (const name of ['title', 'aria-label']) if (element.getAttribute(name)) out.add(element.getAttribute(name));
      }
    }
    return [...out];
  });
  const leftovers = texts.filter(portuguese);
  console.log('textos lidos', texts.length, 'em português', leftovers.length);
  assert.deepEqual(leftovers, []);
  console.log('english-workspace-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
