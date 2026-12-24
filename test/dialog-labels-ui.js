// UX-30: diálogos com campo sem rótulo e ação principal só com ícone (Dados externos, Cenários,
// Localização, Biblioteca Vanilla, Exportar render, Action Form). A varredura abre cada diálogo pelo
// menu, como a pessoa faz, e confere: todo campo visível tem nome (label, aria-label,
// aria-labelledby ou title), todo botão visível tem nome com mais de um caractere, e o botão
// principal mostra texto, não só um ícone.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';
import { runCommand } from './ui-commands.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-dialog-labels-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } });
const commands = [
  'external-data',
  'addon-scenarios',
  'localization',
  'settings',
  'export-render',
  'new-action-form',
  'texture-library',
  'inventory-test',
  'reference-learning',
  'text:Verificar fidelidade do documento',
  'activity:extensions',
];
try {
  const p = await app.firstWindow();
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSize(1280, 720);
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({
      name: 'rotulos.json',
      text: JSON.stringify({ namespace: 'rotulos', main: { type: 'panel', controls: [{ titulo: { type: 'label', text: 'Oi' } }] } }),
    });
    t.render();
  });
  const failures = [],
    opened = [];
  for (const id of commands) {
    const before = await p.evaluate(() => document.querySelectorAll('dialog[open]').length);
    // Pelo menu quando o comando está num menu; senão pelo próprio botão (Configurações fica na barra lateral).
    if (id.startsWith('text:'))
      await p.evaluate(text => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === text).click(), id.slice(5));
    else if (id.startsWith('activity:')) await p.locator(`[data-activity="${id.slice(9)}"]`).click();
    else if (await p.locator(`[data-command-for="${id}"]`).count()) await runCommand(p, id);
    else await p.evaluate(id => document.getElementById(id).click(), id);
    const appeared = await p
      .waitForFunction(count => document.querySelectorAll('dialog[open]').length > count, before, { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    if (!appeared) {
      failures.push(id + ': o diálogo não abriu');
      continue;
    }
    await p.waitForTimeout(500);
    const report = await p.evaluate(() => {
      const dialogs = [...document.querySelectorAll('dialog[open]')],
        dialog = dialogs[dialogs.length - 1],
        visible = e => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'),
        named = e =>
          (e.labels && [...e.labels].some(l => l.textContent.trim())) ||
          e.getAttribute('aria-label')?.trim() ||
          (e.getAttribute('aria-labelledby') || '')
            .split(/\s+/)
            .some(id => document.getElementById(id)?.textContent.trim()) ||
          e.getAttribute('title')?.trim(),
        describe = e => e.outerHTML.slice(0, 140),
        out = { title: dialog.getAttribute('aria-label') || dialog.querySelector('h1,h2,h3')?.textContent.trim(), problems: [] };
      for (const field of dialog.querySelectorAll('input:not([type=hidden]), select, textarea'))
        if (visible(field) && !named(field)) out.problems.push('campo sem rótulo: ' + describe(field));
      for (const button of dialog.querySelectorAll('button')) {
        if (!visible(button)) continue;
        const name = (button.getAttribute('aria-label') || button.textContent || button.title || '').trim();
        if (name.length < 2) out.problems.push('botão sem nome: ' + describe(button));
        if (button.matches('.primary') && button.innerText.trim().length < 2)
          out.problems.push('ação principal só com ícone: ' + describe(button));
      }
      // Em 1280x720 o diálogo cabe na janela.
      const box = dialog.getBoundingClientRect();
      if (box.bottom > innerHeight + 1 || box.right > innerWidth + 1) out.problems.push('diálogo maior que a janela: ' + JSON.stringify(box));
      return out;
    });
    opened.push(id + ' · ' + report.title);
    for (const problem of report.problems) failures.push(id + ': ' + problem);
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    });
  }
  console.log('diálogos abertos', JSON.stringify(opened));
  assert.deepEqual(failures, []);
  console.log('dialog-labels-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
