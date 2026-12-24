// Onde o projeto de cada aba encontra a recuperação e a base vanilla: rascunho de pack importado, rascunhos
// de dois packs e o botão Exemplos Bedrock sem biblioteca instalada.
//
//   node test/pack-integracao-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';
import { dialog, restoreAll, tabs, typeThenCrash } from './recovery-crash-helpers.js';
import { manifestText, withApp } from './export-flow-helpers.js';
import { focusCode, launch, openFile, runCases, screen, temp } from './unsaved-work-helpers.js';

const { extractArchive } = createRequire(import.meta.url)('../archive.cjs');

const uiText = JSON.stringify(screen, null, 2);
async function pack(name, files) {
  const root = path.join(temp, name);
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.writeFile(path.join(root, 'manifest.json'), manifestText);
  for (const [relative, text] of Object.entries(files))
    await fs.writeFile(path.join(root, ...relative.split('/')), text);
  return root;
}
const edit = async p => {
  await focusCode(p, '"Antes');
  await p.waitForTimeout(350);
  await p.keyboard.type('x');
  await p.waitForTimeout(500);
};
// Base pequena, com as telas que fazem dela uma base. chest_screen.json é o arquivo que os casos editam.
async function samples(name) {
  const root = path.join(temp, name),
    ui = path.join(root, 'ui');
  await fs.mkdir(ui, { recursive: true });
  for (const screenName of ['ui_common', 'hud_screen', 'inventory_screen', 'start_screen'])
    await fs.writeFile(path.join(ui, screenName + '.json'), '{"namespace":"' + screenName + '"}');
  await fs.writeFile(path.join(ui, '_ui_defs.json'), '{"ui_defs":["ui/chest_screen.json"]}');
  await fs.writeFile(path.join(ui, 'chest_screen.json'), uiText);
  return root;
}
async function openChestFromSamples(p) {
  await p.evaluate(() => document.getElementById('samples').click());
  await p.waitForFunction(() => window.studioTest.assets.project, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const t = window.studioTest;
    t.addDocument(
      await window.studio.read(t.assets.files.find(f => f.relative === 'ui/chest_screen.json').path),
    );
  });
  await p.waitForFunction(() => window.studioTest.getDocument()?.name === 'chest_screen.json');
}

await runCases(
  {
    async 'rascunho de pack importado volta como cópia de trabalho, com o nome do arquivo de origem'() {
      const archive = path.join(temp, 'Meu Pack.mcpack'),
        profile = 'importado';
      await fs.mkdir(path.join(temp, profile), { recursive: true });
      await fs.writeFile(
        archive,
        zipSync({ 'manifest.json': strToU8(manifestText), 'ui/tela.json': strToU8(uiText) }),
      );
      const { dest } = await extractArchive(archive, path.join(temp, profile, 'imports'));
      const { app, p } = await launch(profile);
      await openFile(app, p, path.join(dest, 'ui', 'tela.json'));
      await typeThenCrash(app, p);

      const again = await launch(profile);
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      assert.deepEqual(
        await again.p.evaluate(() => {
          const t = window.studioTest,
            source = t.assets.sources.get(t.assets.project),
            target = t.getDocument();
          return {
            role: source.role,
            label: source.label,
            own: target.contextProject === t.assets.project,
            readOnly: target.readOnly,
            edited: target.text.includes('Antesx'),
          };
        }),
        { role: 'archive', label: 'Meu Pack.mcpack', own: true, readOnly: false, edited: true },
      );
    },
    async 'rascunhos de dois packs voltam sem abrir uma aba a mais'() {
      const first = await pack('Pack A', { 'ui/editada_a.json': uiText }),
        second = await pack('Pack B', {
          'ui/aaa_primeira.json': '{"namespace":"primeira","main":{"type":"panel"}}',
          'ui/editada_b.json': uiText,
        });
      const { app, p } = await launch('dois-packs');
      await openFile(app, p, path.join(first, 'ui', 'editada_a.json'));
      await edit(p);
      await openFile(app, p, path.join(second, 'ui', 'editada_b.json'));
      await typeThenCrash(app, p);

      const again = await launch('dois-packs');
      await dialog(again.p).waitFor();
      await restoreAll(again.p);
      const names = (await tabs(again.p)).map(tab => tab.replace(/^● /, '').split(' ')[0]).sort();
      assert.deepEqual(names, ['bem_vindo.json', 'editada_a.json', 'editada_b.json']);
    },
    async 'Exemplos Bedrock sem biblioteca: exportar leva só a edição, sem copiar a base'() {
      await withApp(
        'studio-pack-integracao-',
        async t => {
          await openChestFromSamples(t.p);
          await t.typeAfter('"namespace": "r"', ' ');
          const result = await t.exportFolder(path.join(t.temp, 'saida'));
          assert.equal(result.blocked, false, result.text);
          assert(result.folder, result.toast);
          assert.deepEqual((await fs.readdir(path.join(result.folder, 'ui'))).sort(), ['chest_screen.json']);
        },
        undefined,
        { samples: await samples('samples-exportar') },
      );
    },
    async 'rascunho de arquivo de Exemplos Bedrock não transforma a base em pack'() {
      const base = await samples('samples-rascunho');
      process.env.STUDIO_SAMPLES = base;
      try {
        const { app, p } = await launch('exemplos');
        await openChestFromSamples(p);
        await typeThenCrash(app, p);

        const again = await launch('exemplos');
        await dialog(again.p).waitFor();
        await restoreAll(again.p);
        assert.equal(await again.p.evaluate(() => window.studioTest.getDocument().text.includes('Antesx')), true);
        assert.equal(await again.p.evaluate(root => window.studio.reindexProject(root), base), null);
      } finally {
        delete process.env.STUDIO_SAMPLES;
      }
    },
  },
  'pack-integracao-ui',
);
