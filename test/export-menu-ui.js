// UX-22: o ZIP/MCPACK só existia dentro de Recursos > Recursos, misturado com pastas e imagens, e o
// resumo de compatibilidade de uma cópia sem nenhum problema falava de avisos que não existiam.
// Arquivo traz o ZIP/MCPACK junto das outras exportações, e o resumo vazio diz que não há problema.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { launchTestApp } from './launch-test-app.js';
import { runCommand } from './ui-commands.js';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-export-menu-')),
  app = await launchTestApp({ temp, env: { ...process.env, STUDIO_TEST: '1' } }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await app.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.show();
    w.webContents.setBackgroundThrottling(false);
  });
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  // Arquivo > Exportar pack como ZIP / MCPACK faz o mesmo que o botão de Recursos.
  const item = p.locator('#studio-menu-file [role=menu] [role=menuitem]', { hasText: 'Exportar pack como ZIP / MCPACK' });
  assert.equal(await item.count(), 1, 'Arquivo não tem Exportar pack como ZIP / MCPACK');
  await p.evaluate(() => {
    window.zipClicks = 0;
    document.getElementById('export-zip').addEventListener('click', e => {
      window.zipClicks++;
      e.stopImmediatePropagation();
    }, true);
  });
  await runCommand(p, (await item.getAttribute('data-command-for')) || 'export-zip');
  assert.equal(await p.evaluate(() => window.zipClicks), 1, 'o item do menu não aciona a exportação do ZIP');
  // Cópia de um arquivo sem nenhum problema: o resumo não fala de avisos inexistentes.
  const file = path.join(temp, 'limpo.json');
  await app.app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, file);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.addDocument({ name: 'limpo.json', text: JSON.stringify({ namespace: 'limpo', main: { type: 'panel', size: [10, 10] } }) });
    t.render();
  });
  const saving = p.evaluate(() => window.studioTest.save(true));
  const summary = p.getByRole('dialog', { name: 'Compatibilidade da exportação', exact: true });
  await summary.waitFor({ state: 'visible' });
  const text = await summary.innerText();
  assert.match(text, /0 erros confirmados · 0 avisos · 0 informações de contexto/);
  assert.doesNotMatch(text, /avisos e dados de runtime foram preservados/, 'resumo vazio fala de avisos: ' + text);
  assert.match(text, /Nenhum problema encontrado/, 'resumo vazio não diz que não há problema: ' + text);
  await summary.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await saving;
  assert.ok((await fs.stat(file)).size > 0, 'a cópia não foi gravada');
  assert.deepEqual(errors, []);
  console.log('export-menu-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
