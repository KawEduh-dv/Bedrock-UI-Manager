import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { backupWarning } from '../src/text-lock.js';

const { atomicSave } = createRequire(import.meta.url)('../io.cjs');
const folder = async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-backup-'));
  t.after(async () => {
    for (const name of await fs.readdir(dir)) await fs.chmod(path.join(dir, name), 0o666).catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  });
  return dir;
};
const protect = file => fs.chmod(file, 0o444);
const release = file => fs.chmod(file, 0o666);
const writable = file =>
  fs.access(file, constants.W_OK).then(
    () => true,
    () => false,
  );

test('arquivo somente leitura recusa antes de criar .bak, e o salvamento volta ao liberar', async t => {
  const dir = await folder(t),
    file = path.join(dir, 'ui.json');
  await fs.writeFile(file, 'original');
  await protect(file);
  await assert.rejects(atomicSave(file, 'editado', 'original'), error => {
    assert.match(error.message, /somente leitura/);
    assert.match(error.message, /Exportar cópia/);
    assert.doesNotMatch(error.message, /EPERM|\.tmp/);
    return true;
  });
  assert.equal(await fs.readFile(file, 'utf8'), 'original');
  assert.deepEqual(await fs.readdir(dir), ['ui.json']);
  await release(file);
  assert.equal((await atomicSave(file, 'editado', 'original')).written, true);
  assert.equal(await fs.readFile(file, 'utf8'), 'editado');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'original');
  assert.equal(await writable(file + '.bak'), true);
  assert.deepEqual((await fs.readdir(dir)).sort(), ['ui.json', 'ui.json.bak']);
});

test('.bak somente leitura deixado por versão anterior não bloqueia e é substituído', async t => {
  const dir = await folder(t),
    file = path.join(dir, 'ui.json');
  await fs.writeFile(file, 'atual');
  await fs.writeFile(file + '.bak', 'antigo');
  await protect(file + '.bak');
  assert.equal((await atomicSave(file, 'novo', 'atual')).written, true);
  assert.equal(await fs.readFile(file, 'utf8'), 'novo');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'atual');
  assert.equal(await writable(file + '.bak'), true);
  await atomicSave(file, 'mais novo', 'novo');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'novo');
});

test('falha ao atualizar o .bak não impede o salvamento e é informada', async t => {
  const dir = await folder(t),
    file = path.join(dir, 'ui.json');
  await fs.writeFile(file, 'atual');
  await fs.mkdir(file + '.bak');
  const result = await atomicSave(file, 'novo', 'atual');
  assert.equal(result.written, true);
  assert.equal(typeof result.backupError, 'string');
  assert.equal(await fs.readFile(file, 'utf8'), 'novo');
  assert.deepEqual((await fs.readdir(dir)).sort(), ['ui.json', 'ui.json.bak']);
});

test('o .bak é escrito de novo e não herda o estado do arquivo', async t => {
  const dir = await folder(t),
    file = path.join(dir, 'ui.json'),
    original = fs.copyFile;
  await fs.writeFile(file, 'atual');
  fs.copyFile = async () => {
    throw Error('copyFile preserva o atributo somente leitura');
  };
  t.after(() => {
    fs.copyFile = original;
  });
  const result = await atomicSave(file, 'novo', 'atual');
  assert.equal(result.backupError, undefined);
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'atual');
});

test('os avisos de salvamento existem no dicionário em inglês', async t => {
  const en = JSON.parse(await fs.readFile(new URL('../src/i18n/app.en.json', import.meta.url), 'utf8')),
    dir = await folder(t),
    file = path.join(dir, 'ui.json');
  await fs.writeFile(file, 'original');
  await protect(file);
  const refusal = await atomicSave(file, 'editado', 'original').catch(error => error);
  assert.ok(en[refusal.message.split(' · ')[0]]);
  assert.ok(en[backupWarning]);
});
