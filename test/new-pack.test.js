// Novo pack: nomes que o sistema e o jogo aceitam, arquivos gerados e gravação que não estraga nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { newPackFiles, packFolderName, uiName } from '../new-pack.mjs';
import { packManifest } from '../export-entries.mjs';
import { InterfaceLanguage } from '../src/i18n.js';

const { createPack } = createRequire(import.meta.url)('../new-pack.cjs');
const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-new-pack-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value);

test('nome da pasta mantém o que a pessoa escreveu e tira o que o Windows recusa', () => {
  assert.equal(packFolderName('Meu Pack de Interface'), 'Meu Pack de Interface');
  assert.equal(packFolderName('Pacote ção 2'), 'Pacote ção 2');
  assert.equal(packFolderName('a/b:c?'), 'a_b_c_');
  assert.equal(packFolderName('  espaços  '), 'espaços');
  assert.equal(packFolderName('Pack.'), 'Pack_');
  assert.equal(packFolderName('con'), 'meu_pack');
  assert.equal(packFolderName('   '), 'meu_pack');
  assert.equal(packFolderName('x'.repeat(100)).length, 70);
});

test('nome da UI vira namespace e arquivo válidos', () => {
  assert.equal(uiName('Minha Tela'), 'minha_tela');
  assert.equal(uiName('Ação Rápida!'), 'acao_rapida');
  assert.equal(uiName('2 colunas'), 'ui_2_colunas');
  assert.equal(uiName('---'), 'minha_tela');
  assert.equal(uiName(''), 'minha_tela');
  assert.equal(uiName('tela_ok'), 'tela_ok');
});

test('manifest novo diz Bedrock UI Manager e tem identificadores novos a cada pack', () => {
  const files = options => Object.fromEntries(newPackFiles(options).map(row => [row.relative, row.text])),
    first = JSON.parse(files({ name: ' Meu Pack ', ui: 'tela', tool: '1.2.3' })['manifest.json']),
    second = JSON.parse(files({ name: 'Outro', ui: 'tela' })['manifest.json']);
  assert.equal(first.format_version, 2);
  assert.equal(first.header.name, 'Meu Pack');
  assert.match(first.header.description, /Bedrock UI Manager/);
  assert.deepEqual(first.metadata.generated_with, { bedrock_ui_manager: ['1.2.3'] });
  assert.equal(first.modules[0].type, 'resources');
  assert.deepEqual(first.header.version, [1, 0, 0]);
  assert.deepEqual(first.header.min_engine_version, [1, 21, 0]);
  const ids = [first.header.uuid, first.modules[0].uuid, second.header.uuid, second.modules[0].uuid];
  assert.equal(new Set(ids).size, 4);
  for (const id of ids) assert.match(id, uuid);
  assert.equal(second.metadata, undefined, 'sem versão da ferramenta, o manifest não inventa uma');
});

test('descrição escrita pela pessoa fica no manifest, e a ferramenta continua citada', () => {
  const [manifest] = newPackFiles({ name: 'P', description: ' Minha ', ui: 'a', tool: '1.0.0' }),
    data = JSON.parse(manifest.text);
  assert.equal(data.header.description, 'Minha');
  assert.deepEqual(Object.keys(data.metadata.generated_with), ['bedrock_ui_manager']);
});

test('primeira UI é registrada e tem a raiz main no namespace dela', () => {
  const files = newPackFiles({ name: 'P', ui: 'Minha Tela' }),
    catalog = JSON.parse(files.find(row => row.relative === 'ui/_ui_defs.json').text),
    screen = JSON.parse(files.find(row => row.relative === 'ui/minha_tela.json').text);
  assert.deepEqual(catalog, { ui_defs: ['ui/minha_tela.json'] });
  assert.equal(screen.namespace, 'minha_tela');
  assert.deepEqual(screen.main, { type: 'panel', size: [320, 200], controls: [] });
});

test('manifest gerado na exportação continua com identificadores novos', () => {
  const data = packManifest({ name: 'A', description: 'B' });
  assert.equal(data.metadata, undefined);
  assert.match(data.header.uuid, uuid);
});

test('grava o pack numa pasta nova, com ui/ e textures/ui', async t => {
  const parent = await setup(t),
    created = await createPack({ parent, name: 'Meu Pack', ui: 'Tela', tool: '1.0.0' });
  assert.equal(created.root, path.join(parent, 'Meu Pack'));
  assert.equal(created.ui, path.join(parent, 'Meu Pack', 'ui', 'tela.json'));
  assert.deepEqual((await fs.readdir(created.root)).sort(), ['manifest.json', 'textures', 'ui']);
  assert.deepEqual((await fs.readdir(path.join(created.root, 'ui'))).sort(), ['_ui_defs.json', 'tela.json']);
  assert.deepEqual(await fs.readdir(path.join(created.root, 'textures', 'ui')), []);
});

test('pasta que já existe vazia serve, e com arquivo é recusada sem tocar em nada', async t => {
  const parent = await setup(t),
    empty = path.join(parent, 'Vazio'),
    taken = path.join(parent, 'Ocupado');
  await fs.mkdir(empty);
  await fs.mkdir(taken);
  await fs.writeFile(path.join(taken, 'nota.txt'), 'x');
  assert.equal((await createPack({ parent, name: 'Vazio', ui: 'a' })).root, empty);
  await assert.rejects(createPack({ parent, name: 'Ocupado', ui: 'a' }), /Já existe uma pasta/);
  assert.deepEqual(await fs.readdir(taken), ['nota.txt']);
});

test('arquivo com o nome do pack é recusado com explicação e continua como estava', async t => {
  const parent = await setup(t),
    taken = path.join(parent, 'Ocupado');
  await fs.writeFile(taken, 'nota');
  await assert.rejects(createPack({ parent, name: 'Ocupado', ui: 'a' }), error => {
    assert.equal(
      error.message,
      'Já existe um arquivo com esse nome: ' + taken + '. Escolha outro nome ou outra pasta.',
    );
    return true;
  });
  assert.equal(await fs.readFile(taken, 'utf8'), 'nota');
  assert.equal(
    english('Já existe um arquivo com esse nome: C:/x. Escolha outro nome ou outra pasta.'),
    'A file with this name already exists: C:/x. Choose another name or another folder.',
  );
});

test('sem nome não cria nada', async t => {
  const parent = await setup(t);
  await assert.rejects(createPack({ parent, name: '   ', ui: 'a' }), /Dê um nome/);
  assert.deepEqual(await fs.readdir(parent), []);
});

test('falha no meio não deixa pack pela metade', async t => {
  const parent = await setup(t);
  // Um arquivo no lugar da pasta do pack faz a escrita falhar antes de começar.
  await fs.writeFile(path.join(parent, 'Pack'), 'x');
  await assert.rejects(createPack({ parent, name: 'Pack', ui: 'a' }));
  assert.deepEqual(await fs.readdir(parent), ['Pack']);
  // Disco cheio depois do primeiro arquivo: nada fica para trás.
  const write = fs.writeFile;
  let writes = 0;
  t.mock.method(fs, 'writeFile', (...args) =>
    ++writes === 2 ? Promise.reject(Error('disco cheio')) : write(...args),
  );
  await assert.rejects(createPack({ parent, name: 'Cheio', ui: 'a' }), /disco cheio/);
  assert.deepEqual(await fs.readdir(path.join(parent, 'Cheio')), []);
});

test('textos do Novo pack têm versão em inglês', () => {
  for (const [portuguese, translated] of [
    ['Novo pack', 'New pack'],
    ['Nome do pack', 'Pack name'],
    ['Nome da primeira UI', 'First UI name'],
    ['Escolher pasta', 'Choose folder'],
    ['Criar pack', 'Create pack'],
    ['Nenhuma pasta escolhida.', 'No folder chosen.'],
    ['Dê um nome ao pack.', 'Give the pack a name.'],
    ['Abra um pack ou crie um com Novo pack, na tela Início.', 'Open a pack or create one with New pack on the Home screen.'],
    [
      'Já existe uma pasta com esse nome e ela tem arquivos: C:/x. Escolha outro nome ou outra pasta.',
      'A folder with this name already exists and has files: C:/x. Choose another name or another folder.',
    ],
    [
      'Pack criado em C:/x. Desenhe a UI e salve para ela ficar no pack.',
      'Pack created at C:/x. Draw the UI and save it to keep it in the pack.',
    ],
    [
      'ui/hud_screen.json já é um arquivo do jogo. Escolha outro nome para a UI.',
      'ui/hud_screen.json is already a game file. Choose another name for the UI.',
    ],
    [
      'O namespace hud já é usado pelo jogo. Escolha outro nome para a UI.',
      'The namespace hud is already used by the game. Choose another name for the UI.',
    ],
  ])
    assert.equal(english(portuguese), translated);
});
