// Bordas da exportação achadas na revisão: quem vale entre a aba e o disco, o que entra no catálogo e como
// a pasta aberta vira pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strFromU8, unzipSync } from 'fflate';
import { Document, Registry } from '../src/model.js';
import { folderExportPlan, projectExportPlan } from '../src/folder-export-plan.js';
import { isPackFile } from '../export-entries.mjs';
import { createBrowserStudio } from '../src/browser-platform.js';
import { InterfaceLanguage } from '../src/i18n.js';

const require = createRequire(import.meta.url),
  { exportEntries } = require('../folder-export.cjs'),
  { exportZip } = require('../archive.cjs'),
  { folderMount } = require('../pack-json.cjs');

const manifest = JSON.stringify({
  format_version: 2,
  header: { name: 'Pack', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
  modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
});
const setup = async t => {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-export-revisao-')));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }));
  return temp;
};
const put = async (root, relative, data) => {
  const file = path.join(root, ...relative.split('/'));
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return file;
};
// O que os recursos guardam depois de reler o pack, com o texto como o aplicativo lê.
async function indexed(root, relatives) {
  const files = relatives.map(relative => ({
    path: path.join(root, ...relative.split('/')),
    relative,
    source: root,
    role: 'project',
  }));
  const project = {
    id: root,
    root,
    role: 'project',
    files,
    texts: await Promise.all(
      files.map(async file => ({ path: file.path, text: await fs.readFile(file.path, 'utf8') })),
    ),
  };
  return {
    project: root,
    sources: new Map([[root, project]]),
    files,
    globals: {},
    documentSources: new WeakMap(),
    texturePath: () => null,
  };
}
const openTab = (file, text, root) =>
  Object.assign(new Document({ path: file, name: path.basename(file), text }), { contextProject: root });
const registryOf = tab => {
  const registry = new Registry();
  registry.set([tab.data]);
  return registry;
};

test('pasta com nome de subpasta de pack só é subpasta quando não tem manifest', async t => {
  const temp = await setup(t),
    pack = path.join(temp, 'UI'),
    inside = path.join(temp, 'outro', 'textures'),
    broken = path.join(temp, 'texts'),
    site = path.join(temp, 'quebrado', 'ui');
  await put(pack, 'manifest.json', manifest);
  await put(inside, 'ui/foo.png', 'x');
  await put(broken, 'manifest.json', '{ "header": ');
  await put(site, 'manifest.json', '{"name":"um site"}');
  assert.equal(await folderMount(pack), '', 'pack cuja pasta se chama UI é o pack inteiro');
  assert.equal(await folderMount(broken), '', 'manifest quebrado também é de pack');
  assert.equal(await folderMount(inside), 'textures');
  assert.equal(await folderMount(site), 'ui', 'manifest que não é de pack não muda nada');
  assert.equal(await folderMount(path.join(temp, 'outro')), '');
});

test('navegador: pasta chamada UI com manifest é o pack inteiro', async t => {
  const selected = (name, content) =>
      Object.defineProperty(new File([content], name.split('/').at(-1)), 'webkitRelativePath', {
        value: name,
      }),
    picks = [
      [selected('UI/manifest.json', manifest), selected('UI/ui/tela.json', '{"namespace":"t"}')],
      [selected('ui/tela.json', '{"namespace":"t"}')],
    ],
    input = {
      files: [],
      addEventListener(name, callback) {
        if (name === 'change') this.change = callback;
      },
      click() {
        this.files = picks.shift();
        this.change();
      },
      remove() {},
    },
    previous = globalThis.document;
  globalThis.document = { createElement: () => input, body: { append() {} } };
  globalThis.window = { addEventListener() {} };
  t.after(() => {
    globalThis.document = previous;
    delete globalThis.window;
  });
  const studio = createBrowserStudio(),
    pack = await studio.folder(),
    part = await studio.folder();
  assert.equal(pack.mount, '');
  assert.deepEqual(pack.files.map(file => file.relative).sort(), ['manifest.json', 'ui/tela.json']);
  assert.equal(part.mount, 'ui', 'a pasta ui/ de um pack continua sendo só essa parte');
});

test('catálogo registra só UI com namespace: arquivo de ligação e override ficam de fora', async t => {
  const root = path.join(await setup(t), 'RP');
  await put(root, 'manifest.json', manifest);
  await put(root, 'ui/_ui_defs.json', '{"ui_defs":["ui/minha.json"]}');
  await put(root, 'ui/minha.json', '{"namespace":"minha","main":{"type":"panel"}}');
  await put(root, 'ui/nova.json', '{"namespace":"nova","main":{"type":"panel"}}');
  await put(root, 'ui/hud_screen.json', '{"root_panel":{"modifications":[]}}');
  const { entries, registered } = await exportEntries({
    sourceRoot: root,
    uiFiles: ['ui/hud_screen.json', 'ui/nova.json'],
  });
  assert.deepEqual(registered, ['ui/nova.json']);
  assert.deepEqual(JSON.parse(Buffer.from(entries.get('ui/_ui_defs.json').data).toString()).ui_defs, [
    'ui/minha.json',
    'ui/nova.json',
  ]);
  await assert.rejects(
    exportEntries({ sourceRoot: root, uiFiles: ['ui/nao_existe.json'] }),
    /Definição UI ausente na exportação: ui\/nao_existe\.json/,
  );
});

test('pasta oculta de ferramenta fica de fora, mesmo com arquivo de tipo de pack', async t => {
  const root = path.join(await setup(t), 'RP');
  await put(root, 'manifest.json', manifest);
  await put(root, 'ui/tela.json', '{"namespace":"tela"}');
  await put(root, '.vscode/settings.json', '{"chave":"pessoal"}');
  const { entries, outside } = await exportEntries({ sourceRoot: root });
  assert.deepEqual(outside, ['.vscode/settings.json']);
  assert.equal(entries.has('.vscode/settings.json'), false);
  const confirmed = await exportEntries({ sourceRoot: root, includeOutside: true });
  assert(confirmed.entries.has('.vscode/settings.json'), 'a caixa Incluir mesmo assim continua levando');
  assert.equal(isPackFile('.vscode/settings.json'), false);
  assert.equal(isPackFile('ui/tela.json'), true);
});

test('aba sem edição não sobrepõe o que mudou no disco, no ZIP nem na pasta', async t => {
  const root = path.join(await setup(t), 'RP'),
    before = '{"namespace":"tela","main":{"type":"panel"}}',
    after = '{"namespace":"tela","main":{"type":"panel","alpha":0.5}}';
  await put(root, 'manifest.json', manifest);
  const file = await put(root, 'ui/tela.json', after),
    resources = await indexed(root, ['manifest.json', 'ui/tela.json']),
    tab = openTab(file, before, root),
    zip = projectExportPlan(resources, [tab]);
  assert.deepEqual(zip.changes, []);
  assert.deepEqual(zip.tabs, [tab], 'a aba continua na auditoria do resumo');
  const entries = unzipSync(await exportZip(root, zip.changes, zip));
  assert.equal(strFromU8(entries['ui/tela.json']), after);

  const folder = await folderExportPlan(tab, registryOf(tab), resources, [tab]),
    exported = await exportEntries({ ...folder, sourceRoot: root });
  assert.equal(Buffer.from(exported.entries.get('ui/tela.json').data).toString(), after);
});

test('aba com edição continua valendo no ZIP e na pasta', async t => {
  const root = path.join(await setup(t), 'RP'),
    text = '{"namespace":"tela","main":{"type":"panel"}}';
  await put(root, 'manifest.json', manifest);
  const file = await put(root, 'ui/tela.json', text),
    resources = await indexed(root, ['manifest.json', 'ui/tela.json']),
    tab = openTab(file, text, root),
    edited = '{"namespace":"tela","main":{"type":"panel","alpha":0.5}}';
  tab.setText(edited);
  const zip = projectExportPlan(resources, [tab]),
    entries = unzipSync(await exportZip(root, zip.changes, zip));
  assert.equal(strFromU8(entries['ui/tela.json']), edited);
  const folder = await folderExportPlan(tab, registryOf(tab), resources, [tab]),
    exported = await exportEntries({ ...folder, sourceRoot: root });
  assert.equal(Buffer.from(exported.entries.get('ui/tela.json').data).toString(), edited);
});

test('arquivo que não é UTF-8 sai com os bytes dele, mesmo com a aba aberta', async t => {
  const root = path.join(await setup(t), 'RP'),
    bytes = Buffer.from('{"namespace":"latin","main":{"text":"ação"}}', 'latin1');
  await put(root, 'manifest.json', manifest);
  const file = await put(root, 'ui/latin.json', bytes),
    resources = await indexed(root, ['manifest.json', 'ui/latin.json']),
    tab = openTab(file, bytes.toString('utf8'), root),
    zip = projectExportPlan(resources, [tab]),
    entries = unzipSync(await exportZip(root, zip.changes, zip));
  assert.deepEqual(Buffer.from(entries['ui/latin.json']), bytes);
  const folder = await folderExportPlan(tab, registryOf(tab), resources, [tab]),
    exported = await exportEntries({ ...folder, sourceRoot: root });
  assert.deepEqual(Buffer.from(exported.entries.get('ui/latin.json').data), bytes);
});

test('JSON corrigido fora do aplicativo não é recusado por causa da aba sem edição', async t => {
  const root = path.join(await setup(t), 'RP');
  await put(root, 'manifest.json', manifest);
  const file = await put(root, 'ui/outra.json', '{"namespace":"outra"}'),
    resources = await indexed(root, ['manifest.json', 'ui/outra.json']),
    stale = openTab(file, '{"namespace":"outra",', root);
  assert.deepEqual(projectExportPlan(resources, [stale]).changes, []);
  await put(root, 'ui/outra.json', '{"namespace":"outra",');
  const broken = await indexed(root, ['manifest.json', 'ui/outra.json']);
  assert.throws(() => projectExportPlan(broken, [stale]), /ui\/outra\.json/, 'quebrado no disco recusa');
});

test('aba de arquivo apagado sai pelo texto dela, com ou sem edição', async t => {
  const root = path.join(await setup(t), 'RP');
  await put(root, 'manifest.json', manifest);
  await put(root, 'ui/tela.json', '{"namespace":"tela"}');
  const resources = await indexed(root, ['manifest.json', 'ui/tela.json']),
    gone = path.join(root, 'ui', 'sub', 'apagado.json'),
    text = '{"namespace":"apagado","main":{"type":"panel"}}',
    tab = openTab(gone, text, root),
    zip = projectExportPlan(resources, [tab]);
  assert.deepEqual(
    zip.changes.map(row => row.path),
    [gone],
  );
  const entries = unzipSync(await exportZip(root, zip.changes, zip));
  assert.equal(strFromU8(entries['ui/sub/apagado.json']), text);
  const folder = await folderExportPlan(tab, registryOf(tab), resources, [tab]),
    exported = await exportEntries({ ...folder, sourceRoot: root });
  assert.equal(Buffer.from(exported.entries.get('ui/sub/apagado.json').data).toString(), text);
});

test('arquivo sem edição apagado do disco, sem pack aberto: a recusa diz qual e o que fazer', async t => {
  const temp = await setup(t),
    file = path.join(temp, 'solto.json'),
    text = '{"namespace":"solto","main":{"type":"panel"}}',
    tab = Object.assign(new Document({ path: file, name: 'solto.json', text }), { contextProject: null }),
    resources = {
      sources: new Map(),
      files: [],
      globals: {},
      documentSources: new WeakMap(),
      texturePath: () => null,
    },
    plan = await folderExportPlan(tab, registryOf(tab), resources, [tab]);
  await assert.rejects(exportEntries(plan), error => {
    assert.equal(
      error.message,
      'Arquivo não encontrado: ui/solto.json. Ele foi apagado ou movido depois de aberto. Confira o arquivo e exporte de novo.',
    );
    return true;
  });
  assert.equal(
    InterfaceLanguage.prototype.t.call(
      { locale: 'en-US' },
      'Arquivo não encontrado: ui/solto.json. Ele foi apagado ou movido depois de aberto. Confira o arquivo e exporte de novo.',
    ),
    'File not found: ui/solto.json. It was deleted or moved after being opened. Check the file and export again.',
  );
});

test('tradução de fora do pack: o aviso cita o arquivo sem inventar caminho no pack', async t => {
  const root = path.join(await setup(t), 'RP');
  await put(root, 'manifest.json', manifest);
  const resources = await indexed(root, ['manifest.json']),
    plan = projectExportPlan(resources, [
      { path: 'C:/solta/pt_BR.lang', name: 'pt_BR.lang', text: 'a=b', dirty: true },
    ]);
  assert.match(plan.warnings.join(), /Tradução alterada fora do pack.*: pt_BR\.lang$/);
  assert.doesNotMatch(plan.warnings.join(), /ui\/pt_BR/);
});

test('letra que muda de tamanho em minúscula não corta o caminho no pack', async t => {
  const root = path.join(await setup(t), 'İstanbul');
  await put(root, 'manifest.json', manifest);
  const resources = await indexed(root, ['manifest.json']),
    gone = path.join(root, 'ui', 'apagado.json'),
    tab = openTab(gone, '{"namespace":"apagado","main":{"type":"panel"}}', root),
    plan = await folderExportPlan(tab, registryOf(tab), resources, [tab]);
  assert.deepEqual(
    plan.files.map(row => row.relative),
    ['ui/apagado.json'],
  );
});
