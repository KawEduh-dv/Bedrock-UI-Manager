import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { holdFile } from './hold-file.js';
import { SaveGuard } from '../src/save-guard.js';

const { atomicSave, inFileLine } = createRequire(import.meta.url)('../io.cjs');
const windows = { skip: process.platform !== 'win32' };
const realRename = fs.rename;
const folder = async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-sequencia-ação-日本語-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
};
// The same path a document takes: what the disk should hold is read when its turn comes,
// and updated in that same turn.
const guard = new SaveGuard();
const tracked = (baseline, file, text) =>
  guard.run(baseline, { text }, async () => {
    const outcome = await atomicSave(file, text, baseline.get(file));
    baseline.set(file, text);
    return outcome;
  });
const start = async (t, text = 'base') => {
  const dir = await folder(t),
    file = path.join(dir, 'ação.json');
  await fs.writeFile(file, text);
  return { dir, file, baseline: new Map([[file, text]]) };
};
const leftovers = async dir => (await fs.readdir(dir)).filter(name => name.endsWith('.tmp'));
const failRename = (t, file, codes) => {
  const calls = [];
  t.mock.method(fs, 'rename', async (from, to) => {
    if (to !== file) return realRename(from, to);
    calls.push(Date.now());
    const code = codes.length > 1 ? codes.shift() : codes[0];
    if (code) throw Object.assign(Error(code + ": operation not permitted, rename '" + from + "'"), { code });
    return realRename(from, to);
  });
  return calls;
};

test('dois salvamentos simultâneos não acusam conflito falso e o disco fica com o último', async t => {
  const { dir, file, baseline } = await start(t);
  let text = 'base';
  for (let round = 0; round < 25; round++) {
    const first = text + ' a',
      second = text + ' b',
      results = await Promise.allSettled([tracked(baseline, file, first), tracked(baseline, file, second)]);
    assert.deepEqual(
      results.map(row => row.status + (row.reason ? ': ' + row.reason.message : '')),
      ['fulfilled', 'fulfilled'],
    );
    assert.equal(await fs.readFile(file, 'utf8'), second);
    assert.equal(await fs.readFile(file + '.bak', 'utf8'), first);
    assert.equal(baseline.get(file), second);
    text = second;
  }
  assert.deepEqual(await leftovers(dir), []);
});

test('alteração real fora do editor continua sendo conflito', async t => {
  const { file, baseline } = await start(t);
  await tracked(baseline, file, 'meu');
  await fs.writeFile(file, 'de fora');
  await assert.rejects(tracked(baseline, file, 'meu 2'), /alterado fora do editor/);
  assert.equal(await fs.readFile(file, 'utf8'), 'de fora');
  assert.equal(baseline.get(file), 'meu');
});

test('salvamento recusado não troca a base do seguinte na fila', async t => {
  const { file, baseline } = await start(t);
  await fs.writeFile(file, 'de fora');
  const results = await Promise.allSettled([
    tracked(baseline, file, 'primeiro'),
    tracked(baseline, file, 'segundo'),
  ]);
  assert.deepEqual(
    results.map(row => row.status),
    ['rejected', 'rejected'],
  );
  assert.equal(baseline.get(file), 'base');
  assert.equal(await fs.readFile(file, 'utf8'), 'de fora');
});

test('rename repete em EPERM e EBUSY, com espera crescente, e grava', async t => {
  const { dir, file, baseline } = await start(t),
    calls = failRename(t, file, ['EPERM', 'EBUSY', 'EPERM', 'EBUSY', null]),
    outcome = await tracked(baseline, file, 'novo');
  assert.equal(outcome.written, true);
  assert.equal(calls.length, 5);
  const waits = calls.slice(1).map((time, index) => time - calls[index]);
  assert.ok(waits[3] > waits[2] && waits[2] > waits[0], 'esperas: ' + waits.join(', '));
  assert.equal(await fs.readFile(file, 'utf8'), 'novo');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'base');
  assert.equal(baseline.get(file), 'novo');
  assert.deepEqual(await leftovers(dir), []);
});

test('quando o arquivo não solta, a mensagem explica e nada muda', async t => {
  const { dir, file, baseline } = await start(t);
  failRename(t, file, ['EBUSY']);
  await assert.rejects(tracked(baseline, file, 'novo'), error => {
    assert.match(error.message, /^Não salvo: outro programa está usando o arquivo/);
    assert.match(error.message, /Exportar cópia/);
    assert.doesNotMatch(error.message, /EBUSY|EPERM|rename|\.tmp/);
    return true;
  });
  assert.equal(await fs.readFile(file, 'utf8'), 'base');
  assert.equal(baseline.get(file), 'base');
  assert.deepEqual(await leftovers(dir), []);
  t.mock.restoreAll();
  assert.equal((await tracked(baseline, file, 'novo')).written, true);
  assert.equal(await fs.readFile(file, 'utf8'), 'novo');
});

test('erro que não passa com o tempo não repete', async t => {
  const { file, baseline } = await start(t),
    calls = failRename(t, file, ['ENOSPC']);
  await assert.rejects(tracked(baseline, file, 'novo'), { code: 'ENOSPC' });
  assert.equal(calls.length, 1);
  assert.equal(await fs.readFile(file, 'utf8'), 'base');
});

test('o .bak preso por um instante também repete', async t => {
  const { file, baseline } = await start(t);
  let refusals = 0;
  t.mock.method(fs, 'rename', async (from, to) => {
    if (to === file + '.bak' && refusals++ < 2) throw Object.assign(Error('EBUSY'), { code: 'EBUSY' });
    return realRename(from, to);
  });
  const outcome = await tracked(baseline, file, 'novo');
  assert.equal(outcome.backupError, undefined);
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'base');
});

for (const share of ['None', 'Read'])
  test(`arquivo preso de verdade (compartilhamento ${share}) grava quando o outro programa solta`, windows, async t => {
    const { dir, file, baseline } = await start(t),
      held = await holdFile(file, share);
    t.after(held.release);
    if (share === 'None') await assert.rejects(fs.readFile(file), { code: 'EBUSY' });
    const released = new Promise(resolve => setTimeout(resolve, 400)).then(held.release),
      outcome = await tracked(baseline, file, 'novo');
    await released;
    assert.equal(outcome.written, true);
    assert.equal(await fs.readFile(file, 'utf8'), 'novo');
    assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'base');
    assert.deepEqual(await leftovers(dir), []);
  });

test('o que lê e muda o arquivo espera a gravação em andamento e a seguinte espera ele', async t => {
  const { file, baseline } = await start(t),
    order = [];
  t.mock.method(fs, 'rename', async (from, to) => {
    if (to === file) order.push('gravou');
    return realRename(from, to);
  });
  await Promise.all([
    tracked(baseline, file, 'novo'),
    inFileLine(file, async () => {
      order.push('leu: ' + (await fs.readFile(file, 'utf8')));
    }),
    tracked(baseline, file, 'mais novo'),
  ]);
  assert.deepEqual(order, ['gravou', 'leu: novo', 'gravou']);
});

test('caixa diferente no caminho é o mesmo arquivo no Windows', windows, async t => {
  const { file } = await start(t),
    order = [];
  let finish;
  const first = inFileLine(file, async () => {
      await new Promise(resolve => (finish = resolve));
      order.push('primeiro');
    }),
    second = inFileLine(file.toUpperCase(), async () => order.push('segundo'));
  await new Promise(resolve => setTimeout(resolve, 30));
  finish();
  await Promise.all([first, second]);
  assert.deepEqual(order, ['primeiro', 'segundo']);
});
