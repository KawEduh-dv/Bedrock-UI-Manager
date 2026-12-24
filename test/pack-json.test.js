// Manifest e catálogo chegam com BOM, UTF-16 e comentário, e todo leitor do processo principal aceita igual.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';

const require = createRequire(import.meta.url),
  { packRootOf, parsePackJson, readPackJson } = require('../pack-json.cjs'),
  { unpack } = require('../archive.cjs'),
  { discoverLinkedPacks } = require('../pack-linker.cjs'),
  { packIdentity } = require('../recent-files.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
const utf16le = text => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
const utf16be = text => Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(text, 'utf16le').swap16()]);
const forms = {
  'sem nada': Buffer.from(manifest),
  'BOM de UTF-8': Buffer.from('﻿' + manifest),
  'UTF-16 LE': utf16le(manifest),
  'UTF-16 BE': utf16be(manifest),
  'comentário': Buffer.from('// feito à mão\n' + manifest),
  'vírgula sobrando': Buffer.from(manifest.replace(/\}$/, ',}')),
};

for (const [name, bytes] of Object.entries(forms))
  test('leitura de JSON de pack aceita ' + name, () => {
    assert.equal(parsePackJson(bytes).header.name, 'Pack');
    assert.equal(parsePackJson(new Uint8Array(bytes)).header.name, 'Pack');
  });

test('texto já decodificado com BOM também é aceito', () => {
  assert.deepEqual(parsePackJson('﻿{"ui_defs":["ui/a.json"]}').ui_defs, ['ui/a.json']);
});

test('JSON quebrado continua sendo erro, e o erro não cita caminho interno', () => {
  assert.throws(() => parsePackJson('{"a":'), /JSON inválido/);
  assert.throws(() => parsePackJson(Buffer.alloc(0)), /JSON inválido/);
});

test('leitor por arquivo acha o mesmo conteúdo', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-pack-json-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const file = path.join(temp, 'manifest.json');
  await fs.writeFile(file, '﻿' + manifest);
  assert.equal((await readPackJson(file)).header.name, 'Pack');
});

test('ZIP reconhece o pack pelo manifest em qualquer forma', () => {
  for (const bytes of Object.values(forms))
    assert.deepEqual(unpack(zipSync({ 'manifest.json': new Uint8Array(bytes) })).roots, ['']);
  assert.throws(() => unpack(zipSync({ 'manifest.json': strToU8('{') })), /Não foi encontrado um pack/);
});

test('vínculo de packs e recentes leem o manifest em qualquer forma', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-pack-json-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  for (const [index, bytes] of Object.values(forms).entries()) {
    const root = path.join(temp, 'RP' + index),
      file = path.join(root, 'ui', 'tela.json');
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(path.join(root, 'manifest.json'), bytes);
    await fs.writeFile(file, '{}');
    assert.equal((await discoverLinkedPacks(root)).resource.kind, 'resource');
    assert.equal((await packIdentity(file)).name, 'Pack');
  }
});

test('lista de idiomas com BOM não esconde o nome traduzido do pack', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-pack-json-')),
    file = path.join(temp, 'ui', 'tela.json');
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  await fs.mkdir(path.dirname(file));
  await fs.mkdir(path.join(temp, 'texts'));
  await fs.writeFile(file, '{}');
  await fs.writeFile(path.join(temp, 'manifest.json'), manifest.replace('"Pack"', '"pack.name"'));
  await fs.writeFile(path.join(temp, 'texts', 'languages.json'), '﻿["fr_FR"]');
  await fs.writeFile(path.join(temp, 'texts', 'fr_FR.lang'), 'pack.name=Mon pack\n');
  assert.equal((await packIdentity(file)).names.fr_FR, 'Mon pack');
});

const put = async (root, file, data = '{}') => {
  const full = path.join(root, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return full;
};
const packRoots = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-pack-root-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};

test('pasta com ui/ ou textures/ e sem manifest não vira projeto', async t => {
  const root = await packRoots(t);
  await put(root, 'textures/foto.png', 'x');
  await put(root, 'ui/outra.json');
  const file = await put(root, 'Trabalho/UI nova/tela.json');
  assert.equal(await packRootOf(file), null);
  assert.equal(await packRootOf(path.join(root, 'ui', 'outra.json')), null);
});

test('arquivo dentro de pack acha a pasta do manifest, em qualquer nível', async t => {
  const root = await packRoots(t);
  await put(root, 'RP/manifest.json', manifest);
  assert.equal(await packRootOf(await put(root, 'RP/ui/a/b/tela.json')), path.join(root, 'RP'));
  assert.equal(await packRootOf(await put(root, 'RP/solto.json')), path.join(root, 'RP'));
});

test('manifest quebrado conta como pack e manifest de outra coisa não conta', async t => {
  const root = await packRoots(t);
  await put(root, 'quebrado/manifest.json', '{ "format_version": 2, ');
  assert.equal(await packRootOf(await put(root, 'quebrado/ui/a.json')), path.join(root, 'quebrado'));
  await put(root, 'site/manifest.json', JSON.stringify({ name: 'Meu site', icons: [] }));
  assert.equal(await packRootOf(await put(root, 'site/ui/a.json')), null);
});

test('fonte já aberta vale antes do manifest', async t => {
  const root = await packRoots(t);
  await put(root, 'RP/manifest.json', manifest);
  const file = await put(root, 'RP/ui/tela.json'),
    opened = path.join(root, 'RP', 'ui');
  assert.equal(await packRootOf(file, folder => folder === opened), opened);
});
