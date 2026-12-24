// O que sai na exportação: arquivo que não é de resource pack só entra com a confirmação da pessoa, e o
// resumo mostra o conteúdo antes de gravar qualquer coisa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { unzipSync } from 'fflate';
import { exportContents, isPackFile } from '../export-entries.mjs';
import { createBrowserStudio } from '../src/browser-platform.js';
import { InterfaceLanguage } from '../src/i18n.js';

const require = createRequire(import.meta.url),
  { exportEntries, exportFolder, exportPreview } = require('../folder-export.cjs'),
  { exportZip } = require('../archive.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-projeto-pasta-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};
const put = async (root, file, data = '{}') => {
  const full = path.join(root, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return full;
};

test('tipos de resource pack entram, e documento pessoal não', () => {
  for (const name of [
    'manifest.json',
    'ui/a.jsonc',
    'pack_icon.png',
    'textures/a.tga',
    'textures/a.jpg',
    'textures/ui/panorama.hdr',
    'texts/pt_BR.lang',
    'sounds/a.ogg',
    'sounds/a.fsb',
    'font/custom.ttf',
  ])
    assert(isPackFile(name), name);
  for (const name of ['Pessoal/senhas.txt', 'Pessoal/curriculo.docx', 'notas.md', 'LICENSE', '.gitignore'])
    assert(!isPackFile(name), name);
});

const strange = async root => {
  await put(root, 'manifest.json', manifest);
  await put(root, 'ui/tela.json', '{"namespace":"tela","main":{"type":"panel"}}');
  await put(root, 'textures/ui/a.png', 'imagem');
  await put(root, 'Pessoal/senhas.txt', 'segredo');
  await put(root, 'Pessoal/curriculo.docx', 'x');
};

test('ZIP e pasta deixam de fora o que não é de pack, e listam o que ficou', async t => {
  const temp = await setup(t),
    root = path.join(temp, 'RP'),
    out = path.join(temp, 'saida');
  await strange(root);
  await fs.mkdir(out);
  const names = Object.keys(unzipSync(await exportZip(root)));
  assert(!names.some(name => name.startsWith('Pessoal/')), names.join());
  assert(names.includes('ui/tela.json') && names.includes('textures/ui/a.png'), names.join());
  const result = await exportFolder({ sourceRoot: root, parent: out });
  assert.deepEqual(result.outside, ['Pessoal/curriculo.docx', 'Pessoal/senhas.txt']);
  await assert.rejects(fs.stat(path.join(result.path, 'Pessoal')), { code: 'ENOENT' });
});

test('com a confirmação da pessoa o arquivo estranho sai', async t => {
  const root = path.join(await setup(t), 'RP');
  await strange(root);
  const names = Object.keys(unzipSync(await exportZip(root, [], { includeOutside: true })));
  assert(names.includes('Pessoal/senhas.txt'), names.join());
  const { outside } = await exportEntries({ sourceRoot: root, includeOutside: true });
  assert.deepEqual(outside, []);
});

test('aba aberta em arquivo fora dos tipos conhecidos continua valendo pelo texto dela', async t => {
  const root = path.join(await setup(t), 'RP');
  await strange(root);
  const change = { path: path.join(root, 'Pessoal', 'senhas.txt'), text: 'editado' },
    { entries } = await exportEntries({ sourceRoot: root, changes: [change] });
  assert.equal(entries.get('pessoal/senhas.txt').data.toString(), 'editado');
});

test('resumo diz o que sai sem ler imagem e sem gravar nada', async t => {
  const temp = await setup(t),
    root = path.join(temp, 'RP');
  await strange(root);
  await put(root, 'textures/ui/a.json', '{"nineslice_size":2}');
  const before = await fs.readdir(root),
    preview = await exportPreview({
      sourceRoot: root,
      changes: [{ path: path.join(root, 'textures', 'ui', 'a.json'), text: '{"nineslice_size":3}' }],
    });
  assert.equal(preview.files, 5, 'manifest, tela, catálogo gerado e as duas de textura');
  assert.equal(preview.ui, 2);
  assert.equal(preview.textures, 2);
  assert.equal(preview.other, 1);
  assert.deepEqual(preview.outside, ['Pessoal/curriculo.docx', 'Pessoal/senhas.txt']);
  assert.deepEqual(preview.registered, ['ui/tela.json']);
  assert.equal(preview.manifestCreated, false);
  assert.deepEqual(await fs.readdir(root), before);
});

test('resumo de pack sem manifest avisa que um novo sai junto', async t => {
  const temp = await setup(t),
    root = path.join(temp, 'RP');
  await put(root, 'ui/tela.json', '{"namespace":"tela","main":{"type":"panel"}}');
  const preview = await exportPreview({ sourceRoot: root });
  assert.equal(preview.manifestCreated, true);
  assert.equal(preview.files, 3);
});

test('caminho com caixa diferente conta na pasta certa', () => {
  assert.deepEqual(exportContents(['UI/a.json', 'Textures/b.png', 'manifest.json']), {
    files: 3,
    ui: 1,
    textures: 1,
    other: 1,
  });
});

test('no navegador o arquivo estranho também fica de fora até a pessoa confirmar', async t => {
  const selected = (name, content) =>
      Object.defineProperty(new File([content], name.split('/').at(-1)), 'webkitRelativePath', {
        value: 'RP/' + name,
      }),
    picked = [
      selected('manifest.json', manifest),
      selected('ui/tela.json', '{"namespace":"tela","main":{"type":"panel"}}'),
      selected('Pessoal/senhas.txt', 'segredo'),
    ],
    input = {
      files: [],
      addEventListener(name, callback) {
        if (name === 'change') this.change = callback;
      },
      click() {
        this.files = picked;
        this.change();
      },
      remove() {},
    },
    downloads = [],
    globals = { document: globalThis.document, createObjectURL: URL.createObjectURL };
  globalThis.document = { createElement: () => input, body: { append() {} } };
  globalThis.window = { addEventListener() {} };
  URL.createObjectURL = blob => (downloads.push(blob), 'blob:teste');
  t.mock.method(globalThis, 'setTimeout', () => 0);
  t.after(() => {
    globalThis.document = globals.document;
    delete globalThis.window;
    URL.createObjectURL = globals.createObjectURL;
  });
  const studio = createBrowserStudio(),
    source = await studio.folder(),
    preview = await studio.exportPreview({ project: source.id });
  assert.deepEqual(preview.outside, ['Pessoal/senhas.txt']);
  assert.equal(preview.pack, 'RP');
  assert.equal(preview.files, 2);
  assert.deepEqual((await studio.exportPreview({ project: source.id, includeOutside: true })).outside, []);
  await studio.exportZip({ project: source.id, title: 'RP' });
  let names = Object.keys(unzipSync(new Uint8Array(await downloads[0].arrayBuffer())));
  assert(!names.includes('Pessoal/senhas.txt'), names.join());
  await studio.exportZip({ project: source.id, title: 'RP', includeOutside: true });
  names = Object.keys(unzipSync(new Uint8Array(await downloads[1].arrayBuffer())));
  assert(names.includes('Pessoal/senhas.txt'), names.join());

  // Arquivo de UI escrito pelo aplicativo, e o registro que divide a mesma gravação.
  const screen = await studio.saveProjectUi({
    project: source.id,
    relative: 'ui/hud_screen.json',
    text: '{"root_panel":{}}',
  });
  assert(screen.folder.files.some(row => row.relative === 'ui/hud_screen.json'));
  assert.equal((await studio.index([screen.path]))[0].text, '{"root_panel":{}}');
  await assert.rejects(
    studio.saveProjectUi({
      project: source.id,
      relative: 'ui/hud_screen.json',
      text: '{}',
      expected: 'outro',
    }),
    /mudou/,
  );
  const catalog = await studio.registerUi({ project: source.id, text: '{"ui_defs":["ui/tela.json"]}' });
  assert(catalog.folder.files.some(row => row.relative === 'ui/_ui_defs.json'));
  assert.equal(await studio.reindexProject(source.id), source, 'pack aberto pode ser reativado');
  assert.equal(await studio.reindexProject('browser://nao-existe'), null);
});

test('textos do resumo têm versão em inglês', () => {
  const language = Object.create(InterfaceLanguage.prototype);
  language.locale = 'en-US';
  assert.equal(language.t('O que vai sair'), 'What will be exported');
  assert.equal(language.t('Incluir mesmo assim'), 'Include anyway');
  assert.equal(
    language.t('Arquivos que saem: 6 (interface: 3, textura: 2, outros: 1).'),
    'Files going out: 6 (interface: 3, texture: 2, other: 1).',
  );
  assert.equal(
    language.t('Ficam de fora por não serem de resource pack: a.txt, b.docx.'),
    'Left out because they are not resource pack files: a.txt, b.docx.',
  );
  assert.equal(
    language.t('Registradas em ui/_ui_defs.json: ui/a.json.'),
    'Registered in ui/_ui_defs.json: ui/a.json.',
  );
  assert.equal(language.t('ZIP exportado: C:/x.zip'), 'ZIP exported: C:/x.zip');
  assert.equal(language.t('Pasta exportada: C:/x · 1 arquivo'), 'Folder exported: C:/x · 1 file');
  assert.equal(language.t('Pasta exportada: C:/x · 4 arquivos'), 'Folder exported: C:/x · 4 files');
});
