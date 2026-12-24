// Arquivo interno que não abre e prefixo ./ não podem recusar um pack que está bom, e o que protege o
// disco continua recusando: caminho para fora, limite de tamanho e excesso de níveis.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { unpackArchive } from '../src/browser-platform.js';
import { InterfaceLanguage } from '../src/i18n.js';

const { unpack, extractArchive, safeName } = createRequire(import.meta.url)('../archive.cjs');
const manifest = strToU8(
  JSON.stringify({
    format_version: 2,
    header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
    modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
  }),
);
const screen = strToU8('{"namespace":"tela","x":{"type":"panel"}}');
const pack = extra => zipSync({ 'manifest.json': manifest, 'ui/tela.json': screen, ...extra });
const corrupted = () => {
  const bytes = zipSync({ 'a.json': strToU8('x'.repeat(4000)) }, { level: 9 });
  bytes.fill(255, 40, 60);
  return bytes;
};

test('.zip interno que não é ZIP fica como arquivo comum e gera aviso', () => {
  const result = unpack(pack({ 'extras/backup.zip': strToU8('nao sou zip') }));
  assert.deepEqual(result.roots, ['']);
  assert.deepEqual(result.warnings, ['extras/backup.zip']);
  assert.equal(Buffer.from(result.entries['extras/backup.zip']).toString(), 'nao sou zip');
  assert.deepEqual(
    Object.keys(result.entries).filter(name => name.includes('.contents')),
    [],
  );
});

test('.zip interno com conteúdo corrompido também fica como arquivo comum', () => {
  const inner = corrupted(),
    result = unpack(pack({ 'extras/quebrado.mcpack': inner }));
  assert.deepEqual(result.warnings, ['extras/quebrado.mcpack']);
  assert.deepEqual(new Uint8Array(result.entries['extras/quebrado.mcpack']), inner);
});

test('.zip interno vazio e .mcaddon de um byte só avisam', () => {
  const result = unpack(pack({ 'a.zip': new Uint8Array(0), 'b.mcaddon': new Uint8Array(1) }));
  assert.deepEqual(result.warnings.sort(), ['a.zip', 'b.mcaddon']);
});

test('falha no nível mais fundo não derruba o nível de cima', () => {
  const result = unpack(zipSync({ 'RP.mcpack': pack({ 'ruim.zip': strToU8('x') }) }));
  assert.deepEqual(result.roots, ['RP.mcpack.contents/']);
  assert.deepEqual(result.warnings, ['RP.mcpack.contents/ruim.zip']);
  assert(result.entries['RP.mcpack.contents/ui/tela.json']);
});

test('ZIP de fora que não abre continua sendo erro, para a pessoa saber', () => {
  assert.throws(() => unpack(new TextEncoder().encode('nao sou zip')), /invalid zip data/);
});

test('o que protege o disco continua recusando mesmo em arquivo interno', () => {
  assert.throws(
    () => unpack(pack({ 'ruim.mcpack': zipSync({ '../escapou.json': strToU8('{}') }) })),
    /Caminho inválido/,
  );
  assert.throws(() => unpack(pack({ '../escapou.json': strToU8('{}') })), /Caminho inválido/);
  assert.throws(() => unpack(pack({ 'a/../../escapou.json': strToU8('{}') })), /Caminho inválido/);
  assert.throws(() => unpack(pack({ './../escapou.json': strToU8('{}') })), /Caminho inválido/);
  let bytes = pack();
  for (let i = 0; i < 6; i++) bytes = zipSync({ 'nivel.zip': bytes });
  assert.throws(() => unpack(bytes), /níveis/);
});

test('prefixo ./ é normalizado, inclusive a entrada da própria raiz', () => {
  const result = unpack(
    zipSync({
      './': new Uint8Array(0),
      './manifest.json': manifest,
      './ui/': new Uint8Array(0),
      './ui/tela.json': screen,
      '././ui/outra.json': screen,
    }),
  );
  assert.deepEqual(result.roots, ['']);
  assert.deepEqual(Object.keys(result.entries).sort(), ['manifest.json', 'ui/outra.json', 'ui/tela.json']);
  assert.equal(safeName('./ui/tela.json'), 'ui/tela.json');
  assert.equal(safeName('.\\ui\\tela.json'), 'ui/tela.json');
});

test('./a e a no mesmo ZIP são o mesmo arquivo, e isso continua recusado', () => {
  assert.throws(() => unpack(pack({ './ui/tela.json': screen })), /repetido/);
});

test('ponto no meio do caminho e nome vazio continuam inválidos', () => {
  assert.throws(() => safeName('ui/./tela.json'), /Caminho inválido/);
  assert.throws(() => safeName('./'), /Caminho inválido/);
});

test('extração completa guarda o aviso, o arquivo interno e os caminhos normais', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-archive-bordas-')),
    file = path.join(temp, 'pack.zip');
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  await fs.writeFile(
    file,
    zipSync({
      './manifest.json': manifest,
      './ui/tela.json': screen,
      './extras/backup.zip': strToU8('nao sou zip'),
    }),
  );
  const result = await extractArchive(file, path.join(temp, 'imports'));
  assert.deepEqual(result.warnings, ['extras/backup.zip']);
  assert.equal(await fs.readFile(path.join(result.roots[0], 'extras', 'backup.zip'), 'utf8'), 'nao sou zip');
  assert.equal(
    await fs.readFile(path.join(result.roots[0], 'ui', 'tela.json'), 'utf8'),
    Buffer.from(screen).toString(),
  );
});

test('navegador: arquivo interno inválido e prefixo ./ seguem a mesma regra', async () => {
  const warnings = [],
    entries = await unpackArchive(
      zipSync({
        './manifest.json': manifest,
        './ui/tela.json': screen,
        'extras/backup.zip': strToU8('nao sou zip'),
        'extras/quebrado.mcpack': corrupted(),
      }),
      warnings,
    );
  assert.deepEqual(warnings.sort(), ['extras/backup.zip', 'extras/quebrado.mcpack']);
  assert(entries['manifest.json'] && entries['ui/tela.json'] && entries['extras/backup.zip']);
  await assert.rejects(unpackArchive(zipSync({ './../escapou.json': strToU8('{}') })), /Caminho inválido/);
  await assert.rejects(
    unpackArchive(zipSync({ 'ruim.mcpack': zipSync({ '../escapou.json': strToU8('{}') }) })),
    /Caminho inválido/,
  );
  await assert.rejects(unpackArchive(new TextEncoder().encode('nao sou zip')), /invalid zip data/);
});

test('aviso de arquivo interno tem versão em inglês', () => {
  assert.equal(
    InterfaceLanguage.prototype.t.call(
      { locale: 'en-US' },
      'Arquivos internos que não abriram ficaram no pack como arquivos comuns: a.zip',
    ),
    'Inner files that could not be opened stay in the pack as regular files: a.zip',
  );
});
