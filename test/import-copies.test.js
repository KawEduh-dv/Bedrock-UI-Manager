// Cópias de importação: importar de novo reaproveita, e a limpeza só apaga o que dá para refazer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { InterfaceLanguage } from '../src/i18n.js';

const require = createRequire(import.meta.url),
  { extractArchive } = require('../archive.cjs'),
  {
    cleanCopies,
    copiesOf,
    copyPackOf,
    hashFile,
    openCopy,
    summarizeCopies,
  } = require('../import-copies.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
// Data fixa nas entradas: o ZIP grava a hora em passos de 2 s, e dois arquivos de mesmo conteúdo
// feitos um depois do outro saíam com bytes diferentes quando cruzavam esse passo (BLD-24).
const mtime = new Date(2024, 0, 1);
const archive = value =>
  zipSync(
    { 'manifest.json': strToU8(manifest), 'ui/tela.json': strToU8('{"namespace":"' + value + '"}') },
    { mtime },
  );
const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-import-copies-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return { temp, imports: path.join(temp, 'imports') };
};
const put = async (temp, name, value) => {
  const file = path.join(temp, name);
  await fs.writeFile(file, archive(value));
  return file;
};
const names = async imports =>
  (await fs.readdir(imports, { withFileTypes: true }).catch(() => []))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
const exists = file =>
  fs.stat(file).then(
    () => true,
    () => false,
  );
const later = (days = 8) => Date.now() + days * 24 * 60 * 60 * 1000;

test('importar três vezes o mesmo arquivo reaproveita a cópia', async t => {
  const { temp, imports } = await setup(t),
    file = await put(temp, 'a.mcpack', 'a'),
    first = await extractArchive(file, imports),
    second = await extractArchive(file, imports),
    third = await extractArchive(file, imports);
  assert.equal(second.dest, first.dest);
  assert.equal(third.dest, first.dest);
  assert.deepEqual(third.roots, first.roots);
  assert.equal((await names(imports)).length, 1);
});

test('mesmo conteúdo com outro nome também reaproveita, e conteúdo diferente não', async t => {
  const { temp, imports } = await setup(t),
    first = await extractArchive(await put(temp, 'a.mcpack', 'a'), imports),
    renamed = await extractArchive(await put(temp, 'b.zip', 'a'), imports),
    other = await extractArchive(await put(temp, 'c.mcpack', 'c'), imports);
  assert.equal(renamed.dest, first.dest);
  assert.notEqual(other.dest, first.dest);
  assert.equal((await names(imports)).length, 2);
});

test('reaproveitar devolve o aviso de arquivo interno da primeira extração', async t => {
  const { temp, imports } = await setup(t),
    file = path.join(temp, 'a.zip');
  await fs.writeFile(
    file,
    zipSync({ 'manifest.json': strToU8(manifest), 'extras/backup.zip': strToU8('nao sou zip') }),
  );
  await extractArchive(file, imports);
  assert.deepEqual((await extractArchive(file, imports)).warnings, ['extras/backup.zip']);
});

test('cópia alterada não é reaproveitada: a nova sai limpa e a alterada continua', async t => {
  const { temp, imports } = await setup(t),
    file = await put(temp, 'a.mcpack', 'a'),
    first = await extractArchive(file, imports),
    edited = path.join(first.roots[0], 'ui', 'tela.json');
  await fs.writeFile(edited, '{"namespace":"editado"}');
  const second = await extractArchive(file, imports);
  assert.notEqual(second.dest, first.dest);
  assert.match(path.basename(second.dest), /-2$/);
  assert.equal(await fs.readFile(edited, 'utf8'), '{"namespace":"editado"}');
  assert.equal(await fs.readFile(path.join(second.roots[0], 'ui', 'tela.json'), 'utf8'), '{"namespace":"a"}');
});

for (const [name, change] of [
  ['arquivo novo', dest => fs.writeFile(path.join(dest, 'ui', 'nova.json'), '{}')],
  ['arquivo apagado', dest => fs.rm(path.join(dest, 'ui', 'tela.json'))],
  ['.bak deixado ao salvar', dest => fs.writeFile(path.join(dest, 'ui', 'tela.json.bak'), '{}')],
  ['mesmo tamanho com outra data', dest => fs.utimes(path.join(dest, 'manifest.json'), 1, 1)],
])
  test('copiesOf vê alteração por ' + name, async t => {
    const { temp, imports } = await setup(t),
      file = await put(temp, 'a.mcpack', 'a'),
      { dest } = await extractArchive(file, imports),
      hash = await hashFile(file);
    assert.equal((await copiesOf(imports, hash))[0].changed, false);
    await change(dest);
    assert.equal((await copiesOf(imports, hash))[0].changed, true);
  });

test('openCopy devolve a cópia alterada e marca o uso', async t => {
  const { temp, imports } = await setup(t),
    file = await put(temp, 'a.mcpack', 'a'),
    { dest, roots } = await extractArchive(file, imports),
    hash = await hashFile(file);
  await fs.writeFile(path.join(dest, 'ui', 'tela.json'), '{}');
  const [copy] = await copiesOf(imports, hash),
    record = dest + '.json';
  await fs.writeFile(
    record,
    JSON.stringify({ ...JSON.parse(await fs.readFile(record, 'utf8')), opened: '2020-01-01T00:00:00.000Z' }),
  );
  const [old] = await copiesOf(imports, hash);
  assert.equal(old.changed, true);
  assert.deepEqual((await openCopy(copy)).roots, roots);
  assert(Date.parse(JSON.parse(await fs.readFile(record, 'utf8')).opened) > Date.now() - 60000);
});

test('falha ao extrair não deixa pasta pela metade', async t => {
  const { temp, imports } = await setup(t),
    file = path.join(temp, 'a.zip');
  await fs.writeFile(file, zipSync({ 'ui/tela.json': strToU8('{}'), 'UI/tela.json': strToU8('{}') }));
  await assert.rejects(extractArchive(file, imports), /repetido/);
  assert.deepEqual(await names(imports), []);
});

test('limpeza apaga a cópia limpa sem uso e mantém o resto', async t => {
  const { temp, imports } = await setup(t),
    clean = await extractArchive(await put(temp, 'a.mcpack', 'a'), imports),
    edited = await extractArchive(await put(temp, 'b.mcpack', 'b'), imports),
    opened = await extractArchive(await put(temp, 'c.mcpack', 'c'), imports),
    legacy = path.join(imports, 'pack-AbC123');
  await fs.writeFile(path.join(edited.dest, 'ui', 'tela.json'), '{}');
  await fs.mkdir(legacy);
  await fs.writeFile(path.join(legacy, 'antigo.json'), '{}');
  const result = await cleanCopies(imports, {
    inUse: [path.join(opened.dest, 'ui', 'tela.json')],
    now: later(),
  });
  assert.equal(result.removed, 1);
  assert(result.bytes > 0);
  assert.equal(await exists(clean.dest), false);
  assert.equal(await exists(clean.dest + '.json'), false);
  assert(await exists(path.join(edited.dest, 'ui', 'tela.json')), 'cópia alterada fica');
  assert(await exists(edited.dest + '.json'));
  assert(await exists(opened.dest), 'cópia em uso fica');
  assert(await exists(path.join(legacy, 'antigo.json')), 'cópia de versão anterior fica');
});

test('limpeza poupa a cópia usada há pouco, a não ser no pedido manual', async t => {
  const { temp, imports } = await setup(t),
    { dest } = await extractArchive(await put(temp, 'a.mcpack', 'a'), imports);
  assert.equal((await cleanCopies(imports)).removed, 0);
  assert(await exists(dest));
  assert.equal((await cleanCopies(imports, { maxAge: 0 })).removed, 1);
  assert.equal(await exists(dest), false);
});

test('pasta nova sem registro é extração interrompida; registro ilegível fica como desconhecido', async t => {
  const { temp, imports } = await setup(t),
    { dest } = await extractArchive(await put(temp, 'a.mcpack', 'a'), imports),
    interrupted = path.join(imports, 'pack-0123456789abcdef');
  await fs.mkdir(interrupted);
  await fs.writeFile(path.join(interrupted, 'pela_metade.json'), '{');
  await fs.writeFile(dest + '.json', '{ quebrado');
  await cleanCopies(imports, { now: later() });
  assert.equal(await exists(interrupted), false);
  assert(await exists(dest), 'sem registro confiável, a cópia pode ter trabalho');
});

test('registro sem pasta some, e reimportar refaz a cópia apagada à mão', async t => {
  const { temp, imports } = await setup(t),
    file = await put(temp, 'a.mcpack', 'a'),
    { dest } = await extractArchive(file, imports);
  await fs.rm(dest, { recursive: true });
  assert.equal((await extractArchive(file, imports)).dest, dest);
  await fs.rm(dest, { recursive: true });
  await cleanCopies(imports);
  assert.equal(await exists(dest + '.json'), false);
});

test('registro de outra pasta com o mesmo começo de hash não é reaproveitado', async t => {
  const { temp, imports } = await setup(t),
    file = await put(temp, 'a.mcpack', 'a'),
    { dest } = await extractArchive(file, imports),
    record = JSON.parse(await fs.readFile(dest + '.json', 'utf8'));
  await fs.writeFile(dest + '.json', JSON.stringify({ ...record, hash: 'f'.repeat(64) }));
  assert.notEqual((await extractArchive(file, imports)).dest, dest);
});

test('arquivo de cópia importada aponta o pack dela e o nome do arquivo de origem', async t => {
  const { temp, imports } = await setup(t),
    file = path.join(temp, 'Meu Pack.mcaddon');
  await fs.writeFile(
    file,
    zipSync({
      'rp/manifest.json': strToU8(manifest),
      'rp/ui/tela.json': strToU8('{"namespace":"tela"}'),
      'so_textura/textures/a.png': strToU8('x'),
    }),
  );
  const { dest } = await extractArchive(file, imports),
    rp = path.join(dest, 'rp');
  assert.deepEqual(await copyPackOf(imports, path.join(rp, 'ui', 'tela.json')), {
    root: rp,
    label: 'Meu Pack.mcaddon',
    warnings: [],
  });
  assert.equal(
    (await copyPackOf(imports, path.join(dest, 'so_textura', 'textures', 'a.png')))?.root,
    path.join(dest, 'so_textura'),
    'pack sem manifest também é achado pelo registro',
  );
  assert.equal(await copyPackOf(imports, path.join(dest, 'solto.json')), null, 'fora dos packs da cópia');
  assert.equal(await copyPackOf(imports, path.join(temp, 'ui', 'tela.json')), null, 'fora das importações');
  await fs.mkdir(path.join(imports, 'pack-AbC123', 'ui'), { recursive: true });
  assert.equal(await copyPackOf(imports, path.join(imports, 'pack-AbC123', 'ui', 'a.json')), null);
});

test('pasta de importações ausente não é erro', async t => {
  const { imports } = await setup(t);
  assert.deepEqual(await cleanCopies(imports), { removed: 0, bytes: 0 });
  assert.deepEqual(await summarizeCopies(imports), { copies: 0, removable: 0, bytes: 0 });
  assert.deepEqual(await copiesOf(imports, 'a'.repeat(64)), []);
});

test('resumo conta o que a limpeza manual apagaria', async t => {
  const { temp, imports } = await setup(t),
    clean = await extractArchive(await put(temp, 'a.mcpack', 'a'), imports),
    edited = await extractArchive(await put(temp, 'b.mcpack', 'b'), imports);
  await fs.writeFile(path.join(edited.dest, 'ui', 'tela.json'), '{}');
  await fs.mkdir(path.join(imports, 'pack-AbC123'));
  const summary = await summarizeCopies(imports);
  assert.equal(summary.copies, 3);
  assert.equal(summary.removable, 1);
  assert(summary.bytes > 0);
  assert.equal((await summarizeCopies(imports, { inUse: [clean.dest] })).removable, 0);
});

test('textos da limpeza têm versão em inglês', () => {
  const english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value);
  assert.equal(
    english(
      'Apaga as cópias que dá para refazer importando o arquivo de novo: 2 de 5, 3.4 MB. Cópias com alterações, de versão anterior do aplicativo ou em uso ficam guardadas. Para apagar essas, use Abrir pasta.',
    ),
    'Deletes the copies that can be recreated by importing the file again: 2 of 5, 3.4 MB. Copies with changes, from an earlier version of the app or in use are kept. To delete those, use Open folder.',
  );
});
