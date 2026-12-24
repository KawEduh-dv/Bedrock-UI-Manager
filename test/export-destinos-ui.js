// Pasta, ZIP e MCPACK seguem o mesmo plano: prefixo, manifest, registro de UI nova, JSON inválido e
// escrita atômica. Cada cenário abre o app do zero, e o nome do cenário filtra pela linha de comando.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { catalogText, manifestText, screenText, withApp, writePack } from './export-flow-helpers.js';

const only = new RegExp(process.argv[2] || '.');
const scenario = async (name, run) => {
  if (!only.test(name)) return;
  await withApp('studio-export-destinos-', run);
  console.log('PASS ' + name);
};
const text = bytes => Buffer.from(bytes).toString('utf8');
const exists = file =>
  fs.stat(file).then(
    () => true,
    () => false,
  );

await scenario('pasta ui/ aberta sai com o prefixo certo no ZIP e na pasta', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await t.openFolder(path.join(root, 'ui'));
  const zip = path.join(t.temp, 'ui.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  const entries = await t.zipEntries(zip);
  assert.equal(text(entries['ui/tela.json']), screenText);
  assert(entries['ui/outra.json']);
  assert(entries['manifest.json']);
  assert(!entries['tela.json'], 'nada fica sem o prefixo ui/');
  assert.deepEqual(JSON.parse(text(entries['manifest.json'])).modules[0].type, 'resources');
});

await scenario('pack sem manifest ganha um manifest válido no MCPACK e o pack aberto não muda', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root, { manifest: false });
  await t.openFolder(root);
  const pack = path.join(t.temp, 'sem_manifest.mcpack'),
    result = await t.exportZip(pack);
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /manifest\.json/, 'o resumo avisa antes de criar o manifest');
  const manifest = JSON.parse(text((await t.zipEntries(pack))['manifest.json']));
  assert.equal(manifest.format_version, 2);
  assert.equal(manifest.modules[0].type, 'resources');
  assert.match(manifest.header.uuid, /^[0-9a-f-]{36}$/);
  assert.equal(await exists(path.join(root, 'manifest.json')), false);
});

await scenario('pasta do pack apagada com o pack aberto explica o que aconteceu', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await t.openFolder(root);
  await fs.rm(root, { recursive: true });
  await t.stubSave(path.join(t.temp, 'sumiu.zip'));
  await t.p.locator('#resources').evaluate(button => button.click());
  await t.p.locator('#export-zip').click();
  await t.p.waitForFunction(() => /Abra o pack de novo/.test(document.getElementById('toast').textContent));
  assert.doesNotMatch(await t.toast(), /ENOENT/);
});

await scenario('pack com manifest e catálogo sai com os dois byte a byte', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await fs.writeFile(
    path.join(root, 'ui', '_ui_defs.json'),
    '{\n  // lista do pack\n  "ui_defs": [\n    "ui/tela.json",\n    "ui/outra.json"\n  ]\n}\n',
  );
  await t.openFolder(root);
  await t.openFile('ui/tela.json');
  const zip = path.join(t.temp, 'igual.zip');
  await t.exportZip(zip);
  const entries = await t.zipEntries(zip);
  assert.equal(text(entries['manifest.json']), manifestText);
  assert(text(entries['ui/_ui_defs.json']).includes('// lista do pack'));
  const folder = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(
    await fs.readFile(path.join(folder.folder, 'ui', '_ui_defs.json'), 'utf8'),
    text(entries['ui/_ui_defs.json']),
  );
});

await scenario('JSON inválido em outra aba recusa pasta e ZIP e cita o arquivo', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await t.openFolder(root);
  await t.openFile('ui/outra.json');
  await t.typeAfter('"namespace":"outra"', ' quebrado');
  await t.openFile('ui/tela.json');

  const parent = path.join(t.temp, 'saida'),
    folder = await t.exportFolder(parent);
  assert.equal(folder.blocked, true, 'a pasta não pode sair com JSON quebrado');
  assert.match(folder.text, /ui\/outra\.json/);
  assert.deepEqual(folder.folders, []);

  const zip = path.join(t.temp, 'invalido.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, true, 'o ZIP não pode sair com JSON quebrado');
  assert.match(result.text, /ui\/outra\.json/);
  assert.equal(await exists(zip), false);

  // A aba ativa quebrada entra na mesma lista.
  await t.typeAfter('"namespace": "tela"', ' quebrado');
  const both = await t.exportFolder(parent);
  assert.equal(both.blocked, true);
  assert.match(both.text, /ui\/tela\.json/);
  assert.match(both.text, /ui\/outra\.json/);
  assert.deepEqual(both.folders, []);
});

await scenario('JSON inválido salvo no disco com a aba fechada também recusa a exportação', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await fs.writeFile(path.join(root, 'ui', 'outra.json'), '{"namespace":"outra" quebrado}');
  await t.openFolder(root);
  await t.openFile('ui/tela.json');
  const zip = path.join(t.temp, 'disco.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, true);
  assert.match(result.text, /ui\/outra\.json/);
  assert.equal(await exists(zip), false);
});

await scenario('falha ao gravar ZIP preserva o arquivo anterior e não deixa temporário', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await t.openFolder(root);
  const dir = path.join(t.temp, 'destino'),
    zip = path.join(dir, 'existente.zip');
  await fs.mkdir(dir);
  await fs.writeFile(zip, 'CONTEUDO ANTERIOR');
  // Disco cheio simulado no meio da escrita, seja qual for o caminho que o app usar.
  await t.app.evaluate(() => {
    const fs = process.mainModule.require('node:fs/promises');
    globalThis.__writeFile = fs.writeFile;
    fs.writeFile = async (file, data, ...rest) => {
      if (String(file).includes('.zip')) {
        const handle = await fs.open(file, 'w');
        await handle.write(Buffer.from(data).subarray(0, 10));
        await handle.close();
        throw Object.assign(Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
      }
      return globalThis.__writeFile(file, data, ...rest);
    };
  });
  const result = await t.exportZip(zip);
  await t.app.evaluate(() => {
    process.mainModule.require('node:fs/promises').writeFile = globalThis.__writeFile;
  });
  assert.equal(await fs.readFile(zip, 'utf8'), 'CONTEUDO ANTERIOR');
  assert.deepEqual(await fs.readdir(dir), ['existente.zip']);
  assert.match(result.toast, /destino ficou como estava/, result.toast);
  assert.doesNotMatch(result.toast, /ENOSPC/);

  // Sem a falha, a exportação substitui o arquivo anterior por inteiro.
  const replaced = await t.exportZip(zip);
  assert.match(replaced.toast, /^ZIP exportado:/);
  assert((await t.zipEntries(zip))['ui/tela.json']);
});

await scenario('UI nova salva no pack entra na auditoria e no catálogo do ZIP e da pasta', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await fs.writeFile(path.join(root, 'ui', '_ui_defs.json'), '{"ui_defs":["ui/tela.json","ui/outra.json"]}');
  await t.openFolder(root);
  await t.p.locator('#new').click();
  const file = path.join(root, 'ui', 'sub', 'minha_tela.json');
  await fs.mkdir(path.dirname(file));
  await t.stubSave(file);
  await t.ctrlS();
  await t.waitSaved('minha_tela.json');
  await t.p.waitForFunction(
    () => {
      const s = window.studioTest;
      return s.assets.sources.get(s.assets.project).files.some(f => f.relative === 'ui/sub/minha_tela.json');
    },
    null,
    { timeout: 30000 },
  );
  assert.equal(
    await t.p.locator('#filecount').textContent(),
    (await t.p.evaluate(() => {
      const s = window.studioTest;
      return s.assets.sources.get(s.assets.project).files.length;
    })) + ' arquivos',
    'o Explorador conta o arquivo novo',
  );

  const pack = path.join(t.temp, 'nova.mcpack'),
    zip = await t.exportZip(pack);
  assert.equal(zip.blocked, false, zip.text);
  assert.match(zip.text, /ui\/sub\/minha_tela\.json/, 'o resumo mostra a UI que falta registrar');
  const entries = await t.zipEntries(pack);
  assert(entries['ui/sub/minha_tela.json']);
  assert(JSON.parse(text(entries['ui/_ui_defs.json'])).ui_defs.includes('ui/sub/minha_tela.json'));

  const folder = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(folder.blocked, false, folder.text);
  assert(await exists(path.join(folder.folder, 'ui', 'sub', 'minha_tela.json')));
  const defs = JSON.parse(await fs.readFile(path.join(folder.folder, 'ui', '_ui_defs.json'), 'utf8'));
  assert(defs.ui_defs.includes('ui/sub/minha_tela.json'));
  assert.equal(defs.ui_defs.filter(file => file === 'ui/sub/minha_tela.json').length, 1);
  assert.deepEqual(
    JSON.parse(await fs.readFile(path.join(root, 'ui', '_ui_defs.json'), 'utf8')).ui_defs,
    ['ui/tela.json', 'ui/outra.json'],
    'o catálogo do projeto só muda se a pessoa registrar',
  );
});

await scenario('arquivo vanilla editado sai como substituição, sem copiar o resto do vanilla', async t => {
  const { p } = t,
    vanilla = path.join(t.temp, 'vanilla');
  await fs.mkdir(path.join(vanilla, 'ui'), { recursive: true });
  await fs.writeFile(path.join(vanilla, 'manifest.json'), manifestText);
  await fs.writeFile(path.join(vanilla, 'ui', '_ui_defs.json'), '{"ui_defs":["ui/chest_screen.json"]}');
  await fs.writeFile(
    path.join(vanilla, 'ui', 'chest_screen.json'),
    '{\n  "namespace": "chest",\n  "main": { "type": "panel", "size": [10, 10] }\n}\n',
  );
  await fs.writeFile(path.join(vanilla, 'ui', 'hud_screen.json'), '{"namespace":"hud","x":{"type":"panel"}}');
  await t.stubOpen(vanilla);
  await p.evaluate(() => window.studio.vanillaLibrary({ action: 'import', kind: 'folder', label: 'teste' }));
  for (let i = 0; i < 240; i++) {
    const state = await p.evaluate(() => window.studio.vanillaLibrary({ action: 'status' }));
    if (['completed', 'failed'].includes(state.phase)) {
      assert.equal(state.phase, 'completed', state.error);
      break;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  await p.evaluate(async () => {
    const t = window.studioTest,
      list = await window.studio.vanillaLibrary({ action: 'list' }),
      source = await window.studio.vanillaLibrary({ action: 'activate', id: list.libraries[0].id });
    for (const row of [...t.assets.sources.values()])
      if (row.role === 'vanilla') t.assets.remove(row.id || row.root);
    await t.openFolder(source);
    const file = t.assets.files.find(f => f.relative === 'ui/chest_screen.json');
    t.addDocument(await window.studio.read(file.path));
  });
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().readOnly), true);

  // Sem edição o vanilla continua externo.
  const parent = path.join(t.temp, 'saida_limpa'),
    clean = await t.exportFolder(parent);
  assert.match(clean.toast, /Arquivo vanilla sem edição fica de fora.*ui\/chest_screen\.json/);
  assert.deepEqual(clean.folders, []);

  await t.typeAfter('"namespace": "chest"', ' ');
  const folder = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(folder.blocked, false, folder.text);
  assert(folder.folder, folder.toast);
  const output = await fs.readFile(path.join(folder.folder, 'ui', 'chest_screen.json'), 'utf8');
  assert.equal(output, await p.evaluate(() => window.studioTest.getDocument().text));
  assert.equal(await exists(path.join(folder.folder, 'ui', 'hud_screen.json')), false);
  assert.equal(
    await exists(path.join(folder.folder, 'ui', '_ui_defs.json')),
    false,
    'substituir um arquivo vanilla não exige registro: a wiki pede listar só arquivos novos',
  );

  // Mesma edição com a biblioteca aberta pelo botão Samples, que a apresenta como projeto.
  await p.evaluate(() => document.getElementById('samples').click());
  await p.waitForFunction(() => window.studioTest.assets.project, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const t = window.studioTest;
    t.addDocument(
      await window.studio.read(t.assets.files.find(f => f.relative === 'ui/chest_screen.json').path),
    );
  });
  await t.typeAfter('"namespace": "chest"', ' ');
  const samples = await t.exportFolder(path.join(t.temp, 'saida_samples'));
  assert.equal(samples.blocked, false, samples.text);
  assert(samples.folder, samples.toast);
  assert.equal(await exists(path.join(samples.folder, 'ui', 'chest_screen.json')), true);
  assert.equal(await exists(path.join(samples.folder, 'ui', 'hud_screen.json')), false);
});

await scenario('edição de referência protegida também sai no ZIP do pack aberto', async t => {
  const { p } = t,
    root = path.join(t.temp, 'RP'),
    reference = path.join(t.temp, 'referencia');
  await writePack(root);
  await fs.mkdir(path.join(reference, 'ui', 'sub'), { recursive: true });
  await fs.writeFile(
    path.join(reference, 'ui', 'sub', 'ref.json'),
    '{\n  "namespace": "ref",\n  "main": { "type": "panel" }\n}\n',
  );
  await t.openFolder(root);
  await t.stubOpen(reference);
  await p.evaluate(async () => {
    const t = window.studioTest;
    await t.openFolder(await window.studio.addSource({ mount: '' }));
    const file = t.assets.files.find(f => f.relative === 'ui/sub/ref.json');
    t.addDocument(await window.studio.read(file.path));
  });
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().readOnly), true);
  await t.typeAfter('"namespace": "ref"', ' ');
  const zip = path.join(t.temp, 'ref.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  const entries = await t.zipEntries(zip);
  assert.equal(
    text(entries['ui/sub/ref.json']),
    await p.evaluate(() => window.studioTest.getDocument().text),
  );
  assert(
    JSON.parse(text(entries['ui/_ui_defs.json']).replace(/\/\/.*/g, '')).ui_defs.includes('ui/sub/ref.json'),
  );
  assert.equal(await fs.readFile(path.join(root, 'ui', '_ui_defs.json'), 'utf8'), catalogText);
});

await scenario('manifest com recursos e scripts na mesma raiz continua cópia de trabalho', async t => {
  const mcpack = path.join(t.temp, 'misto.mcpack'),
    mixed = JSON.parse(manifestText);
  mixed.modules.push({ type: 'data', uuid: '3f6d1b4e-5ae0-44f4-8f3c-0a3f4b4e2f10', version: [1, 0, 0] });
  await fs.writeFile(
    mcpack,
    zipSync({ 'manifest.json': strToU8(JSON.stringify(mixed)), 'ui/tela.json': strToU8(screenText) }),
  );
  const imported = await t.importArchive(mcpack);
  assert.equal(imported.role, 'archive');
  await t.openFile('ui/tela.json');
  await t.typeAfter('comentario da tela', ' editado');
  await t.stubSave(null);
  await t.ctrlS();
  await t.waitSaved('tela.json');
  assert.deepEqual(await t.saveDialogs(), []);
  const output = path.join(t.temp, 'misto.zip'),
    result = await t.exportZip(output);
  assert.equal(result.blocked, false, result.text);
  assert(text((await t.zipEntries(output))['ui/tela.json']).includes('comentario da tela editado'));

  // Scripts na raiz e recursos numa subpasta: a pasta dos scripts não pode proteger o RP dentro dela.
  const nested = path.join(t.temp, 'aninhado.mcaddon'),
    scripts = JSON.parse(manifestText);
  scripts.modules = [{ type: 'script', uuid: 'e7d2dc0a-29d9-4ad0-b1c3-4a0b2f1f9a11', version: [1, 0, 0] }];
  await fs.writeFile(
    nested,
    zipSync({
      'manifest.json': strToU8(JSON.stringify(scripts)),
      'recursos/manifest.json': strToU8(manifestText),
      'recursos/ui/tela.json': strToU8(screenText),
    }),
  );
  const second = await t.importArchive(nested);
  assert.equal(second.role, 'archive');
  await t.openFile('ui/tela.json');
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().readOnly), false);
  await t.typeAfter('comentario da tela', ' aninhado');
  await t.stubSave(null);
  await t.ctrlS();
  await t.waitSaved('tela.json');
  assert.deepEqual(await t.saveDialogs(), []);
  assert((await fs.readFile(path.join(second.root, 'ui', 'tela.json'), 'utf8')).includes('tela aninhado'));
});

await scenario('MCADDON: edita o RP, exporta só o RP e o BP segue protegido', async t => {
  const addon = path.join(t.temp, 'addon.mcaddon'),
    behavior = JSON.stringify({
      format_version: 2,
      header: { name: 'BP', uuid: '6a8a1f14-49f5-4a1b-8b3e-111111111111', version: [1, 0, 0] },
      modules: [{ type: 'data', uuid: '6a8a1f14-49f5-4a1b-8b3e-222222222222', version: [1, 0, 0] }],
    });
  await fs.writeFile(
    addon,
    zipSync({
      'bundle/RP.mcpack': zipSync({
        'manifest.json': strToU8(manifestText),
        'ui/tela.json': strToU8(screenText),
      }),
      'bundle/BP.mcpack': zipSync({
        'manifest.json': strToU8(behavior),
        'scripts/main.js': strToU8('throw Error("nunca executa")'),
      }),
    }),
  );
  const imported = await t.importArchive(addon);
  await t.openFile('ui/tela.json');
  await t.typeAfter('comentario da tela', ' editado');
  await t.stubSave(null);
  await t.ctrlS();
  await t.waitSaved('tela.json');
  assert.deepEqual(await t.saveDialogs(), []);
  assert.equal(
    await t.p.evaluate(
      () => window.studioTest.assets.sources.get(window.studioTest.assets.project).behaviorPacks.length,
    ),
    1,
  );
  const output = path.join(t.temp, 'rp.mcpack'),
    result = await t.exportZip(output);
  assert.equal(result.blocked, false, result.text);
  const entries = await t.zipEntries(output);
  assert.deepEqual(Object.keys(entries).sort(), ['manifest.json', 'ui/_ui_defs.json', 'ui/tela.json']);
  assert.equal(JSON.parse(text(entries['manifest.json'])).header.name, 'Pack de teste');
  assert(text(entries['ui/tela.json']).includes('comentario da tela editado'));
  assert(imported.root.includes('RP.mcpack.contents'));
});
