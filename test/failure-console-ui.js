// UX-13: uma falha tratada (abrir um arquivo que não existe mais) aparece em linguagem simples e
// fica registrada no Console de Problemas e Diagnósticos, que antes dizia "Nenhum erro capturado"
// logo depois de um erro real. Nem o aviso nem o registro mostram código do sistema.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-failure-console-'))),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const raw = /E[A-Z]{3,}:|no such file|Cannot read|realpath|\.tmp\b/;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env, timeout: 120000 }),
  errors = [];
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const missing = path.join(temp, 'sumiu.json');
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, missing);
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('Control+o');
  await p.waitForFunction(() => document.getElementById('toast').classList.contains('visible'), null, {
    timeout: 20000,
  });
  const shown = await p.evaluate(() => document.getElementById('toast').firstChild?.textContent || '');
  assert.ok(shown.trim(), 'a falha não apareceu');
  assert.doesNotMatch(shown, raw);
  await p.evaluate(() => window.studioTest.problems.open());
  const log = await p.evaluate(() => {
    const block = [...document.querySelectorAll('.problems-panel details')].find(d =>
      d.querySelector('summary')?.textContent.includes('Console'),
    );
    return block?.textContent || '';
  });
  assert.doesNotMatch(log, /Nenhum erro capturado/, 'o Console não registrou a falha mostrada');
  assert.ok(log.includes(shown.trim()), "o Console não traz a frase mostrada: " + log.slice(0, 300));
  assert.doesNotMatch(log, raw);
  assert.deepEqual(errors, []);
  console.log('failure-console-ui ok');
} finally {
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
