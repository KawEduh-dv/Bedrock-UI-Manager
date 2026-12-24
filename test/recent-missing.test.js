// DADOS-22: recente que sumiu do disco explica o que houve e pode sair da lista.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { RecentFiles } = createRequire(import.meta.url)('../recent-files.cjs');
const withHistory = async run => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-recente-')));
  try {
    const store = path.join(temp, 'recent.json'),
      a = path.join(temp, 'a.json'),
      b = path.join(temp, 'b.json');
    await fs.writeFile(a, '{}');
    await fs.writeFile(b, '{}');
    const history = await new RecentFiles(store).load();
    await history.record(a);
    await history.record(b);
    await run({ history, store, a, b });
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
};

test('recente apagado explica o que houve, sem o texto do sistema', () =>
  withHistory(async ({ history, a }) => {
    await fs.rm(a);
    await assert.rejects(
      history.resolve(a),
      error =>
        /^Não foi possível abrir: este arquivo não está mais neste caminho/.test(error.message) &&
        / · a\.json$/.test(error.message) &&
        !/ENOENT|realpath/.test(error.message),
    );
    assert.equal(history.list().length, 2, 'abrir sem sucesso não pode tirar a entrada sozinho');
  }));

test('remover tira a entrada, grava e a próxima abertura do aplicativo não a traz de volta', () =>
  withHistory(async ({ history, store, a, b }) => {
    const rows = await history.remove(a);
    assert.deepEqual(
      rows.map(row => row.path),
      [b],
    );
    const again = await new RecentFiles(store).load();
    assert.deepEqual(
      again.list().map(row => row.path),
      [b],
    );
    await assert.rejects(history.resolve(a), /Escolha um arquivo da lista de recentes/);
  }));

test('remover o que não está na lista não grava nada', () =>
  withHistory(async ({ history, store, b }) => {
    const before = (await fs.stat(store)).mtimeMs;
    const rows = await history.remove(path.join(path.dirname(b), 'outro.json'));
    assert.equal(rows.length, 2);
    assert.equal((await fs.stat(store)).mtimeMs, before);
  }));

test('só arquivo que sumiu vira a mensagem de arquivo ausente', () =>
  withHistory(async ({ history }) => {
    const invalid = 'a\0b.json';
    history.rows.unshift({ path: invalid });
    await assert.rejects(history.resolve(invalid), error => {
      assert.doesNotMatch(error.message, /não está mais neste caminho/);
      return true;
    });
  }));
