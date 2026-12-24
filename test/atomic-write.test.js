// Escrita que troca o arquivo de uma vez: na falha, o conteúdo anterior continua inteiro.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { atomicWrite } = createRequire(import.meta.url)('../io.cjs');

const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-atomic-write-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};
const put = async (root, file, data) => {
  const full = path.join(root, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return full;
};

test('escrita atômica troca o arquivo inteiro ou deixa o anterior como estava', async t => {
  const temp = await setup(t),
    file = await put(temp, 'dest/pack.zip', 'ANTERIOR'),
    dir = path.dirname(file),
    { writeFile, rename } = fs;
  await atomicWrite(file, Buffer.from('NOVO'));
  assert.equal(await fs.readFile(file, 'utf8'), 'NOVO');
  await fs.writeFile(file, 'ANTERIOR');
  t.after(() => Object.assign(fs, { writeFile, rename }));
  fs.writeFile = async target => {
    const handle = await fs.open(target, 'w');
    await handle.write(Buffer.from('parcial'));
    await handle.close();
    throw Object.assign(Error('ENOSPC'), { code: 'ENOSPC' });
  };
  await assert.rejects(atomicWrite(file, Buffer.from('NOVO')), /ENOSPC/);
  fs.writeFile = writeFile;
  assert.equal(await fs.readFile(file, 'utf8'), 'ANTERIOR');
  assert.deepEqual(await fs.readdir(dir), ['pack.zip']);
  fs.rename = async () => {
    throw Object.assign(Error('EBUSY'), { code: 'EBUSY' });
  };
  await assert.rejects(atomicWrite(file, Buffer.from('NOVO')), /EBUSY/);
  fs.rename = rename;
  assert.equal(await fs.readFile(file, 'utf8'), 'ANTERIOR');
  assert.deepEqual(await fs.readdir(dir), ['pack.zip']);
});

test('arquivo preso por um momento, como pelo antivírus, não derruba a escrita', async t => {
  const temp = await setup(t),
    file = await put(temp, 'dest/pack.zip', 'ANTERIOR'),
    { rename } = fs;
  t.after(() => Object.assign(fs, { rename }));
  let refused = 0;
  fs.rename = async (...args) => {
    if (refused++ < 2) throw Object.assign(Error('EBUSY'), { code: 'EBUSY' });
    return rename(...args);
  };
  await atomicWrite(file, Buffer.from('NOVO'));
  assert.equal(await fs.readFile(file, 'utf8'), 'NOVO');
  assert.equal(refused, 3);
  assert.deepEqual(await fs.readdir(path.dirname(file)), ['pack.zip']);
});
