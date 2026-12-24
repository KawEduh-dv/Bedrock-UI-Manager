// JSON muito profundo: o aviso Preparando não pode ficar preso, e o aplicativo continua usável.
//
// Acima de 256 níveis o arquivo abre só no código, com a explicação, e nada chega ao preparo em segundo plano.
// Por isso a mensagem que não atravessa até o worker não acontece mais por aqui: o que o preparo faz quando a
// troca falha está em test/preparation-client.test.js. Cada caso roda no seu processo, porque um documento fundo
// aberto antes muda o limite da pilha do seguinte.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-profundo-ui-')));
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;

async function openDeep(name, depth, check) {
  const file = path.join(temp, name);
  await fs.writeFile(
    file,
    '{"namespace":"d","main":{"type":"panel","x":' + '['.repeat(depth) + ']'.repeat(depth) + '}}',
  );
  const app = await _electron.launch({
    args: ['.', '--user-data-dir=' + path.join(temp, 'perfil-' + depth)],
    env,
  });
  const p = await app.firstWindow();
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  try {
    await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
    await p.evaluate(() => window.studioTest.settings.set('preload', false));
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, file);
    await p.locator('#open').click();
    await p.waitForFunction(
      name =>
        window.studioTest.getDocument()?.name === name &&
        !document.querySelector('dialog.operation-preview[open]'),
      name,
      { timeout: 30000 },
    );
    await check(p);
    assert.deepEqual(errors, []);
    await p.locator('#tabs button', { hasText: 'bem_vindo.json' }).click();
    await p.waitForFunction(() => window.studioTest.getDocument().name === 'bem_vindo.json');
    await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
  } finally {
    await app
      .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
      .catch(() => {});
    await app.close().catch(() => {});
  }
}
const openedState = p =>
  p.evaluate(() => {
    const { preparation, getDocument } = window.studioTest,
      toast = document.getElementById('toast');
    return {
      valid: getDocument().valid,
      views: document.getElementById('views').className,
      worker: preparation.worker,
      error: preparation.error,
      notice: toast.classList.contains('visible') ? toast.textContent : '',
    };
  });
const opensInCodeOnly = async p => {
  const { valid, views, worker, error, notice } = await openedState(p);
  assert.equal(valid, false);
  assert.match(views, /\bcode\b/);
  assert.match(notice, /mais de 256 níveis/);
  assert.equal(worker, undefined, 'o documento chegou ao preparo em segundo plano');
  assert.equal(error, undefined);
};

try {
  await openDeep('profundo.json', 3000, opensInCodeOnly);
  console.log('PASS JSON muito profundo avisa e não prende o aplicativo em Preparando');

  // Com 2000 níveis a cena não atravessava até o worker, e era isso que prendia o aviso Preparando para sempre.
  await openDeep('quase.json', 2000, opensInCodeOnly);
  console.log('PASS JSON que não atravessaria até o worker abre sem chegar a ele');

  // Dentro do limite a cena atravessa inteira, e o preparo em segundo plano responde.
  await openDeep('no_limite.json', 250, async p => {
    const { valid, worker, error } = await openedState(p);
    assert.equal(valid, true);
    assert.equal(worker, true);
    assert.equal(error, undefined);
  });
  console.log('PASS JSON fundo dentro do limite abre com a prévia e passa pelo worker');
} finally {
  await fs.rm(temp, { recursive: true, force: true }).catch(() => {});
}
