// Bordas da exportação e da importação: aba de fora do pack, BOM, tradução sem salvar, falso aviso de
// definição, arquivo interno inválido, cópias guardadas e JSON quebrado no pack. O nome do cenário
// filtra pela linha de comando.
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { catalogText, manifestText, screenText, withApp, writePack } from './export-flow-helpers.js';

const { extractArchive } = createRequire(import.meta.url)('../archive.cjs');
const only = new RegExp(process.argv[2] || '.');
const scenario = async (name, run, prepare) => {
  if (!only.test(name)) return;
  await withApp('studio-export-bordas-', run, prepare);
  console.log('PASS ' + name);
};
const text = bytes => Buffer.from(bytes).toString('utf8');
const exists = file =>
  fs.stat(file).then(
    () => true,
    () => false,
  );
const walk = async (dir, base = dir) =>
  (
    await Promise.all(
      (await fs.readdir(dir, { withFileTypes: true })).map(entry =>
        entry.isDirectory()
          ? walk(path.join(dir, entry.name), base)
          : [path.relative(base, path.join(dir, entry.name)).replaceAll('\\', '/')],
      ),
    )
  ).flat();
const clickButton = (t, label) =>
  t.p.evaluate(label => {
    const target = [...document.querySelectorAll('button')].find(button =>
      [button.textContent, button.title].some(value => value?.includes(label)),
    );
    if (!target) throw Error('Botão não encontrado: ' + label);
    target.click();
  }, label);
const issueListed = (t, name, expected = true) =>
  t.p.waitForFunction(
    ([name, expected]) =>
      [...document.querySelectorAll('#issues button')].some(row => row.textContent.includes(name)) ===
      expected,
    [name, expected],
    { timeout: 30000 },
  );

await scenario('aba bem_vindo com pack aberto fica de fora e o resumo diz por quê', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await t.openFolder(root);
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().name), 'bem_vindo.json');
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /bem_vindo\.json/, 'o resumo cita a aba que ficou de fora');
  const files = await walk(result.folder);
  assert(!files.includes('ui/bem_vindo.json'), 'a aba de boas-vindas não entra no pack');
  assert(files.includes('ui/tela.json') && files.includes('ui/outra.json'));
  const catalog = await fs.readFile(path.join(result.folder, 'ui', '_ui_defs.json'), 'utf8');
  assert(!catalog.includes('bem_vindo'));
  assert(catalog.includes('ui/tela.json'));
  assert.match(path.basename(result.folder), /^RP-/, 'a pasta leva o nome do pack, não o da aba');
});

await scenario('arquivo novo em subpasta sai uma vez, no caminho certo', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await fs.mkdir(path.join(root, 'ui', 'sub'));
  await t.openFolder(root);
  await t.p.locator('#new').click();
  await t.stubSave(path.join(root, 'ui', 'sub', 'novo.json'));
  await t.p.locator('#canvas').focus();
  await t.ctrlS();
  await t.waitSaved('novo.json');
  await t.p.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Salvo em'));
  await t.p.evaluate(() => {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  });
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  const files = await walk(result.folder);
  assert.deepEqual(
    files.filter(file => file.endsWith('novo.json')),
    ['ui/sub/novo.json'],
  );
  const catalog = await fs.readFile(path.join(result.folder, 'ui', '_ui_defs.json'), 'utf8');
  assert(catalog.includes('ui/sub/novo.json'));
  assert(!catalog.includes('"ui/novo.json"'));
});

await scenario('aba de arquivo apagado em subpasta não muda de caminho', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  const file = path.join(root, 'ui', 'sub', 'tela2.json');
  await fs.mkdir(path.dirname(file));
  await fs.writeFile(file, '{"namespace":"tela2","x":{"type":"panel"}}');
  await t.openFolder(root);
  await t.p.locator('button.addon-file-row[aria-label="sub"]').click();
  await t.openFile('ui/sub/tela2.json');
  await fs.rm(file);
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  assert.deepEqual(
    (await walk(result.folder)).filter(name => name.endsWith('tela2.json')),
    ['ui/sub/tela2.json'],
  );
});

await scenario('arquivo solto de fora do pack não ganha caminho inventado', async t => {
  const root = path.join(t.temp, 'RP'),
    loose = path.join(t.temp, 'solto', 'avulso.json');
  await writePack(root);
  await fs.mkdir(path.dirname(loose));
  await fs.writeFile(loose, '{"namespace":"avulso","x":{"type":"panel"}}');
  await t.openFolder(root);
  await t.stubOpen(loose);
  await t.p.locator('#open').click();
  await t.p.waitForFunction(() => window.studioTest.getDocument().name === 'avulso.json', null, {
    timeout: 60000,
  });
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /avulso\.json/);
  assert(!(await walk(result.folder)).includes('ui/avulso.json'));
});

await scenario('BOM em manifest e catálogo: pack reconhecido, exportado e registrado', async t => {
  const root = path.join(t.temp, 'RP'),
    catalog = path.join(root, 'ui', '_ui_defs.json');
  await writePack(root);
  await fs.writeFile(path.join(root, 'manifest.json'), '﻿' + manifestText);
  await fs.writeFile(catalog, '﻿' + catalogText);
  await t.openFolder(root);
  await t.openFile('ui/tela.json');
  const pack = await t.p.evaluate(
    async file => (await window.studio.read(file)).identity.pack?.name,
    path.join(root, 'ui', 'tela.json'),
  );
  assert.equal(pack, 'Pack de teste', 'o manifest com BOM identifica o pack');

  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  assert.equal(result.folders.length, 1);
  const exported = await fs.readFile(path.join(result.folder, 'ui', '_ui_defs.json'), 'utf8');
  assert(exported.includes('ui/tela.json') && exported.includes('ui/outra.json'));

  await clickButton(t, 'Registro de arquivos JSON UI');
  await clickButton(t, 'Registrar arquivos listados');
  await t.p.waitForFunction(() => !document.querySelector('dialog.studio-tool[open]'), null, {
    timeout: 30000,
  });
  const registered = await fs.readFile(catalog);
  assert(text(registered).includes('ui/outra.json'), 'o registro aceita o catálogo com BOM');
  assert(text(registered).includes('// lista do pack'), 'comentário do catálogo continua');
});

await scenario('tradução sem salvar entra no ZIP e na pasta, e Salvar todos grava', async t => {
  const root = path.join(t.temp, 'RP'),
    lang = path.join(root, 'texts', 'pt_BR.lang');
  await writePack(root);
  await fs.mkdir(path.dirname(lang));
  await fs.writeFile(lang, 'chave=valor\n');
  await t.openFolder(root);
  await t.p.locator('button.addon-file-row[aria-label="texts"]').click();
  await t.p.locator('button.addon-file-row[aria-label="texts/pt_BR.lang"]').click();
  await t.p.locator('.lang-code .cm-content').click();
  await t.p.keyboard.press('Control+End');
  await t.p.keyboard.insertText('nova=editada\n');
  await t.p.waitForFunction(() => window.studioTest.localization.dirty, null, { timeout: 30000 });
  await t.p.locator('.localization-studio').getByRole('button', { name: 'Fechar', exact: true }).click();

  const zip = path.join(t.temp, 'lang.zip'),
    packed = await t.exportZip(zip);
  assert.equal(packed.blocked, false, packed.text);
  assert.equal(text((await t.zipEntries(zip))['texts/pt_BR.lang']), 'chave=valor\nnova=editada\n');
  const folder = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(folder.blocked, false, folder.text);
  assert.equal(
    await fs.readFile(path.join(folder.folder, 'texts', 'pt_BR.lang'), 'utf8'),
    'chave=valor\nnova=editada\n',
  );
  assert.equal(await fs.readFile(lang, 'utf8'), 'chave=valor\n', 'exportar não grava no pack');

  await t.menu('saveall');
  await t.p.waitForFunction(() => !window.studioTest.localization.dirty, null, { timeout: 30000 });
  assert.equal(await fs.readFile(lang, 'utf8'), 'chave=valor\nnova=editada\n');
});

await scenario('Action Form recém-criado não mostra falso aviso de definição', async t => {
  await clickButton(t, 'Action Form por título');
  const dialog = t.p.locator('dialog.action-form-preset');
  await dialog.locator('input').nth(0).fill('Loja Principal');
  await dialog.locator('input').nth(1).fill('loja_principal');
  await clickButton(t, 'Criar conjunto de formulários');
  await t.p.waitForFunction(() => window.studioTest.getDocument()?.formBundle, null, { timeout: 60000 });
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  // Sem base vanilla no perfil de teste, common_buttons segue sem definição, e esse aviso é verdadeiro.
  assert.doesNotMatch(result.text, /Definição não resolvida: (?:button|toggle|slider)\./);
  assert((await walk(result.folder)).includes('ui/loja_principal.json'));
});

await scenario('ZIP com arquivo interno inválido importa e avisa', async t => {
  const file = path.join(t.temp, 'com_zip_ruim.zip');
  await fs.writeFile(
    file,
    zipSync({
      'manifest.json': strToU8(manifestText),
      'ui/tela.json': strToU8(screenText),
      'extras/backup.zip': strToU8('nao sou zip'),
    }),
  );
  const imported = await t.importArchive(file);
  assert.equal(imported.role, 'archive');
  await t.p.waitForFunction(() => /extras\/backup\.zip/.test(document.getElementById('toast').textContent));
  assert.equal(await fs.readFile(path.join(imported.root, 'extras', 'backup.zip'), 'utf8'), 'nao sou zip');
  await issueListed(t, 'extras/backup.zip');
  const reindexed = await t.p.evaluate(() => window.studio.reindexProject(window.studioTest.assets.project));
  assert.deepEqual(reindexed.warnings, ['extras/backup.zip'], 'o aviso sobrevive à reindexação');
});

await scenario('ZIP com prefixo ./ importa com os caminhos normais', async t => {
  const file = path.join(t.temp, 'ponto.zip');
  await fs.writeFile(
    file,
    zipSync({ './manifest.json': strToU8(manifestText), './ui/tela.json': strToU8(screenText) }),
  );
  const imported = await t.importArchive(file),
    files = await t.p.evaluate(() => {
      const assets = window.studioTest.assets;
      return assets.sources.get(assets.project).files.map(row => row.relative);
    });
  assert.equal(imported.role, 'archive');
  assert.deepEqual(files.sort(), ['manifest.json', 'ui/tela.json']);
});

const packFile = async t => {
  const file = path.join(t.temp, 'pack.mcpack');
  await fs.writeFile(
    file,
    zipSync({ 'manifest.json': strToU8(manifestText), 'ui/tela.json': strToU8(screenText) }),
  );
  return file;
};
const copies = async t =>
  (await fs.readdir(path.join(t.temp, 'profile', 'imports'), { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

await scenario('importar três vezes o mesmo arquivo deixa uma cópia', async t => {
  const file = await packFile(t);
  await t.importArchive(file);
  await t.importAgain(file);
  await t.importAgain(file);
  assert.equal((await copies(t)).length, 1);
});

await scenario('cópia com alteração: reimportar pergunta e nada se perde', async t => {
  const file = await packFile(t),
    imported = await t.importArchive(file),
    edited = path.join(imported.root, 'ui', 'tela.json');
  await t.openFile('ui/tela.json');
  await t.typeAfter('comentario da tela', ' editado');
  await t.ctrlS();
  await t.waitSaved('tela.json');

  // Continuar: mesma cópia, com a edição.
  await t.stubBox(0);
  await t.importAgain(file);
  assert.match((await t.boxes())[0].message, /alterações/);
  assert.deepEqual(await copies(t), [path.basename(imported.root)]);
  assert(
    await t.p.evaluate(() => {
      const assets = window.studioTest.assets;
      return assets.sources.get(assets.project).texts.some(row => row.text.includes('editado'));
    }),
  );

  // Começar do original: cópia nova e limpa; a alterada continua guardada.
  await t.stubBox(1);
  await t.importAgain(file);
  const root = await t.p.evaluate(() => window.studioTest.assets.root);
  assert.notEqual(root, imported.root);
  assert.equal(await fs.readFile(path.join(root, 'ui', 'tela.json'), 'utf8'), screenText);
  assert((await fs.readFile(edited, 'utf8')).includes('editado'));
  assert.equal((await copies(t)).length, 2);

  // Cancelar: nada muda.
  await t.stubBox(2);
  await t.stubOpen(file);
  await t.menu('archive');
  await t.p.waitForFunction(() => !document.getElementById('archive').disabled);
  assert.equal(await t.p.evaluate(() => window.studioTest.assets.root), root);
  assert.equal((await copies(t)).length, 2);
});

const startup = {};
await scenario(
  'ao iniciar, limpa só a cópia sem alteração e sem uso',
  async t => {
    const imports = path.join(t.temp, 'profile', 'imports');
    for (let i = 0; i < 100 && (await exists(path.join(imports, startup.expired))); i++)
      await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(await exists(path.join(imports, startup.expired)), false, 'cópia sem uso foi apagada');
    assert.equal(await exists(path.join(imports, startup.expired + '.json')), false);
    assert(await exists(path.join(imports, startup.changed, 'ui', 'tela.json')), 'cópia alterada fica');
    assert(await exists(path.join(imports, startup.current, 'ui', 'tela.json')), 'cópia recente fica');
    assert(await exists(path.join(imports, startup.listed, 'ui', 'tela.json')), 'cópia nos recentes fica');
    assert(await exists(path.join(imports, 'pack-AbC123', 'ui', 'antigo.json')), 'cópia antiga fica');
  },
  async profile => {
    const imports = path.join(profile, 'imports'),
      archive = async (name, value) => {
        const file = path.join(profile, name);
        await fs.writeFile(
          file,
          zipSync({ 'manifest.json': strToU8(manifestText), 'ui/tela.json': strToU8(value) }),
        );
        return path.basename((await extractArchive(file, imports)).dest);
      },
      age = async name => {
        const record = path.join(imports, name + '.json'),
          row = JSON.parse(await fs.readFile(record, 'utf8'));
        await fs.writeFile(record, JSON.stringify({ ...row, opened: '2020-01-01T00:00:00.000Z' }));
      };
    await fs.mkdir(path.join(imports, 'pack-AbC123', 'ui'), { recursive: true });
    await fs.writeFile(path.join(imports, 'pack-AbC123', 'ui', 'antigo.json'), '{}');
    startup.expired = await archive('a.mcpack', '{"a":1}');
    startup.changed = await archive('b.mcpack', '{"b":1}');
    startup.current = await archive('c.mcpack', '{"c":1}');
    startup.listed = await archive('d.mcpack', '{"d":1}');
    await age(startup.expired);
    await age(startup.changed);
    await age(startup.listed);
    await fs.writeFile(path.join(imports, startup.changed, 'ui', 'tela.json'), '{"b":2}');
    await fs.writeFile(
      path.join(profile, 'recent-files.json'),
      JSON.stringify([
        {
          path: path.join(imports, startup.listed, 'ui', 'tela.json'),
          name: 'tela.json',
          opened: new Date().toISOString(),
          kind: 'JSON',
        },
      ]),
    );
  },
);

await scenario(
  'Configurações limpa o que dá para refazer e explica o que fica',
  async t => {
    const imports = path.join(t.temp, 'profile', 'imports');
    await t.p.locator('#settings').click();
    const dialog = t.p.locator('.settings-dialog');
    await dialog.getByRole('button', { name: 'Limpar cópias de packs importados', exact: true }).click();
    const confirm = dialog.locator('.settings-maintenance-confirm');
    await confirm.waitFor({ timeout: 30000 });
    const text = await confirm.innerText();
    assert.match(text, /1 de 2/);
    assert.match(text, /versão anterior/);
    await confirm.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await confirm.waitFor({ state: 'detached', timeout: 30000 });
    assert.equal(await exists(path.join(imports, startup.manual)), false);
    assert(await exists(path.join(imports, 'pack-AbC123', 'ui', 'antigo.json')));
  },
  async profile => {
    const imports = path.join(profile, 'imports'),
      file = path.join(profile, 'a.mcpack');
    await fs.mkdir(path.join(imports, 'pack-AbC123', 'ui'), { recursive: true });
    await fs.writeFile(path.join(imports, 'pack-AbC123', 'ui', 'antigo.json'), '{}');
    await fs.writeFile(file, zipSync({ 'manifest.json': strToU8(manifestText) }));
    startup.manual = path.basename((await extractArchive(file, imports)).dest);
  },
);

await scenario('JSON quebrado no pack aparece no aviso, nos Diagnósticos e no Explorador', async t => {
  const root = path.join(t.temp, 'RP'),
    broken = path.join(root, 'ui', 'quebrado.json');
  await writePack(root);
  await fs.writeFile(broken, '{ "namespace": "z", ');
  await t.openFolder(root);
  assert.match(await t.toast(), /ui\/quebrado\.json/);
  await issueListed(t, 'ui/quebrado.json');
  const row = t.p.locator('button.addon-file-row[aria-label="ui/quebrado.json"]');
  assert.match(await row.getAttribute('title'), /JSON inválido na linha 1/);
  assert.match(await row.getAttribute('class'), /has-error/);

  // Clicar no diagnóstico abre o arquivo; corrigir e salvar tira o aviso.
  await t.p.locator('#issues button', { hasText: 'ui/quebrado.json' }).click();
  await t.p.waitForFunction(() => window.studioTest.getDocument().name === 'quebrado.json', null, {
    timeout: 60000,
  });
  await t.p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 60000 });
  await t.p.evaluate(() => {
    const editor = window.studioTest.editor.workspace.editor,
      model = editor.getModel();
    editor.setPosition(model.getPositionAt(model.getValueLength()));
    editor.focus();
  });
  await t.p.keyboard.insertText('"x": { "type": "panel" } }');
  await t.p.waitForFunction(() => window.studioTest.getDocument().valid, null, { timeout: 30000 });
  await t.ctrlS();
  await t.waitSaved('quebrado.json');
  await issueListed(t, 'JSON inválido na linha 1, coluna 21: ui/quebrado.json', false);
  assert(await t.p.evaluate(() => window.studioTest.assets.documents.some(data => data.namespace === 'z')));
  assert.equal(await row.getAttribute('title'), 'ui/quebrado.json');
  assert.doesNotMatch(await row.getAttribute('class'), /has-error/);
});

await scenario('pack importado com JSON quebrado avisa ao importar', async t => {
  const file = path.join(t.temp, 'quebrado.mcpack');
  await fs.writeFile(
    file,
    zipSync({ 'manifest.json': strToU8(manifestText), 'ui/quebrado.json': strToU8('{ "a": ') }),
  );
  await t.importArchive(file);
  await t.p.waitForFunction(() => /ui\/quebrado\.json/.test(document.getElementById('toast').textContent));
  await issueListed(t, 'ui/quebrado.json');
});

await scenario('JSON quebrado no pack aparece em Problemas e Diagnósticos', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await fs.writeFile(path.join(root, 'ui', 'quebrado.json'), '{ "namespace": "z", ');
  await t.openFolder(root);
  await t.p.locator('#problem-count').click();
  const panel = t.p.locator('dialog.problems-panel');
  await panel.locator('.problem-row', { hasText: 'ui/quebrado.json' }).waitFor({ timeout: 60000 });
  await panel.locator('.problem-row button', { hasText: 'ui/quebrado.json' }).click();
  await t.p.waitForFunction(() => window.studioTest.getDocument().name === 'quebrado.json', null, {
    timeout: 60000,
  });
});
