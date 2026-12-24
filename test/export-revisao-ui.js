// Bordas da exportação no aplicativo real, achadas na revisão: pack em pasta chamada UI, duplo clique,
// ligação fora do catálogo, aba sem edição e aba aberta por salto. O nome do cenário filtra pela linha de
// comando.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { manifestText, withApp, writePack } from './export-flow-helpers.js';

const { extractArchive } = createRequire(import.meta.url)('../archive.cjs');

const only = new RegExp(process.argv[2] || '.');
const scenario = async (name, run, prepare) => {
  if (!only.test(name)) return;
  await withApp('studio-export-revisao-', run, prepare);
  console.log('PASS ' + name);
};
const settled = t =>
  t.p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'), null, {
    timeout: 60000,
  });
const packFiles = t =>
  t.p.evaluate(() => {
    const assets = window.studioTest.assets,
      source = assets.sources.get(assets.project);
    return { mount: source.mount, files: source.files.map(file => file.relative).sort() };
  });
// Pela tela Início, como a pessoa faz. Devolve a pasta do pack criado.
async function createPack(t, parent, name) {
  await fs.mkdir(parent, { recursive: true });
  await t.p.locator('#studio-menu-file>summary').click();
  await t.p.locator('#workspace-home-open').click();
  await t.p.locator('#workspace-home').getByRole('button', { name: 'Novo pack', exact: true }).click();
  const dialog = t.p.getByRole('dialog', { name: 'Novo pack', exact: true });
  await dialog.waitFor({ timeout: 5000 });
  await dialog.getByLabel('Nome do pack', { exact: true }).fill(name);
  await t.stubOpen(parent);
  await dialog.getByRole('button', { name: 'Escolher pasta', exact: true }).click();
  await t.p.waitForFunction(
    () => !/Nenhuma pasta/.test(document.querySelector('.new-pack-destination').textContent),
    null,
    { timeout: 5000 },
  );
  await dialog.getByRole('button', { name: 'Criar pack', exact: true }).click();
  await t.p.waitForFunction(() => window.studioTest.getDocument()?.name === 'minha_tela.json', null, {
    timeout: 30000,
  });
  await settled(t);
  return path.join(parent, name);
}

await scenario('Novo pack chamado UI sai com manifest e ui/ na raiz', async t => {
  const root = await createPack(t, path.join(t.temp, 'packs'), 'UI');
  assert.deepEqual(await packFiles(t), {
    mount: '',
    files: ['manifest.json', 'ui/_ui_defs.json', 'ui/minha_tela.json'],
  });
  const zip = path.join(t.temp, 'ui.mcpack'),
    result = await t.exportZip(zip),
    entries = await t.zipEntries(zip);
  assert.equal(result.blocked, false, result.text);
  assert.deepEqual(Object.keys(entries).sort(), ['manifest.json', 'ui/_ui_defs.json', 'ui/minha_tela.json']);
  assert.equal(
    Buffer.from(entries['manifest.json']).toString(),
    await fs.readFile(path.join(root, 'manifest.json'), 'utf8'),
    'o manifest do pack sai como está, sem outro gerado',
  );
});

await scenario('pack em pasta chamada textures continua inteiro, e subpasta de pack não muda', async t => {
  const root = path.join(t.temp, 'textures');
  await writePack(root);
  await t.openFolder(root);
  assert.equal((await packFiles(t)).mount, '');
  const zip = path.join(t.temp, 'pack.mcpack'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  assert.deepEqual(Object.keys(await t.zipEntries(zip)).sort(), [
    'manifest.json',
    'textures/ui/foo.png',
    'ui/_ui_defs.json',
    'ui/outra.json',
    'ui/tela.json',
  ]);
  await t.openFolder(path.join(root, 'ui'));
  assert.equal((await packFiles(t)).mount, 'ui', 'a pasta ui/ de um pack continua sendo só essa parte');
});

await scenario('duplo clique em exportar abre um resumo só', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  // O pack é relido antes do resumo: com muitos arquivos, o segundo clique chega antes dele abrir.
  await Promise.all(
    Array.from({ length: 1200 }, (_, index) =>
      fs.writeFile(path.join(root, 'ui', 'extra' + index + '.json'), '{"namespace":"e' + index + '"}'),
    ),
  );
  await t.openFolder(root);
  const summaries = () => t.p.locator('dialog.export-summary').count();
  await t.p.locator('#resources').evaluate(button => button.click());
  await t.p.locator('#export-zip').dblclick();
  await t.p.locator('dialog.export-summary').first().waitFor({ timeout: 60000 });
  await t.p.waitForTimeout(3000);
  assert.equal(await summaries(), 1);
  await t.p.getByRole('button', { name: 'Voltar', exact: true }).click();
  await t.p.waitForFunction(() => !document.querySelector('dialog.export-summary'));
  await t.p.evaluate(() => {
    document.getElementById('resource-dialog').close();
    const folder = document.getElementById('export-folder');
    folder.click();
    folder.click();
  });
  await t.p.locator('dialog.export-summary').first().waitFor({ timeout: 60000 });
  await t.p.waitForTimeout(3000);
  assert.equal(await summaries(), 1);
  await t.p.getByRole('button', { name: 'Voltar', exact: true }).click();
  await t.p.waitForFunction(() => !document.querySelector('dialog.export-summary'));

  // Terminada a primeira, exportar de novo continua funcionando.
  const zip = path.join(t.temp, 'x.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  assert.match(result.toast, /ZIP exportado/);
});

await scenario('clique em aba de outro pack durante a releitura não troca o projeto da aba', async t => {
  const packA = path.join(t.temp, 'A'),
    packB = path.join(t.temp, 'B');
  await writePack(packA);
  await writePack(packB);
  await Promise.all(
    Array.from({ length: 2500 }, (_, index) =>
      fs.writeFile(path.join(packA, 'ui', 'extra' + index + '.json'), '{"namespace":"e' + index + '"}'),
    ),
  );
  await t.openFolder(packB);
  await t.openFile('ui/tela.json');
  await settled(t);
  await t.openFolder(packA);
  await settled(t);
  await t.openFile('ui/tela.json');
  await settled(t);
  await t.p.evaluate(
    file => {
      document.getElementById('export-zip').click();
      [...document.querySelectorAll('#tabs .tab')]
        .find(tab => tab.title.toLowerCase().startsWith(file.toLowerCase()))
        .click();
    },
    path.join(packB, 'ui', 'tela.json'),
  );
  await t.p.locator('dialog.export-summary').first().waitFor({ timeout: 60000 });
  await settled(t);
  await t.p.getByRole('button', { name: 'Voltar', exact: true }).click();
  await t.p.waitForFunction(() => !document.querySelector('dialog.export-summary'));
  const { context, project } = await t.p.evaluate(() => {
    const test = window.studioTest;
    return { context: test.getDocument().contextProject, project: test.assets.project };
  });
  assert.equal(context.toLowerCase(), packB.toLowerCase());
  assert.equal(project, context, 'a aba em foco fica com o projeto dela');
});

await scenario('Novo pack sem base vanilla recusa nome de tela conhecida do jogo', async t => {
  await fs.mkdir(path.join(t.temp, 'packs'));
  await t.p.locator('#studio-menu-file>summary').click();
  await t.p.locator('#workspace-home-open').click();
  await t.p.locator('#workspace-home').getByRole('button', { name: 'Novo pack', exact: true }).click();
  const dialog = t.p.getByRole('dialog', { name: 'Novo pack', exact: true });
  await dialog.waitFor({ timeout: 5000 });
  await dialog.getByLabel('Nome do pack', { exact: true }).fill('Meu');
  await dialog.getByLabel('Nome da primeira UI', { exact: true }).fill('hud_screen');
  await t.stubOpen(path.join(t.temp, 'packs'));
  await dialog.getByRole('button', { name: 'Escolher pasta', exact: true }).click();
  await t.p.waitForFunction(
    () => !/Nenhuma pasta/.test(document.querySelector('.new-pack-destination').textContent),
    null,
    { timeout: 5000 },
  );
  await dialog.getByRole('button', { name: 'Criar pack', exact: true }).click();
  await t.p.waitForFunction(() =>
    /ui\/hud_screen\.json já é um arquivo do jogo/.test(
      document.querySelector('.new-pack-problem')?.textContent,
    ),
  );
  assert.deepEqual(await fs.readdir(path.join(t.temp, 'packs')), []);
});

await scenario('ligação aberta na aba fica fora do catálogo, mesmo sem base vanilla', async t => {
  const root = await createPack(t, path.join(t.temp, 'packs'), 'Meu');
  await t.menu('link-screen');
  const link = t.p.getByRole('dialog', { name: 'Ligar a uma tela do jogo', exact: true });
  await link.waitFor({ timeout: 5000 });
  await link.getByRole('button', { name: 'Ligar à tela', exact: true }).click();
  await link.waitFor({ state: 'detached', timeout: 5000 });
  await t.openFile('ui/hud_screen.json');
  await settled(t);
  const out = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(out.blocked, false, out.text);
  assert.doesNotMatch(out.text, /Registradas em ui\/_ui_defs\.json/);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(out.folder, 'ui', '_ui_defs.json'), 'utf8')), {
    ui_defs: ['ui/minha_tela.json'],
  });
  assert.equal(
    await fs.readFile(path.join(out.folder, 'ui', 'hud_screen.json'), 'utf8'),
    await fs.readFile(path.join(root, 'ui', 'hud_screen.json'), 'utf8'),
  );
});

await scenario('ligação enxerga o arquivo da tela criado fora do aplicativo', async t => {
  const root = path.join(t.temp, 'RP'),
    file = path.join(root, 'ui', 'hud_screen.json');
  await writePack(root);
  await t.openFolder(root);
  await fs.writeFile(file, '// meu comentario\n{ "root_panel": { "alpha": 1 } }\n');
  await t.menu('link-screen');
  const link = t.p.getByRole('dialog', { name: 'Ligar a uma tela do jogo', exact: true });
  await link.waitFor({ timeout: 5000 });
  await link.getByLabel('UI do pack', { exact: true }).selectOption({ label: 'tela.main' });
  await link.getByRole('button', { name: 'Ligar à tela', exact: true }).click();
  await link.waitFor({ state: 'detached', timeout: 5000 });
  const saved = await fs.readFile(file, 'utf8');
  assert.match(saved, /\/\/ meu comentario/, 'o que estava no arquivo fica');
  assert.match(saved, /"tela_main@tela\.main": \{\}/);
});

await scenario('aba sem edição não esconde o que mudou no disco', async t => {
  const root = path.join(t.temp, 'RP'),
    file = path.join(root, 'ui', 'outra.json'),
    changed = '{"namespace":"outra","x":{"type":"panel","externo":true}}';
  await writePack(root);
  await t.openFolder(root);
  await t.openFile('ui/outra.json');
  await settled(t);
  await t.openFile('ui/tela.json');
  await settled(t);
  await fs.writeFile(file, changed);
  const zip = path.join(t.temp, 'x.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  assert.equal(Buffer.from((await t.zipEntries(zip))['ui/outra.json']).toString(), changed);
  const out = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(out.blocked, false, out.text);
  assert.equal(await fs.readFile(path.join(out.folder, 'ui', 'outra.json'), 'utf8'), changed);
});

await scenario('JSON corrigido fora do aplicativo exporta, com a aba quebrada aberta', async t => {
  const root = path.join(t.temp, 'RP'),
    file = path.join(root, 'ui', 'outra.json');
  await writePack(root);
  await fs.writeFile(file, '{"namespace":"outra",');
  await t.openFolder(root);
  await t.openFile('ui/outra.json');
  await settled(t);
  await t.openFile('ui/tela.json');
  await settled(t);
  await fs.writeFile(file, '{"namespace":"outra"}');
  const zip = path.join(t.temp, 'x.zip'),
    result = await t.exportZip(zip);
  assert.equal(result.blocked, false, result.text);
  assert.equal(Buffer.from((await t.zipEntries(zip))['ui/outra.json']).toString(), '{"namespace":"outra"}');
});

await scenario('aba aberta por salto leva o projeto dela ao ganhar foco', async t => {
  const packA = path.join(t.temp, 'A'),
    packB = path.join(t.temp, 'B'),
    target = path.join(packA, 'ui', 'bloco.json');
  await writePack(packA);
  await writePack(packB);
  await fs.writeFile(target, '{"namespace":"bloco","caixa":{"type":"panel","size":[40,40]}}');
  await t.openFolder(packA);
  await t.openFile('ui/tela.json');
  await settled(t);
  await t.p.evaluate(() => {
    const test = window.studioTest,
      data = test.assets.documents.find(row => row.namespace === 'bloco');
    test.problems.host.open(data, ['caixa']);
  });
  await t.p.waitForFunction(() => document.querySelectorAll('#tabs .tab').length >= 3);
  await t.openFolder(packB);
  await settled(t);
  await t.p.evaluate(file => {
    [...document.querySelectorAll('#tabs .tab')]
      .find(tab => tab.title.toLowerCase().startsWith(file.toLowerCase()))
      .click();
  }, target);
  await t.p.waitForFunction(() => window.studioTest.getDocument()?.name === 'bloco.json', null, {
    timeout: 30000,
  });
  await settled(t);
  assert.equal(
    (await t.p.evaluate(() => window.studioTest.assets.project)).toLowerCase(),
    packA.toLowerCase(),
  );
});

const copy = {};
await scenario(
  'cópia importada reaberta em outra sessão mantém o nome do pack',
  async t => {
    const file = path.join(copy.dest, 'ui', 'tela.json'),
      zip = path.join(t.temp, 'saida.zip');
    await t.stubOpen(file);
    await t.menu('open');
    await t.p.waitForFunction(() => window.studioTest.getDocument()?.name === 'tela.json', null, {
      timeout: 30000,
    });
    await settled(t);
    assert.deepEqual(
      await t.p.evaluate(() => {
        const assets = window.studioTest.assets,
          source = assets.sources.get(assets.project);
        return { role: source.role, label: source.label, warnings: source.warnings };
      }),
      { role: 'archive', label: 'Meu Pack.mcpack', warnings: [] },
    );
    const result = await t.exportZip(zip);
    assert.equal(result.blocked, false, result.text);
    assert.equal(path.basename((await t.saveDialogs()).at(-1)), 'Meu Pack.zip');
  },
  async profile => {
    const archive = path.join(profile, 'Meu Pack.mcpack');
    await fs.mkdir(profile, { recursive: true });
    await fs.writeFile(
      archive,
      zipSync({
        'manifest.json': strToU8(manifestText),
        'ui/tela.json': strToU8('{"namespace":"tela","main":{"type":"panel"}}'),
      }),
    );
    copy.dest = (await extractArchive(archive, path.join(profile, 'imports'))).dest;
  },
);
