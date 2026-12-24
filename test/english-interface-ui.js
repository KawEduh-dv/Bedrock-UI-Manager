import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

// Com o idioma em inglês, os rótulos principais (menus, Configurações e a Biblioteca) não ficam em
// português, e o documento declara lang="en" já ao abrir de novo.
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-english-interface-'));
// Texto que denuncia português: letras acentuadas do português ou palavras curtas muito comuns.
// O nome do idioma no seletor fica na própria língua, como em qualquer seletor de idioma.
const native = new Set(['Português (Brasil)']);
const portuguese = text =>
  !native.has(text) && (/[ãõçáéíóúâêôà]/i.test(text) || /\b(de|da|dos|das|para|com|não|uma|ao|em|ou)\b/.test(text));
const collect = (page, selector) =>
  page.evaluate(selector => {
    const out = new Set();
    for (const root of document.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent.trim();
        if (text && !node.parentElement.closest('code, pre, .monaco-editor, textarea, .reference-json')) out.add(text);
      }
      for (const element of root.querySelectorAll('[title], [aria-label]'))
        for (const name of ['title', 'aria-label']) if (element.getAttribute(name)) out.add(element.getAttribute(name));
    }
    return [...out];
  }, selector);
async function open(locale) {
  const app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  // A tradução de nós novos espera um quadro de animação, que a janela escondida não desenha.
  await app.app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.show();
    win.webContents.setBackgroundThrottling(false);
  });
  if (locale) await p.evaluate(locale => window.studioTest.settings.set('language', locale), locale);
  return { app, p };
}
let session = await open('en');
try {
  await session.p.waitForFunction(() => document.documentElement.lang === 'en');
} finally {
  await session.app.close();
}
// Reabre sem mexer no idioma: a preferência salva precisa valer desde o início.
session = await open();
const { app, p } = session;
try {
  const lang = await p.evaluate(() => document.documentElement.lang);
  await p.waitForTimeout(400);
  const leftovers = [];
  const check = (where, texts) => {
    for (const text of texts) if (portuguese(text)) leftovers.push(where + ': ' + text);
  };
  check('menus', await collect(p, 'header, .workspace-menu, [role=menubar], [role=menu]'));
  await p.evaluate(() => window.studioTest.settings.open());
  await p.waitForSelector('dialog.settings-dialog[open]');
  await p.waitForTimeout(300);
  check('configurações', await collect(p, 'dialog.settings-dialog'));
  await p.evaluate(() => document.querySelector('dialog.settings-dialog').close());
  await p.evaluate(() => window.studioTest.referenceBook.openEntry('recipe:button_fade_in'));
  await p.waitForSelector('#reference-book[open]');
  await p.waitForTimeout(400);
  check('biblioteca', await collect(p, '#reference-book .reference-detail'));
  console.log(JSON.stringify(leftovers, null, 1));
  assert.equal(lang, 'en');
  assert.deepEqual(leftovers, []);
  console.log('english interface: lang en ao abrir; menus, Configurações e receita da Biblioteca em inglês');
} finally {
  await app.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
