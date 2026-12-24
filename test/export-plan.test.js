// Plano único de exportação: pasta, ZIP/MCPACK e navegador montam o mesmo conteúdo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { Document, Registry } from '../src/model.js';
import {
  folderExportPlan,
  openPack,
  projectExportPlan,
  projectExportTabs,
} from '../src/folder-export-plan.js';
import { finishExportEntries } from '../export-entries.mjs';
import { createBrowserStudio } from '../src/browser-platform.js';
import { InterfaceLanguage } from '../src/i18n.js';

const require = createRequire(import.meta.url),
  { exportEntries, exportFolder } = require('../folder-export.cjs'),
  { exportZip, extractArchive } = require('../archive.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
const screen = '{\r\n  // comentario\r\n  "namespace": "tela",\r\n  "main": { "type": "panel" }\r\n}\r\n';
const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-export-plan-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};
const put = async (root, file, data) => {
  const full = path.join(root, file);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return full;
};
const packAt = async (root, files) => {
  for (const [file, data] of Object.entries(files)) await put(root, file, data);
  return root;
};
const zipOf = async (...args) => unzipSync(await exportZip(...args));
const text = bytes => strFromU8(bytes);

test('ZIP de pasta ui/ aberta mantém o prefixo e ganha manifest', async t => {
  const temp = await setup(t),
    root = await packAt(path.join(temp, 'ui'), {
      'tela.json': screen,
      'sub/outra.json': '{"namespace":"o"}',
    }),
    entries = await zipOf(root, [], { mount: 'ui' });
  assert.deepEqual(Object.keys(entries).sort(), [
    'manifest.json',
    'ui/_ui_defs.json',
    'ui/sub/outra.json',
    'ui/tela.json',
  ]);
  assert.equal(text(entries['ui/tela.json']), screen);
  assert.equal(JSON.parse(text(entries['manifest.json'])).modules[0].type, 'resources');
});

test('pasta e ZIP saem com o mesmo conteúdo, e o pack de origem não muda', async t => {
  const temp = await setup(t),
    out = path.join(temp, 'out'),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/_ui_defs.json': '{"ui_defs":["ui/tela.json"]}',
      'ui/tela.json': screen,
      'ui/nova.json': '{"namespace":"nova"}',
      'textures/ui/a.png': Buffer.from([1, 2, 3]),
    }),
    file = path.join(root, 'ui', 'tela.json'),
    plan = { changes: [{ path: file, text: screen + '\n' }], title: 'Pack' };
  await fs.mkdir(out);
  const zip = await zipOf(root, plan.changes, plan),
    folder = await exportFolder({ ...plan, sourceRoot: root, parent: out, name: 'Pack' });
  assert.deepEqual(Object.keys(zip).sort(), folder.entries.map(entry => entry.relative).sort());
  for (const entry of folder.entries)
    assert.deepEqual(
      new Uint8Array(await fs.readFile(path.join(folder.path, entry.relative))),
      zip[entry.relative],
    );
  assert.equal(await fs.readFile(file, 'utf8'), screen);
  assert.deepEqual(folder.registered, ['ui/nova.json']);
});

test('catálogo: acrescenta só a UI nova e mantém comentários e formatação', async t => {
  const temp = await setup(t),
    catalog =
      '{\n  // lista do pack\n  "extra": 1,\n  "ui_defs": [\n    "ui/tela.json" // principal\n  ]\n}\n',
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/_ui_defs.json': catalog,
      'ui/tela.json': screen,
      'ui/sub/nova.json': '{"namespace":"nova"}',
      'ui/_global_variables.json': '{"$a":1}',
      'ui/sem_namespace.json': '{"x":{"type":"panel"}}',
    });
  const output = text((await zipOf(root))['ui/_ui_defs.json']);
  assert(output.includes('// lista do pack'));
  assert(output.includes('// principal'));
  assert.equal(output.match(/"ui\/tela\.json"/g).length, 1);
  assert(output.includes('"ui/sub/nova.json"'));
  assert(!output.includes('_global_variables'), 'variáveis globais não são arquivo de UI');
  assert(!output.includes('sem_namespace'), 'sem namespace o arquivo não é registrado');
  await fs.rm(path.join(root, 'ui', 'sub'), { recursive: true });
  await fs.rm(path.join(root, 'ui', 'sem_namespace.json'));
  assert.equal(
    text((await zipOf(root))['ui/_ui_defs.json']),
    catalog,
    'sem UI nova o catálogo sai byte a byte',
  );
});

test('arquivo que sobrescreve caminho vanilla não entra no catálogo; arquivo novo entra', async t => {
  const temp = await setup(t),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/hud_screen.json': '{"namespace":"hud"}',
    }),
    alone = await zipOf(root, [], { vanillaFiles: ['ui/hud_screen.json'] });
  assert.equal(alone['ui/_ui_defs.json'], undefined, 'sem arquivo novo não há catálogo a criar');
  await put(root, 'ui/minha.json', '{"namespace":"minha"}');
  const both = await zipOf(root, [], {
    vanillaFiles: ['UI/HUD_screen.json'],
    uiFiles: ['ui/hud_screen.json'],
  });
  assert.deepEqual(JSON.parse(text(both['ui/_ui_defs.json'])).ui_defs, ['ui/minha.json']);
});

test('caminho já registrado com outra caixa ou barra invertida não se repete', async t => {
  const temp = await setup(t),
    catalog = JSON.stringify({ ui_defs: ['UI\\Tela.json'] }),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/_ui_defs.json': catalog,
      'ui/tela.json': screen,
    });
  assert.equal(text((await zipOf(root))['ui/_ui_defs.json']), catalog);
});

test('BOM em manifest e catálogo não impede exportar, e UTF-16 é lido certo', async t => {
  const temp = await setup(t),
    bom = '﻿',
    utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('{"namespace":"largo"}', 'utf16le')]),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': bom + manifest,
      'ui/_ui_defs.json': bom + '{"ui_defs":["ui/tela.json"]}',
      'ui/tela.json': screen,
      'ui/largo.json': utf16,
    }),
    out = path.join(temp, 'out');
  await fs.mkdir(out);
  const folder = await exportFolder({ sourceRoot: root, parent: out });
  assert.deepEqual(folder.registered, ['ui/largo.json']);
  assert.deepEqual(
    JSON.parse(await fs.readFile(path.join(folder.path, 'ui/_ui_defs.json'), 'utf8')).ui_defs,
    ['ui/tela.json', 'ui/largo.json'],
  );
  assert.deepEqual(await fs.readFile(path.join(folder.path, 'ui/largo.json')), utf16);
});

test('JSON quebrado em ui/ recusa os dois destinos e lista todos os arquivos', async t => {
  const temp = await setup(t),
    out = path.join(temp, 'out'),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/a.json': '{"namespace":',
      'ui/b.json': '[1]',
      'ui/c.json': '{"namespace":"c"}',
    });
  await fs.mkdir(out);
  await assert.rejects(exportZip(root), /ui\/a\.json, ui\/b\.json$/);
  await assert.rejects(exportFolder({ sourceRoot: root, parent: out }), /ui\/a\.json, ui\/b\.json$/);
  assert.deepEqual(await fs.readdir(out), []);
  await assert.rejects(
    exportZip(root, [{ path: path.join(root, 'ui', 'c.json'), text: '{' }]),
    /ui\/a\.json, ui\/b\.json, ui\/c\.json$/,
    'o texto da aba vale mais que o disco',
  );
});

test('manifest que não é de resource pack ou está quebrado recusa o ZIP', async t => {
  const temp = await setup(t),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': JSON.stringify({ modules: [{ type: 'data' }] }),
      'ui/tela.json': screen,
    });
  await assert.rejects(exportZip(root), /não é um resource pack/);
  await put(root, 'manifest.json', '{');
  await assert.rejects(exportZip(root), /JSON inválido em manifest\.json/);
});

test('.bak e .tmp ficam de fora mesmo confirmando, e o nome da pasta mantém letras e números', async t => {
  const temp = await setup(t),
    out = path.join(temp, 'out'),
    root = await packAt(path.join(temp, 'RP'), {
      'manifest.json': manifest,
      'ui/tela.json': screen,
      'ui/tela.json.bak': 'cópia antiga',
      'ui/tela.json.1234.TMP': 'gravação pela metade',
      'textures/ui/ponto_bak': 'arquivo do pack',
      'textures/ui/atmp': 'arquivo do pack',
    });
  await fs.mkdir(out);
  const zip = await zipOf(root, [], { includeOutside: true });
  assert.deepEqual(Object.keys(zip).sort(), [
    'manifest.json',
    'textures/ui/atmp',
    'textures/ui/ponto_bak',
    'ui/_ui_defs.json',
    'ui/tela.json',
  ]);
  const folder = await exportFolder({ sourceRoot: root, parent: out, name: 'Minha Tela ção 2.json' });
  assert.match(path.basename(folder.path), /^Minha Tela ção 2_json-/);
});

test('aba de arquivo apagado do disco ainda sai na exportação', async t => {
  const temp = await setup(t),
    root = await packAt(path.join(temp, 'RP'), { 'manifest.json': manifest, 'ui/tela.json': screen }),
    file = path.join(root, 'ui', 'tela.json');
  await fs.rm(file);
  assert.equal(text((await zipOf(root, [{ path: file, text: screen }]))['ui/tela.json']), screen);
});

test('ciclo em disco: extrair, editar, exportar, reimportar e comparar', async t => {
  const temp = await setup(t),
    png = new Uint8Array([137, 80, 78, 71]),
    original = zipSync({
      'manifest.json': strToU8(manifest),
      'ui/_ui_defs.json': strToU8('{"ui_defs":["ui/tela.json"]}'),
      'ui/tela.json': strToU8(screen),
      'textures/ui/a.png': png,
    }),
    file = path.join(temp, 'pack.mcpack');
  await fs.writeFile(file, original);
  const first = await extractArchive(file, path.join(temp, 'imports')),
    root = first.roots[0],
    edited = screen.replace('comentario', 'comentario editado');
  await put(root, 'ui/tela.json', edited);
  const exported = path.join(temp, 'saida.mcpack');
  await fs.writeFile(exported, await exportZip(root));
  const second = await extractArchive(exported, path.join(temp, 'imports'));
  assert.equal(await fs.readFile(path.join(second.roots[0], 'ui/tela.json'), 'utf8'), edited);
  assert.equal(await fs.readFile(path.join(second.roots[0], 'manifest.json'), 'utf8'), manifest);
  assert.deepEqual(new Uint8Array(await fs.readFile(path.join(second.roots[0], 'textures/ui/a.png'))), png);
  assert.deepEqual(new Uint8Array(await fs.readFile(file)), original);
});

const resourcesOf = (root, files, extra = {}) => {
  const project = { id: root, root, role: 'project', files, ...extra },
    sources = new Map([[root, project]]);
  return {
    project: root,
    sources,
    files,
    globals: {},
    documentSources: new WeakMap(),
    texturePath: () => null,
  };
};
const tab = (options, contextProject) => Object.assign(new Document(options), { contextProject });
// Aba com alteração ainda não salva: é o texto dela que vale, e não o do disco.
const editedTab = (options, contextProject) => Object.assign(tab(options, contextProject), { saved: '' });

test('plano para pasta recusa JSON inválido de outra aba e lista todos', async () => {
  const root = path.join('C:', 'pack'),
    file = name => ({
      path: path.join(root, 'ui', name),
      relative: 'ui/' + name,
      source: root,
      role: 'project',
    }),
    files = [file('tela.json'), file('outra.json'), file('terceira.json')],
    resources = resourcesOf(root, files),
    active = tab(
      { path: files[0].path, name: 'tela.json', text: '{"namespace":"t","main":{"type":"panel"}}' },
      root,
    ),
    broken = editedTab(
      { path: files[1].path, name: 'outra.json', text: '{\n  "namespace": quebrado\n}' },
      root,
    ),
    third = editedTab({ path: files[2].path, name: 'terceira.json', text: '[' }, root),
    registry = new Registry();
  registry.set([active.data]);
  await assert.rejects(folderExportPlan(active, registry, resources, [active, broken, third]), error => {
    assert.match(error.message, /ui\/outra\.json, ui\/terceira\.json$/);
    assert.deepEqual(
      error.exportIssues.map(row => [row.severity, row.message]),
      [
        ['error', 'JSON inválido na linha 2, coluna 16: ui/outra.json'],
        ['error', 'JSON inválido na linha 1, coluna 2: ui/terceira.json'],
      ],
    );
    return true;
  });
  // Aba ativa quebrada também recusa, citando o caminho dentro do pack.
  active.setText('{');
  await assert.rejects(folderExportPlan(active, registry, resources, [active]), /ui\/tela\.json/);
});

test('plano recusa JSON quebrado salvo no disco, e a aba corrigida vale mais que o disco', () => {
  const root = path.join('C:', 'pack'),
    file = { path: path.join(root, 'ui', 'outra.json'), relative: 'ui/outra.json', role: 'project' },
    resources = resourcesOf(root, [file], { texts: [{ path: file.path, text: '{' }] });
  assert.throws(() => projectExportPlan(resources, []), /ui\/outra\.json/);
  const fixed = editedTab({ path: file.path, name: 'outra.json', text: '{"namespace":"o"}' }, root);
  assert.equal(projectExportPlan(resources, [fixed]).changes[0].text, fixed.text);
});

test('texto lido sem o decodificador certo não recusa: o processo principal confere os bytes', () => {
  const root = path.join('C:', 'pack'),
    file = { path: path.join(root, 'ui', 'largo.json'), relative: 'ui/largo.json', role: 'project' },
    resources = resourcesOf(root, [file], { texts: [{ path: file.path, text: '��{\0"\0' }] });
  assert.doesNotThrow(() => projectExportPlan(resources, []));
});

test('fora de ui/ uma lista na raiz é JSON válido, como em texts/languages.json', () => {
  const root = path.join('C:', 'pack'),
    file = {
      path: path.join(root, 'texts', 'languages.json'),
      relative: 'texts/languages.json',
      role: 'project',
    },
    resources = resourcesOf(root, [file]),
    languages = editedTab({ path: file.path, name: 'languages.json', text: '["pt_BR"]' }, root);
  assert.equal(projectExportPlan(resources, [languages]).changes.length, 1);
  languages.setText('["pt_BR"');
  assert.throws(() => projectExportPlan(resources, [languages]), /texts\/languages\.json/);
});

test('plano do pack separa aba do projeto, edição protegida e documento sem arquivo', () => {
  const root = path.join('C:', 'pack'),
    own = { path: path.join(root, 'ui', 'tela.json'), relative: 'ui/tela.json', role: 'project' },
    vanillaFile = {
      path: path.join('C:', 'vanilla', 'ui', 'sub', 'chest.json'),
      relative: 'ui/sub/chest.json',
      role: 'vanilla',
    },
    resources = resourcesOf(root, [own], { label: 'pack.mcpack' });
  resources.sources.set('vanilla', {
    id: 'vanilla',
    root: path.dirname(vanillaFile.path),
    role: 'vanilla',
    files: [vanillaFile],
  });
  const body = '{"namespace":"t","main":{"type":"panel"}}',
    edited = tab({ path: vanillaFile.path, name: 'chest.json', text: body, readOnly: true }, root),
    clean = tab(
      {
        path: path.join('C:', 'vanilla', 'ui', 'limpo.json'),
        name: 'limpo.json',
        text: body,
        readOnly: true,
      },
      root,
    ),
    fresh = tab({ name: 'sem_titulo', text: body }, root),
    training = tab({ name: 'treino.json', text: body }, root),
    foreign = tab({ name: 'outro.json', text: body }, 'outro pack'),
    inside = editedTab({ path: own.path, name: 'tela.json', text: body }, root),
    unindexed = tab(
      { path: path.join(root, 'ui', 'ainda_sem_indice.json'), name: 'ainda_sem_indice.json', text: body },
      root,
    );
  edited.setText(body + ' ');
  for (const document of [fresh, training, foreign]) document.saved = '';
  training.training = true;
  const tabs = [edited, clean, fresh, training, foreign, inside, unindexed],
    plan = projectExportPlan(resources, tabs);
  assert.deepEqual(
    plan.changes.map(row => row.path),
    [inside.path, unindexed.path],
  );
  assert.deepEqual(
    plan.files.map(row => [row.path, row.relative]),
    [
      [edited.path, 'ui/sub/chest.json'],
      [null, 'ui/sem_titulo.json'],
    ],
  );
  assert.deepEqual(plan.tabs, [inside, unindexed, edited, fresh]);
  assert.equal(plan.title, 'pack');
  assert.deepEqual(plan.uiFiles, []);
  assert.deepEqual(plan.warnings, [
    'Edição de referência protegida sai como arquivo do pack: ui/sub/chest.json',
    'Documento ainda sem arquivo entra no pack como: ui/sem_titulo.json',
    'O pack não tem manifest.json: a exportação cria um com identificador novo.',
    'Aba de outro pack fica de fora desta exportação: outro.json',
  ]);
  assert.throws(() => projectExportPlan({ sources: new Map(), project: undefined }, tabs), /Abra um pack/);
  assert.deepEqual(projectExportTabs({ sources: new Map() }, tabs), {
    open: [],
    changes: [],
    additions: [],
  });
});

test('plano para pasta leva a edição de arquivo vanilla, mesmo em aba que não é a ativa', async () => {
  const root = path.join('C:', 'pack'),
    file = { path: path.join(root, 'ui', 'tela.json'), relative: 'ui/tela.json', role: 'project' },
    vanillaFile = {
      path: path.join('C:', 'vanilla', 'ui', 'chest_screen.json'),
      relative: 'ui/chest_screen.json',
      role: 'vanilla',
    },
    resources = resourcesOf(root, [file]),
    body = '{"namespace":"t","main":{"type":"panel"}}',
    active = tab({ path: file.path, name: 'tela.json', text: body }, root),
    edited = tab({ path: vanillaFile.path, name: 'chest_screen.json', text: body, readOnly: true }, root),
    registry = new Registry();
  resources.sources.set('vanilla', { id: 'vanilla', root: 'vanilla', role: 'vanilla', files: [vanillaFile] });
  registry.set([active.data]);
  assert.deepEqual(
    (await folderExportPlan(active, registry, resources, [active, edited])).files.map(row => row.relative),
    ['ui/tela.json'],
  );
  edited.setText(body + ' ');
  const plan = await folderExportPlan(active, registry, resources, [active, edited]);
  assert.deepEqual(plan.files.find(row => row.relative === 'ui/chest_screen.json')?.text, body + ' ');
  assert.deepEqual(plan.external, []);
});

test('biblioteca vanilla aberta como projeto não é pack: a edição sai sozinha e o ZIP pede um pack', async () => {
  const root = path.join('C:', 'biblioteca'),
    chest = {
      path: path.join(root, 'ui', 'chest_screen.json'),
      relative: 'ui/chest_screen.json',
      role: 'vanilla',
    },
    hud = { path: path.join(root, 'ui', 'hud_screen.json'), relative: 'ui/hud_screen.json', role: 'vanilla' },
    resources = resourcesOf(root, [chest, hud]),
    body = '{"namespace":"chest","main":{"type":"panel"}}',
    edited = tab({ path: chest.path, name: 'chest_screen.json', text: body, readOnly: true }, root),
    registry = new Registry();
  registry.set([edited.data]);
  edited.setText(body + ' ');
  assert.equal(openPack(resources), undefined);
  const plan = await folderExportPlan(edited, registry, resources, [edited]);
  assert.equal(plan.project, undefined, 'a pasta da biblioteca não é origem de projeto');
  assert.deepEqual(plan.changes, []);
  assert.deepEqual(plan.files, [{ path: chest.path, relative: 'ui/chest_screen.json', text: body + ' ' }]);
  assert.throws(() => projectExportPlan(resources, [edited]), /Abra um pack/);
  const own = resourcesOf(root, [{ ...chest, role: 'project' }]);
  assert.equal(openPack(own), own.sources.get(root));
});

test('entradas do processo principal e do navegador terminam igual, sem depender de Buffer', () => {
  const encode = value => new TextEncoder().encode(value),
    entries = new Map([
      ['ui/tela.json', { relative: 'ui/tela.json', data: encode(screen) }],
      ['ui/_ui_defs.json', { relative: 'ui/_ui_defs.json', data: encode('{"ui_defs":[]}') }],
    ]),
    summary = finishExportEntries(entries, { title: 'Pack' });
  assert.deepEqual(summary, { registered: ['ui/tela.json'], manifestCreated: true });
  assert.deepEqual(JSON.parse(new TextDecoder().decode(entries.get('ui/_ui_defs.json').data)).ui_defs, [
    'ui/tela.json',
  ]);
  assert.equal(JSON.parse(new TextDecoder().decode(entries.get('manifest.json').data)).header.name, 'Pack');
});

test('uiFiles de fora das entradas continua erro, e exportEntries não grava nada', async t => {
  const temp = await setup(t);
  await assert.rejects(exportEntries({ uiFiles: ['ui/ausente.json'] }), /ausente/);
  assert.deepEqual(await fs.readdir(temp), []);
});

test('navegador: ZIP de pasta ui/ sai com prefixo, manifest, catálogo e aba sem arquivo', async t => {
  const input = {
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
    selected = (name, content) =>
      Object.defineProperty(new File([content], name.split('/').at(-1)), 'webkitRelativePath', {
        value: name,
      }),
    picked = [selected('ui/tela.json', screen), selected('ui/_ui_defs.json', '{"ui_defs":[]}')],
    downloads = [];
  const globals = { document: globalThis.document, createObjectURL: URL.createObjectURL };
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
    source = await studio.folder();
  assert.equal(source.mount, 'ui');
  const name = await studio.exportZip({
    project: source.id,
    changes: [],
    files: [{ path: null, relative: 'ui/sem_titulo.json', text: '{"namespace":"novo"}' }],
    title: 'Pack',
  });
  assert.match(name, /\.zip$/);
  const entries = unzipSync(new Uint8Array(await downloads[0].arrayBuffer()));
  assert.equal(text(entries['ui/tela.json']), screen);
  assert.equal(JSON.parse(text(entries['manifest.json'])).header.name, 'Pack');
  assert.deepEqual(JSON.parse(text(entries['ui/_ui_defs.json'])).ui_defs, [
    'ui/sem_titulo.json',
    'ui/tela.json',
  ]);
});

const english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value);

const planBody = '{"namespace":"t","main":{"type":"panel"}}';
const screenFile = root => ({
  path: path.join(root, 'ui', 'tela.json'),
  relative: 'ui/tela.json',
  source: root,
  role: 'project',
});
const packFiles = root => [
  { path: path.join(root, 'manifest.json'), relative: 'manifest.json', source: root, role: 'project' },
  screenFile(root),
];
const planOf = (active, resources, documents = [active]) => {
  const registry = new Registry();
  registry.set(active.data ? [active.data] : []);
  return folderExportPlan(active, registry, resources, documents);
};

test('com pack aberto, aba de fora não entra no plano e a pasta leva o nome do pack', async () => {
  const root = path.join('C:', 'pack'),
    resources = resourcesOf(root, packFiles(root), { label: 'Meu Pack.mcpack' }),
    welcome = tab({ name: 'bem_vindo.json', text: planBody }, null),
    plan = await planOf(welcome, resources);
  assert.deepEqual(plan.files, []);
  assert.deepEqual(plan.uiFiles, []);
  assert.equal(plan.project, root);
  assert.equal(plan.title, 'Meu Pack');
  assert.deepEqual(plan.warnings, [
    'Aba de fora do pack aberto não entra na exportação. Para levar, salve o arquivo dentro do pack: bem_vindo.json',
  ]);
});

test('arquivo de outra pasta não ganha caminho no pack, nem recusa a exportação', async () => {
  const root = path.join('C:', 'pack'),
    resources = resourcesOf(root, [screenFile(root)]),
    loose = tab({ path: path.join('C:', 'outra', 'avulso.json'), name: 'avulso.json', text: '{' }, root),
    plan = await planOf(loose, resources);
  assert.deepEqual(plan.files, []);
  assert.match(plan.warnings[0], /avulso\.json$/);
});

test('sem pack aberto a aba sai sozinha, como antes', async () => {
  const resources = {
      project: undefined,
      sources: new Map(),
      files: [],
      globals: {},
      documentSources: new WeakMap(),
      texturePath: () => null,
    },
    welcome = tab({ name: 'bem_vindo.json', text: planBody }, null),
    plan = await planOf(welcome, resources);
  assert.deepEqual(
    plan.files.map(row => row.relative),
    ['ui/bem_vindo.json'],
  );
  assert.deepEqual(plan.warnings, []);
  assert.equal(plan.title, 'bem_vindo');
});

test('documento novo do pack continua entrando, com aviso do caminho', async () => {
  const root = path.join('C:', 'pack'),
    resources = resourcesOf(root, packFiles(root)),
    created = tab({ name: 'novo.json', text: planBody }, root);
  created.setText(planBody + ' ');
  const plan = await planOf(created, resources);
  assert.deepEqual(
    plan.files.map(row => row.relative),
    ['ui/novo.json'],
  );
  assert.deepEqual(plan.warnings, ['Documento ainda sem arquivo entra no pack como: ui/novo.json']);
});

test('arquivo do pack fora do índice sai no caminho real, com o prefixo da pasta aberta', async () => {
  const root = path.join('C:', 'pack', 'ui'),
    resources = resourcesOf(root, packFiles(root), { mount: 'ui' }),
    deep = path.join(root, 'sub', 'novo.json'),
    active = tab({ path: deep, name: 'novo.json', text: planBody }, root),
    plan = await planOf(active, resources);
  assert.deepEqual(
    plan.files.map(row => row.relative),
    ['ui/sub/novo.json'],
  );
  assert.deepEqual(plan.uiFiles, ['ui/sub/novo.json']);
  assert.deepEqual(plan.warnings, []);
});

test('arquivo aberto de outro pack usa o caminho que tem lá, sem inventar ui/nome', async () => {
  const root = path.join('C:', 'pack'),
    resources = resourcesOf(root, [screenFile(root)]),
    active = tab({ path: screenFile(root).path, name: 'tela.json', text: planBody }, root),
    other = path.join('C:', 'outro', 'ui', 'sub', 'dep.json'),
    dependency = tab(
      {
        path: other,
        name: 'dep.json',
        text: '{"namespace":"dep","x":{"type":"panel"}}',
        identity: { relative: 'ui/sub/dep.json' },
      },
      root,
    );
  active.setText('{"namespace":"t","main":{"type":"panel","controls":[{"a@dep.x":{}}]}}');
  const registry = new Registry();
  registry.set([active.data, dependency.data]);
  const plan = await folderExportPlan(active, registry, resources, [active, dependency]);
  assert(plan.files.some(row => row.relative === 'ui/sub/dep.json'));
  assert(!plan.files.some(row => row.relative === 'ui/dep.json'));
});

const langTab = (file, text, saved, extra = {}) => ({
  path: file.path,
  name: file.relative.split('/').at(-1),
  text,
  saved,
  dirty: text !== saved,
  ...extra,
});

test('tradução do pack sem salvar sai pelo texto da tela, no ZIP e na pasta', async () => {
  const root = path.join('C:', 'pack'),
    lang = { path: path.join(root, 'texts', 'pt_BR.lang'), relative: 'texts/pt_BR.lang', role: 'project' },
    files = [...packFiles(root), lang],
    resources = resourcesOf(root, files),
    active = tab({ path: files[1].path, name: 'tela.json', text: planBody }, root),
    edited = langTab(lang, 'a=editado\n', 'a=valor\n'),
    project = projectExportPlan(resources, [active, edited]),
    folder = await planOf(active, resources, [active, edited]);
  for (const plan of [project, folder]) {
    assert.deepEqual(
      plan.changes.find(row => row.path === lang.path),
      { path: lang.path, text: 'a=editado\n' },
    );
    assert.deepEqual(plan.warnings, []);
  }
});

test('tradução em JSON de tela não vira JSON: .lang não passa pela recusa de JSON inválido', () => {
  const root = path.join('C:', 'pack'),
    lang = { path: path.join(root, 'texts', 'pt_BR.lang'), relative: 'texts/pt_BR.lang', role: 'project' },
    resources = resourcesOf(root, [...packFiles(root), lang]);
  assert.doesNotThrow(() => projectExportPlan(resources, [langTab(lang, 'isto nao e json', '')]));
});

test('tradução alterada fora do pack fica de fora e o resumo diz como levar', async () => {
  const root = path.join('C:', 'pack'),
    lang = {
      path: path.join('C:', 'vanilla', 'texts', 'pt_BR.lang'),
      relative: 'texts/pt_BR.lang',
      role: 'vanilla',
    },
    resources = resourcesOf(root, packFiles(root)),
    active = tab({ path: screenFile(root).path, name: 'tela.json', text: planBody }, root),
    edited = langTab(lang, 'a=editado\n', 'a=valor\n', { readOnly: true });
  resources.sources.set('vanilla', { id: 'vanilla', root: 'vanilla', role: 'vanilla', files: [lang] });
  const message =
    'Tradução alterada fora do pack não entra na exportação. Para levar, use Criar override no pack em Localização: texts/pt_BR.lang';
  const project = projectExportPlan(resources, [active, edited]);
  assert.deepEqual(project.warnings, [message]);
  assert.equal(project.files.length, 0);
  assert.deepEqual((await planOf(active, resources, [active, edited])).warnings, [message]);
});

test('tradução de fonte extra sai pelo texto da tela na pasta, e só o ZIP avisa', async () => {
  const root = path.join('C:', 'pack'),
    lang = {
      path: path.join('C:', 'extra', 'texts', 'pt_BR.lang'),
      relative: 'texts/pt_BR.lang',
      role: 'extra',
    },
    resources = resourcesOf(root, packFiles(root)),
    active = tab({ path: screenFile(root).path, name: 'tela.json', text: planBody }, root),
    edited = langTab(lang, 'a=editado\n', 'a=valor\n');
  resources.sources.set('extra', { id: 'extra', root: 'extra', role: 'extra', files: [lang] });
  resources.files = [...resources.files, lang];
  const folder = await planOf(active, resources, [active, edited]);
  assert.equal(folder.files.find(row => row.path === lang.path)?.text, 'a=editado\n');
  assert.deepEqual(folder.warnings, []);
  assert.match(projectExportPlan(resources, [active, edited]).warnings[0], /texts\/pt_BR\.lang$/);
});

test('manifest de BP com BOM e comentário é recusado com a explicação do pack errado', async () => {
  const root = path.join('C:', 'pack'),
    files = packFiles(root),
    text = '﻿// comportamento\n' + manifest.replace('"resources"', '"data"'),
    resources = resourcesOf(root, files, { texts: [{ path: files[0].path, text }] }),
    active = tab({ path: files[1].path, name: 'tela.json', text: planBody }, root);
  await assert.rejects(planOf(active, resources), /não declara um módulo Resource Pack/);
});

// O pacote final recusa manifest sem módulo resources (ensureManifest). A revisão não pode prometer a
// exportação e o erro aparecer só depois de Continuar: os dois planos recusam antes, com o mesmo motivo.
test('manifest sem modules é recusado já no plano, antes da revisão', async () => {
  const root = path.join('C:', 'pack'),
    files = packFiles(root),
    text = JSON.stringify({ header: { name: 'Test pack' } }),
    resources = resourcesOf(root, files, { texts: [{ path: files[0].path, text }] }),
    active = tab({ path: files[1].path, name: 'tela.json', text: planBody }, root);
  await assert.rejects(planOf(active, resources), /não declara um módulo Resource Pack/);
  assert.throws(() => projectExportPlan(resources, [active]), /não declara um módulo Resource Pack/);
  const entries = new Map([['manifest.json', { relative: 'manifest.json', data: strToU8(text) }]]);
  assert.throws(() => finishExportEntries(entries, { title: 'Pack' }), /não é um resource pack/);
});

test('aviso de tradução fora do pack tem versão em inglês', () => {
  assert.equal(
    english(
      'Tradução alterada fora do pack não entra na exportação. Para levar, use Criar override no pack em Localização: texts/pt_BR.lang',
    ),
    'A translation edited outside the pack stays out of the export. To include it, use Create pack override in Localization: texts/pt_BR.lang',
  );
});

test('avisos do plano de exportação têm versão em inglês', () => {
  assert.equal(
    english(
      'Aba de fora do pack aberto não entra na exportação. Para levar, salve o arquivo dentro do pack: a.json',
    ),
    'A tab from outside the open pack stays out of the export. To include it, save the file inside the pack: a.json',
  );
  assert.equal(
    english('UI nova fora de ui/_ui_defs.json. Exportar o pack registra na cópia exportada: ui/a.json'),
    'New UI missing from ui/_ui_defs.json. Exporting the pack registers it in the exported copy: ui/a.json',
  );
  assert.equal(
    english('Documento ainda sem arquivo entra no pack como: ui/a.json'),
    'Document without a file enters the pack as: ui/a.json',
  );
  assert.equal(
    english('O pack não tem manifest.json: a exportação cria um com identificador novo.'),
    'The pack has no manifest.json: the export creates one with a new identifier.',
  );
  assert.equal(
    english('Edição de referência protegida sai como arquivo do pack: ui/a.json'),
    'Edit to a protected reference is exported as a pack file: ui/a.json',
  );
});

test('aba de outro pack com alteração fica de fora e o resumo diz qual', async () => {
  const root = 'C:/pack',
    project = { id: root, root, role: 'project', files: packFiles(root), texts: [] },
    resources = {
      project: root,
      sources: new Map([[root, project]]),
      files: project.files,
      globals: {},
      documentSources: new WeakMap(),
      texturePath: () => null,
    },
    own = new Document({ path: screenFile(root).path, name: 'tela.json', text: planBody }),
    other = new Document({ path: 'C:/outro/ui/tela.json', name: 'tela.json', text: planBody });
  own.contextProject = root;
  own.setText(planBody + '  ');
  other.contextProject = 'C:/outro';
  other.setText(planBody + ' ');
  const zip = projectExportPlan(resources, [own, other]);
  assert.match(zip.warnings.join(), /Aba de outro pack fica de fora desta exportação: tela\.json/);
  assert.deepEqual(
    zip.changes.map(row => row.path),
    [own.path],
  );
  const folder = await planOf(own, resources, [own, other]);
  assert.match(folder.warnings.join(), /Aba de outro pack fica de fora desta exportação: tela\.json/);
  assert(!folder.changes.some(row => row.path === other.path));
});

test('falha ao gravar o ZIP tem versão em inglês', () => {
  assert.equal(
    english(
      'A exportação não foi gravada e o destino ficou como estava. Confira se há espaço em disco e se o arquivo não está aberto em outro programa: C:/a.zip',
    ),
    'The export was not written and the destination was left as it was. Check the free disk space and that the file is not open in another program: C:/a.zip',
  );
});

test('pasta do pack apagada tem versão em inglês', () => {
  assert.equal(
    english('A pasta do pack não foi encontrada. Abra o pack de novo: C:/RP'),
    'The pack folder was not found. Open the pack again: C:/RP',
  );
});

test('recusa por JSON inválido tem versão em inglês', () => {
  assert.equal(
    english('JSON inválido na linha 2, coluna 16: ui/a.json'),
    'Invalid JSON at line 2, column 16: ui/a.json',
  );
  assert.equal(
    english('JSON inválido. Corrija antes de exportar: ui/a.json'),
    'Invalid JSON. Fix it before exporting: ui/a.json',
  );
});

test('avisos de troca de projeto têm versão em inglês', () => {
  assert.equal(
    english('Aba de outro pack fica de fora desta exportação: tela.json'),
    'A tab from another pack stays out of this export: tela.json',
  );
  assert.equal(
    english('Projeto ativo: Pack A. Cada aba usa o pack dela.'),
    'Active project: Pack A. Each tab uses its own pack.',
  );
  assert.equal(
    english('Projeto ativo agora: Pack A. As abas do outro pack continuam abertas.'),
    "Active project is now: Pack A. The other pack's tabs stay open.",
  );
  assert.equal(english('Projeto ativo agora: Pack A.'), 'Active project is now: Pack A.');
});

test('recusa de vanilla sem edição tem versão em inglês', () => {
  assert.equal(
    english(
      'Arquivo vanilla sem edição fica de fora, porque o jogo já tem esse arquivo. Edite antes de exportar: ui/a.json',
    ),
    'An unedited vanilla file stays out because the game already has it. Edit it before exporting: ui/a.json',
  );
});

test('explicação do pack importado tem versão em inglês e substitui o pedido de salvar', () => {
  const page = fsSync.readFileSync(new URL('../index.html', import.meta.url), 'utf8'),
    paragraph = page.match(/<p>(O ZIP ou MCPACK[^<]+)<\/p>/)[1];
  assert.notEqual(english(paragraph), paragraph);
  assert.doesNotMatch(page, /Salve estes arquivos/);
});
