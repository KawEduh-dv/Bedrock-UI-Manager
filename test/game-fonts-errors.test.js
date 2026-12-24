// BLD-20: adicionar fontes relata cada arquivo recusado numa frase simples, sem o texto cru do
// sistema (ENOENT, EACCES, caminho completo), como as demais falhas de error-text.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { gameFontsHandler } = require('../game-fonts.cjs');
const raw = /E[A-Z]{3,}|no such file|operation not permitted|stat '|open '/;

test('fonte que sumiu antes de ser adicionada vira frase simples, e o detalhe vai para o registro', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-fontes-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  const logged = [];
  const handler = gameFontsHandler({
    dialog: {
      showOpenDialog: async () => ({ canceled: false, filePaths: [path.join(folder, 'sumiu.ttf')] }),
    },
    shell: {},
    parent: () => null,
    folder: path.join(folder, 'instaladas'),
    log: error => logged.push(error.code),
  });
  const result = await handler({ action: 'add' });
  assert.equal(result.rejected.length, 1);
  assert.doesNotMatch(result.rejected[0], raw);
  assert.match(result.rejected[0], /sumiu\.ttf/);
  assert.match(result.rejected[0], /não está mais no lugar/);
  assert.deepEqual(logged, ['ENOENT']);
});

test('recusa escrita pelo próprio aplicativo continua com a frase dele', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-fontes-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  await fs.writeFile(path.join(folder, 'quebrada.ttf'), 'isto não é fonte');
  const handler = gameFontsHandler({
    dialog: {
      showOpenDialog: async () => ({ canceled: false, filePaths: [path.join(folder, 'quebrada.ttf')] }),
    },
    shell: {},
    parent: () => null,
    folder: path.join(folder, 'instaladas'),
  });
  const result = await handler({ action: 'add' });
  assert.deepEqual(result.rejected, ['quebrada.ttf está danificado ou não é uma fonte. Escolha outro arquivo.']);
});
