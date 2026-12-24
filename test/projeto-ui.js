// Projeto como conceito do aplicativo: que pasta vira projeto, cada aba com o projeto dela, o que sai na
// exportação, abrir pasta sem pack, Novo pack e a ligação com uma tela do jogo. O nome do cenário filtra
// pela linha de comando.
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { pngBytes, withApp, writePack } from './export-flow-helpers.js';

const only = new RegExp(process.argv[2] || '.');
const scenario = async (name, run, prepare) => {
  if (!only.test(name)) return;
  await withApp('studio-projeto-', run, prepare);
  console.log('PASS ' + name);
};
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
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = bytes => {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const length = Buffer.alloc(4),
    body = Buffer.concat([Buffer.from(type, 'latin1'), data]),
    sum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, sum]);
};
// PNG de uma cor só: basta para comparar o pixel do canvas.
function solidPng([r, g, b], size = 16) {
  const row = Buffer.alloc(1 + size * 4);
  for (let x = 0; x < size; x++) row.set([r, g, b, 255], 1 + x * 4);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size);
  head.writeUInt32BE(size, 4);
  head[8] = 8;
  head[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(size).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const manifestOf = (name, seed) =>
  JSON.stringify({
    format_version: 2,
    header: {
      name,
      description: 'Temporário',
      uuid: seed + '1111111-2222-4333-8444-555555555555',
      version: [1, 0, 0],
      min_engine_version: [1, 21, 0],
    },
    modules: [
      { type: 'resources', uuid: seed + '2222222-2222-4333-8444-555555555555', version: [1, 0, 0] },
    ],
  });
const tela = JSON.stringify(
  { namespace: 'tela', main: { type: 'panel', size: [320, 200], controls: [{ 'x@tela.bloco': {} }] } },
  null,
  2,
);
const bloco = size =>
  JSON.stringify(
    { namespace: 'tela', bloco: { type: 'image', texture: 'textures/ui/marca', size: [size, size] } },
    null,
    2,
  );
async function definitionPack(root, name, seed, size, extra = {}) {
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(root, 'textures', 'ui'), { recursive: true });
  await fs.writeFile(path.join(root, 'manifest.json'), manifestOf(name, seed));
  await fs.writeFile(path.join(root, 'textures', 'ui', 'marca.png'), pngBytes);
  await fs.writeFile(
    path.join(root, 'ui', '_ui_defs.json'),
    JSON.stringify({ ui_defs: ['ui/tela.json', 'ui/bloco.json', ...Object.keys(extra)] }),
  );
  await fs.writeFile(path.join(root, 'ui', 'tela.json'), tela);
  await fs.writeFile(path.join(root, 'ui', 'bloco.json'), bloco(size));
  for (const [relative, text] of Object.entries(extra)) await fs.writeFile(path.join(root, relative), text);
}
async function colorPack(root, name, seed, color) {
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  await fs.mkdir(path.join(root, 'textures', 'ui'), { recursive: true });
  await fs.writeFile(path.join(root, 'manifest.json'), manifestOf(name, seed));
  await fs.writeFile(path.join(root, 'textures', 'ui', 'logo.png'), solidPng(color));
  await fs.writeFile(path.join(root, 'ui', '_ui_defs.json'), '{"ui_defs":["ui/logo_tela.json"]}');
  await fs.writeFile(
    path.join(root, 'ui', 'logo_tela.json'),
    JSON.stringify(
      {
        namespace: 'logo_tela',
        main: {
          type: 'panel',
          size: [200, 200],
          controls: [{ logo: { type: 'image', texture: 'textures/ui/logo', size: [64, 64] } }],
        },
      },
      null,
      2,
    ),
  );
}
// Base vanilla pequena no perfil de teste, instalada como a Biblioteca Vanilla instala.
async function vanillaBase(profile) {
  const id = 'library-abc123',
    root = path.join(profile, 'vanilla', id),
    files = {
      'ui/hud_screen.json': JSON.stringify({
        namespace: 'hud',
        'hud_screen@common.base_screen': { $screen_content: 'hud.hud_content' },
        hud_content: { type: 'panel', controls: [{ 'root_panel@hud.root_panel': {} }] },
        root_panel: { type: 'panel', controls: [] },
      }),
      'ui/pause_screen.json': JSON.stringify({
        namespace: 'pause',
        'pause_screen@common.base_screen': { $screen_content: 'pause.pause_screen_content' },
        lista: { type: 'panel', controls: [] },
        pause_screen_content: { type: 'panel', controls: [] },
      }),
    };
  await fs.mkdir(path.join(root, 'ui'), { recursive: true });
  for (const [relative, text] of Object.entries(files)) await fs.writeFile(path.join(root, relative), text);
  await fs.writeFile(
    path.join(root, 'library-index.json'),
    JSON.stringify({ label: 'Base de teste', files: Object.keys(files).map(relative => ({ relative })) }),
  );
  await fs.writeFile(path.join(profile, 'resource-sources.json'), JSON.stringify({ sources: [], vanillaId: id }));
}
const settled = t =>
  t.p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'), null, {
    timeout: 60000,
  });
const inFolder = (file, root) =>
  file?.replaceAll('\\', '/').toLowerCase().startsWith(root.replaceAll('\\', '/').toLowerCase() + '/');
const activeFile = t => t.p.evaluate(() => window.studioTest.getDocument().path);
const activeProject = t => t.p.evaluate(() => window.studioTest.assets.project ?? null);
const waitActive = async (t, root, relative) => {
  const file = path.join(root, ...relative.split('/'));
  await t.p.waitForFunction(
    file => window.studioTest.getDocument().path?.toLowerCase() === file.toLowerCase(),
    file,
    { timeout: 30000 },
  );
  await settled(t);
};
// Clique na linha do Explorador.
const openRow = async (t, root, relative) => {
  await t.p.locator(`button.addon-file-row[aria-label="${relative}"]`).click();
  await waitActive(t, root, relative);
};
// Clique na aba pelo arquivo dela.
const clickTab = async (t, root, relative) => {
  await t.p.evaluate(
    file => {
      const tab = [...document.querySelectorAll('#tabs .tab')].find(row =>
        row.title.toLowerCase().startsWith(file.toLowerCase()),
      );
      if (!tab) throw Error('Aba não encontrada: ' + file);
      tab.click();
    },
    path.join(root, ...relative.split('/')),
  );
  await waitActive(t, root, relative);
};
const openDialogFile = async (t, file) => {
  await t.stubOpen(file);
  await t.menu('open');
  await t.p.waitForFunction(
    file => window.studioTest.getDocument().path?.toLowerCase() === file.toLowerCase(),
    file,
    { timeout: 30000 },
  );
  await settled(t);
};
const blockSize = t =>
  t.p.evaluate(() => {
    const row = window.studioTest.getScene().items.find(item => item.value.type === 'image');
    return row && [row.w, row.h];
  });
const pixelOf = (t, name) =>
  t.p.evaluate(name => {
    const test = window.studioTest,
      preview = test.getPreview(),
      node = test.getScene().items.find(item => (item.runtimeName || item.name) === name),
      scale = preview.coordinates().drawing,
      data = preview.canvas
        .getContext('2d')
        .getImageData(
          Math.floor((node.x + node.w / 2) * scale[0]),
          Math.floor((node.y + node.h / 2) * scale[3]),
          1,
          1,
        ).data;
    return [...data];
  }, name);
const waitPixel = async (t, name, [r, g, b]) => {
  const near = (a, b) => Math.abs(a - b) <= 8;
  let last;
  for (let i = 0; i < 60; i++) {
    last = await pixelOf(t, name);
    if (near(last[0], r) && near(last[1], g) && near(last[2], b)) return last;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail('Pixel de ' + name + ' ficou ' + last + ', esperado ' + [r, g, b]);
};
const explorerHeading = t => t.p.locator('.addon-source-heading').textContent();

await scenario('JSON solto em pasta sem manifest não vira projeto', async t => {
  const desk = path.join(t.temp, 'Area de trabalho');
  await fs.mkdir(path.join(desk, 'textures'), { recursive: true });
  await fs.mkdir(path.join(desk, 'Trabalho', 'UI nova'), { recursive: true });
  await fs.mkdir(path.join(desk, 'Pessoal'), { recursive: true });
  await fs.writeFile(path.join(desk, 'textures', 'foto.png'), pngBytes);
  await fs.writeFile(path.join(desk, 'Pessoal', 'senhas.txt'), 'nao deveria sair daqui');
  await fs.writeFile(path.join(desk, 'Pessoal', 'curriculo.docx'), 'x');
  const file = path.join(desk, 'Trabalho', 'UI nova', 'tela.json');
  await fs.writeFile(file, JSON.stringify({ namespace: 'tela', main: { type: 'panel', size: [10, 10] } }));
  await openDialogFile(t, file);
  assert.equal(await activeProject(t), null, 'a pasta ancestral não vira projeto sozinha');
  assert.match(await t.p.locator('#filecount').textContent(), /Sem addon aberto/);
  const result = await t.exportFolder(path.join(t.temp, 'saida'));
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /Cópia nova, sem pack aberto/);
  assert.match(result.text, /Nenhuma tela do jogo abre a UI/, 'quem exporta sem pack também fica sabendo');
  assert.deepEqual((await walk(result.folder)).sort(), ['manifest.json', 'ui/_ui_defs.json', 'ui/tela.json']);
});

await scenario('JSON de pasta com manifest adota o pack e diz isso', async t => {
  const root = path.join(t.temp, 'RP');
  await writePack(root);
  await openDialogFile(t, path.join(root, 'ui', 'tela.json'));
  assert(inFolder((await activeProject(t)) + '/x', root), 'o pack do arquivo vira projeto');
  assert.match(await t.toast(), /Projeto ativo agora: RP/);
});

await scenario('pasta aberta de propósito: arquivo estranho fica de fora e só entra confirmando', async t => {
  const desk = path.join(t.temp, 'Pasta');
  await writePack(desk);
  await fs.mkdir(path.join(desk, 'Pessoal'), { recursive: true });
  await fs.writeFile(path.join(desk, 'Pessoal', 'senhas.txt'), 'nao deveria sair daqui');
  await fs.writeFile(path.join(desk, 'Pessoal', 'curriculo.docx'), 'x');
  await t.openFolder(desk);
  const mcpack = path.join(t.temp, 'saida.mcpack'),
    first = await t.exportZip(mcpack);
  assert.equal(first.blocked, false, first.text);
  assert.match(first.text, /Pessoal\/senhas\.txt/, 'o resumo lista o que ficou de fora');
  assert.match(first.text, /Pessoal\/curriculo\.docx/);
  assert.match(first.text, /Pack: Pasta/, 'o resumo diz qual pack sai');
  assert.match(first.text, /Arquivos que saem: \d+/, 'o resumo diz quantos arquivos saem');
  assert.match((await t.saveDialogs())[0], /Pasta\.zip$/, 'o diálogo sugere o nome do pack');
  const files = Object.keys(await t.zipEntries(mcpack));
  assert(!files.some(name => name.startsWith('Pessoal/')), files.join());
  assert(files.includes('ui/tela.json') && files.includes('textures/ui/foo.png'), files.join());

  const folder = await t.exportFolder(path.join(t.temp, 'pasta-saida'));
  assert.match(folder.text, /Pessoal\/senhas\.txt/);
  assert(!(await walk(folder.folder)).some(name => name.startsWith('Pessoal/')));

  // Confirmando no resumo, o arquivo entra.
  await t.stubSave(path.join(t.temp, 'com-tudo.zip'));
  await t.p.locator('#resources').evaluate(button => button.click());
  await t.p.locator('#export-zip').click();
  const dialog = t.p.getByRole('dialog', { name: 'Compatibilidade da exportação', exact: true });
  await dialog.getByRole('checkbox', { name: 'Incluir mesmo assim', exact: true }).check();
  await dialog.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await t.p.waitForFunction(() => /ZIP exportado/.test(document.getElementById('toast').textContent));
  const all = Object.keys(await t.zipEntries(path.join(t.temp, 'com-tudo.zip')));
  assert(all.includes('Pessoal/senhas.txt'), all.join());
});

await scenario('aba de outro pack resolve as definições dela e o projeto acompanha a aba', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B');
  await definitionPack(A, 'Pack A', 'a', 40, {
    'ui/so_em_a.json': JSON.stringify({ namespace: 'soa', main: { type: 'panel', size: [50, 50] } }),
  });
  await definitionPack(B, 'Pack B', 'b', 90);
  await t.openFolder(A);
  await openRow(t, A, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [40, 40]);

  await t.openFolder(B);
  await settled(t);
  await openRow(t, B, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [90, 90]);
  assert.equal(await explorerHeading(t), 'Pack B');

  await clickTab(t, A, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [40, 40], 'a aba de A mostra 40x40');
  assert(inFolder((await activeProject(t)) + '/x', A), 'a aba ativa o projeto dela');
  assert.equal(await explorerHeading(t), 'Pack A', 'o Explorador acompanha a aba');
  assert.match(await t.toast(), /Projeto ativo: Pack A/);

  // Documento sem arquivo também é de um pack: a definição dele não vaza para a aba do outro.
  await t.p.evaluate(() =>
    window.studioTest.addDocument({
      name: 'novo_em_a.json',
      text: JSON.stringify({
        namespace: 'tela',
        bloco: { type: 'image', texture: 'textures/ui/marca', size: [7, 7] },
      }),
    }),
  );
  await clickTab(t, B, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [90, 90]);

  const labels = await t.p.evaluate(() =>
    [...document.querySelectorAll('#tabs .tab')]
      .map(tab => tab.textContent)
      .filter(text => text.includes('tela.json')),
  );
  assert.equal(new Set(labels).size, 2, 'abas homônimas se distinguem: ' + labels.join(' | '));
  assert(labels.some(text => text.includes('Pack A')) && labels.some(text => text.includes('Pack B')));

  // Edição de B sem salvar, depois aba de A: exportar leva só A e diz o que ficou.
  await t.typeAfter('"main": {', ' "$edicao_b": 1,');
  await t.p.locator('#visual').click();
  await openDialogFile(t, path.join(A, 'ui', 'so_em_a.json'));
  assert(inFolder((await activeProject(t)) + '/x', A), 'abrir arquivo de A traz o projeto de A');
  assert.match(await t.toast(), /Projeto ativo agora: Pack A/, 'a troca de projeto não é silenciosa');

  const zip = path.join(t.temp, 'saida.zip'),
    result = await t.exportZip(zip),
    entries = await t.zipEntries(zip);
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /Pack A/);
  assert.match(result.text, /tela\.json/, 'o resumo cita a aba de outro pack que ficou de fora');
  assert.equal(JSON.parse(Buffer.from(entries['manifest.json']).toString()).header.name, 'Pack A');
  assert(entries['ui/so_em_a.json']);
  assert(!Buffer.from(entries['ui/tela.json']).toString().includes('edicao_b'));

  const folder = await t.exportFolder(path.join(t.temp, 'pasta-saida'));
  assert.equal(
    JSON.parse(await fs.readFile(path.join(folder.folder, 'manifest.json'), 'utf8')).header.name,
    'Pack A',
  );
  assert(!(await fs.readFile(path.join(folder.folder, 'ui', 'tela.json'), 'utf8')).includes('edicao_b'));
  assert.equal(await fs.readFile(path.join(B, 'ui', 'tela.json'), 'utf8'), tela, 'nada foi salvo em B');
});

await scenario('com a preparação em segundo plano ligada a aba também resolve o pack dela', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B');
  await definitionPack(A, 'Pack A', 'a', 40);
  await definitionPack(B, 'Pack B', 'b', 90);
  // Ligada é o padrão de quem usa o aplicativo.
  await t.p.evaluate(() => window.studioTest.settings.set('preload', true));
  await t.openFolder(A);
  await openRow(t, A, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [40, 40]);
  await t.openFolder(B);
  await settled(t);
  await openRow(t, B, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [90, 90]);
  for (let round = 0; round < 3; round++) {
    await clickTab(t, A, 'ui/tela.json');
    assert.deepEqual(await blockSize(t), [40, 40], 'volta ' + round);
    await clickTab(t, B, 'ui/tela.json');
    assert.deepEqual(await blockSize(t), [90, 90], 'volta ' + round);
  }
  // A aba com alteração sem salvar passa pelo mesmo caminho.
  await t.typeAfter('"main": {', ' "$b": 1,');
  await t.p.locator('#visual').click();
  await clickTab(t, A, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [40, 40], 'com aba de B sem salvar');
});

await scenario('índice que muda no meio da preparação da prévia não vira erro', async t => {
  const failure = await t.p.evaluate(async () => {
    const test = window.studioTest,
      worker = test.preparationWorker,
      init = worker.init;
    // Reindexar o pack, como Exportar e Salvar fazem, muda o registro no meio da preparação.
    worker.init = async function (...args) {
      const result = await init.apply(this, args);
      test.registry.set([...test.registry.documents, { namespace: 'novo_no_indice' }]);
      return result;
    };
    try {
      await test.prepareOpen(async () =>
        test.addDocument({
          name: 'preparando.json',
          text: JSON.stringify({ namespace: 'preparando', main: { type: 'panel', size: [10, 10] } }),
        }),
      );
      return null;
    } catch (error) {
      return error.message;
    } finally {
      worker.init = init;
    }
  });
  assert.equal(failure, null);
  await settled(t);
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().name), 'preparando.json');
});

await scenario('abrir outro pack tira o foco da aba do pack anterior', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B'),
    C = path.join(t.temp, 'Só imagens');
  await definitionPack(A, 'Pack A', 'a', 40);
  await definitionPack(B, 'Pack B', 'b', 90);
  await fs.mkdir(path.join(C, 'textures', 'ui'), { recursive: true });
  await fs.writeFile(path.join(C, 'textures', 'ui', 'foto.png'), pngBytes);
  await t.openFolder(A);
  await openRow(t, A, 'ui/bloco.json');
  // A primeira UI do catálogo de B abre no lugar da aba de A, que continua aberta.
  await t.openFolder(B);
  await settled(t);
  await waitActive(t, B, 'ui/tela.json');
  assert.deepEqual(await blockSize(t), [90, 90], 'a aba em foco nunca fica com as definições de outro pack');
  assert.doesNotMatch(await t.p.locator('#status').textContent(), /Indexando/);
  // Reabrir A volta para a aba que já é de A, sem abrir outra.
  const tabs = await t.p.locator('#tabs .tab').count();
  await t.openFolder(A);
  await settled(t);
  await waitActive(t, A, 'ui/bloco.json');
  assert.equal(await t.p.locator('#tabs .tab').count(), tabs);
  // Pack sem nenhuma UI: a aba de boas-vindas, que não é de pack nenhum, recebe o foco.
  await t.openFolder(C);
  await settled(t);
  await t.p.waitForFunction(() => window.studioTest.getDocument().name === 'bem_vindo.json', null, {
    timeout: 30000,
  });
  assert.equal(await explorerHeading(t), 'Só imagens');
});

await scenario('fechar a aba leva ao projeto da aba que sobrou', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B');
  await definitionPack(A, 'Pack A', 'a', 40);
  await definitionPack(B, 'Pack B', 'b', 90);
  await t.openFolder(A);
  await openRow(t, A, 'ui/tela.json');
  await t.openFolder(B);
  await settled(t);
  await openRow(t, B, 'ui/bloco.json');
  await clickTab(t, B, 'ui/tela.json');
  await clickTab(t, A, 'ui/tela.json');
  // Fecha as abas de A, e a de B que fica à direita recebe o foco.
  await t.p.evaluate(() => {
    const test = window.studioTest,
      tabs = [...document.querySelectorAll('#tabs .tab')];
    test.closeTab(tabs.findIndex(tab => tab.classList.contains('active')));
  });
  await settled(t);
  await t.p.waitForFunction(
    root => window.studioTest.assets.project?.toLowerCase() === root.toLowerCase(),
    B,
    { timeout: 30000 },
  );
  assert(inFolder(await activeFile(t), B));
  assert.deepEqual(await blockSize(t), [90, 90]);
  assert.equal(await explorerHeading(t), 'Pack B');

  // Fechar aba de fora do foco não tira o foco da aba aberta.
  await openRow(t, B, 'ui/bloco.json');
  await t.p.evaluate(() => window.studioTest.closeTab(0));
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().name), 'bloco.json');
});

await scenario('documento sem pack salvo dentro do pack passa a ser dele', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B'),
    file = path.join(A, 'ui', 'salvo.json');
  await definitionPack(A, 'Pack A', 'a', 40);
  await definitionPack(B, 'Pack B', 'b', 90);
  await t.openFolder(A);
  await t.stubSave(file);
  await t.ctrlS();
  await t.p.waitForFunction(
    file => window.studioTest.getDocument().path?.toLowerCase() === file.toLowerCase(),
    file,
    { timeout: 30000 },
  );
  await t.openFolder(B);
  await settled(t);
  await waitActive(t, B, 'ui/tela.json');
  await clickTab(t, A, 'ui/salvo.json');
  assert(inFolder((await activeProject(t)) + '/x', A), 'a aba agora traz o pack onde foi salva');
});

await scenario('pack apagado do disco: a aba abre, avisa, e exportar não sai com outro pack', async t => {
  const A = path.join(t.temp, 'Pack A'),
    B = path.join(t.temp, 'Pack B');
  await definitionPack(A, 'Pack A', 'a', 40);
  await definitionPack(B, 'Pack B', 'b', 90);
  await t.openFolder(A);
  await openRow(t, A, 'ui/tela.json');
  await t.openFolder(B);
  await settled(t);
  await fs.rm(A, { recursive: true, force: true });
  await clickTab(t, A, 'ui/tela.json');
  assert.match(await t.toast(), /pasta do pack não foi encontrada/);
  assert.match(await t.toast(), /Pack A/);
  await t.stubSave(path.join(t.temp, 'nao-deve-sair.zip'));
  await t.p.locator('#resources').evaluate(button => button.click());
  await t.p.locator('#export-zip').click();
  await t.p.waitForFunction(() =>
    /pasta do pack não foi encontrada/.test(document.getElementById('toast').textContent),
  );
  assert.equal(await t.p.getByRole('dialog', { name: 'Compatibilidade da exportação' }).count(), 0);
  assert(!(await exists(path.join(t.temp, 'nao-deve-sair.zip'))));
});

await scenario('abrir Exemplos Bedrock e depois um pack mantém a base vanilla', async t => {
  const root = path.join(t.temp, 'RP'),
    vanillaSources = () =>
      t.p.evaluate(
        () => [...window.studioTest.assets.sources.values()].filter(row => row.role === 'vanilla').length,
      );
  await writePack(root);
  assert.equal(await vanillaSources(), 1);
  await t.p.evaluate(() => document.getElementById('samples').click());
  await t.p.waitForFunction(() => window.studioTest.assets.project);
  // BLD-21: aberta pelo botão, a base continua vanilla no renderer, como o processo principal a registra.
  assert.equal(await vanillaSources(), 1, 'a base aberta para consulta continua vanilla');
  await t.openFolder(root);
  await settled(t);
  assert.equal(await vanillaSources(), 1, 'a base volta quando outro pack abre');
  assert(await t.p.evaluate(() => window.studioTest.assets.documents.some(data => data.namespace === 'hud')));
}, vanillaBase);

await scenario('dois packs com o mesmo caminho: cada aba mostra a textura do pack dela', async t => {
  const red = [255, 0, 0],
    blue = [0, 0, 255],
    A = path.join(t.temp, 'Vermelho'),
    B = path.join(t.temp, 'Azul');
  await colorPack(A, 'Vermelho', 'a', red);
  await colorPack(B, 'Azul', 'b', blue);
  await t.openFolder(A);
  await openRow(t, A, 'ui/logo_tela.json');
  await waitPixel(t, 'logo', red);
  await t.openFolder(B);
  await settled(t);
  await openRow(t, B, 'ui/logo_tela.json');
  await waitPixel(t, 'logo', blue);
  for (let round = 0; round < 3; round++) {
    await clickTab(t, A, 'ui/logo_tela.json');
    await waitPixel(t, 'logo', red);
    assert.equal(
      await t.p.evaluate(() => window.studioTest.assets.imageStatus.get('textures/ui/logo')?.state),
      'ready',
    );
    await clickTab(t, B, 'ui/logo_tela.json');
    await waitPixel(t, 'logo', blue);
  }
  // Pelo menu de arquivos abertos, sem passar pela aba.
  await t.typeAfter('"main": {', ' "$a": 1,');
  await t.p.locator('#visual').click();
  await clickTab(t, A, 'ui/logo_tela.json');
  await waitPixel(t, 'logo', red);
  await t.p.evaluate(() =>
    document.dispatchEvent(new CustomEvent('studio-activity', { detail: 'changes' })),
  );
  await t.p.getByRole('button', { name: /logo_tela\.json · Abrir/ }).click();
  await waitActive(t, B, 'ui/logo_tela.json');
  await waitPixel(t, 'logo', blue);
  assert.equal(await explorerHeading(t), 'Azul');
});

await scenario('pasta vazia ou sem pack explica o que aconteceu', async t => {
  const empty = path.join(t.temp, 'vazia'),
    plain = path.join(t.temp, 'sem_pack'),
    parent = path.join(t.temp, 'colecao'),
    broken = path.join(t.temp, 'quebrado'),
    good = path.join(t.temp, 'bom');
  await fs.mkdir(empty, { recursive: true });
  await fs.mkdir(path.join(plain, 'fotos'), { recursive: true });
  await fs.writeFile(path.join(plain, 'fotos', 'praia.png'), pngBytes);
  await writePack(path.join(parent, 'pack_um'));
  await writePack(path.join(parent, 'pack_dois'));
  await writePack(broken);
  await fs.writeFile(path.join(broken, 'manifest.json'), '{ "format_version": 2, ');
  await writePack(good);

  await t.openFolder(empty);
  let message = await t.toast();
  assert.doesNotMatch(message, /Recursos indexados/);
  assert.match(message, /vazia/i);
  assert.match(message, /manifest\.json/, 'diz qual pasta escolher');
  assert.match(message, /Novo pack/);
  assert.equal(await activeProject(t), null, 'pasta vazia não vira projeto');

  await t.openFolder(plain);
  message = await t.toast();
  assert.doesNotMatch(message, /Recursos indexados/);
  assert.match(message, /manifest\.json/);
  assert.match(message, /ui\//);
  assert.match(message, /textures\//);
  assert.equal(
    await t.p.locator('.addon-source-note').textContent(),
    message,
    'o Explorador continua dizendo depois que o aviso rápido some',
  );

  await t.openFolder(parent);
  message = await t.toast();
  assert.match(message, /pack_dois/, 'aponta as pastas de pack que estão dentro');
  assert.match(message, /pack_um/);

  await t.openFolder(broken);
  message = await t.toast();
  assert.match(message, /manifest\.json/, 'o manifest inválido é citado');
  assert.match(message, /linha 1/);

  await t.openFolder(good);
  message = await t.toast();
  assert.match(message, /Pack aberto: bom/);
  assert.match(message, /5 arquivos/, 'conta só o que é do pack, sem a base vanilla');
  assert.match(message, /ui\/tela\.json/, 'sugere o primeiro arquivo de UI');
  assert.match(await t.p.locator('#status').textContent(), /Pronto/, 'o status não fica em Indexando');
  assert.equal(await t.p.locator('.addon-source-note').count(), 0, 'pack certo não fica com aviso');
});

// Pela tela Início, como a pessoa faz. Devolve a pasta do pack criado.
async function createThroughHome(t, parent) {
  await fs.mkdir(parent, { recursive: true });
  await t.p.locator('#studio-menu-file>summary').click();
  await t.p.locator('#workspace-home-open').click();
  await t.p.locator('#workspace-home').getByRole('button', { name: 'Novo pack', exact: true }).click();
  const dialog = t.p.getByRole('dialog', { name: 'Novo pack', exact: true });
  await dialog.waitFor({ timeout: 5000 });
  await dialog.getByLabel('Nome do pack', { exact: true }).fill('Meu Pack de Interface');
  await dialog.getByLabel('Descrição', { exact: true }).fill('Interface de teste');
  await dialog.getByLabel('Nome da primeira UI', { exact: true }).fill('Minha Tela');
  await t.stubOpen(parent);
  await dialog.getByRole('button', { name: 'Escolher pasta', exact: true }).click();
  await t.p.waitForFunction(
    () => /Meu Pack de Interface/.test(document.querySelector('.new-pack-destination').textContent),
    null,
    { timeout: 5000 },
  );
  await dialog.getByRole('button', { name: 'Criar pack', exact: true }).click();
  const root = path.join(parent, 'Meu Pack de Interface');
  await waitActive(t, root, 'ui/minha_tela.json');
  return root;
}

await scenario('Novo pack cria manifest, catálogo, pastas e abre a primeira UI', async t => {
  const root = await createThroughHome(t, path.join(t.temp, 'meus packs'));
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(manifest.format_version, 2);
  assert.equal(manifest.header.name, 'Meu Pack de Interface');
  assert.equal(manifest.header.description, 'Interface de teste');
  assert.match(manifest.header.uuid, /^[0-9a-f-]{36}$/);
  assert.equal(manifest.modules[0].type, 'resources');
  assert.notEqual(manifest.modules[0].uuid, manifest.header.uuid);
  assert.deepEqual(Object.keys(manifest.metadata.generated_with), ['bedrock_ui_manager']);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, 'ui', '_ui_defs.json'), 'utf8')), {
    ui_defs: ['ui/minha_tela.json'],
  });
  assert((await fs.stat(path.join(root, 'textures', 'ui'))).isDirectory(), 'a pasta textures/ui existe');
  assert.equal(await explorerHeading(t), 'Meu Pack de Interface');
  assert.equal(await t.p.evaluate(() => document.getElementById('workspace-home').hidden), true);
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().dirty), false);
  assert.match(await t.toast(), /Pack criado/);
});

await scenario('Novo pack recusa pasta com arquivos, nome do jogo e nome vazio, e explica', async t => {
  const parent = path.join(t.temp, 'meus packs'),
    taken = path.join(parent, 'Ocupado');
  await fs.mkdir(taken, { recursive: true });
  await fs.writeFile(path.join(taken, 'nota.txt'), 'x');
  await t.p.locator('#studio-menu-file>summary').click();
  await t.p.locator('[data-command-for="new-pack"]').click();
  const dialog = t.p.getByRole('dialog', { name: 'Novo pack', exact: true }),
    alert = dialog.getByRole('alert'),
    create = dialog.getByRole('button', { name: 'Criar pack', exact: true });
  await create.click();
  assert.match(await alert.textContent(), /Dê um nome/);
  await dialog.getByLabel('Nome do pack', { exact: true }).fill('Ocupado');
  await create.click();
  assert.match(await alert.textContent(), /Escolha a pasta/);
  await t.stubOpen(parent);
  await dialog.getByRole('button', { name: 'Escolher pasta', exact: true }).click();
  await t.p.waitForFunction(
    () => /Ocupado/.test(document.querySelector('.new-pack-destination').textContent),
    null,
    { timeout: 5000 },
  );
  await dialog.getByLabel('Nome da primeira UI', { exact: true }).fill('hud screen');
  await create.click();
  assert.match(await alert.textContent(), /já é um arquivo do jogo/);
  await dialog.getByLabel('Nome da primeira UI', { exact: true }).fill('tela');
  await create.click();
  await t.p.waitForFunction(() => /Já existe/.test(document.querySelector('.new-pack-problem').textContent));
  assert.deepEqual(await fs.readdir(taken), ['nota.txt'], 'nada foi escrito na pasta que já existia');
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  assert.equal(await activeProject(t), null);
}, vanillaBase);

await scenario('Novo pack, desenhar, imagem, ligar à tela e exportar sem preparo manual', async t => {
  const image = path.join(t.temp, 'logo.png');
  await fs.writeFile(image, pngBytes);
  const root = await createThroughHome(t, path.join(t.temp, 'meus packs'));

  // Desenha com a ferramenta, importa a imagem para o controle selecionado e salva.
  await t.p.getByRole('button', { name: 'Desenhar imagem', exact: true }).click();
  const [from, to] = await t.p.evaluate(() => {
    const coordinates = window.studioTest.getPreview().coordinates();
    return [coordinates.toClient({ x: 90, y: 60 }), coordinates.toClient({ x: 150, y: 120 })];
  });
  await t.p.mouse.move(from.x, from.y);
  await t.p.mouse.down();
  await t.p.mouse.move(to.x, to.y, { steps: 6 });
  await t.p.mouse.up();
  await t.p.waitForFunction(() =>
    window.studioTest.getScene().items.some(item => item.value.type === 'image'),
  );
  await t.stubOpen(image);
  await t.p.locator('#resources').evaluate(button => button.click());
  await t.p.locator('#custom-image-path').fill('textures/ui/logo_importado.png');
  await t.p.locator('#import-image').click();
  await t.p.waitForFunction(() => /Imagem adicionada/.test(document.getElementById('toast').textContent));
  await t.p.locator('#close-resources').click();
  assert.match(
    await t.p.evaluate(() => window.studioTest.getDocument().text),
    /textures\/ui\/logo_importado/,
    'a imagem importada vai para o controle desenhado',
  );
  await t.p.evaluate(() => window.studioTest.clearPreviewSelection());
  await t.p.getByRole('button', { name: 'Desenhar texto', exact: true }).click();
  const [left, right] = await t.p.evaluate(() => {
    const coordinates = window.studioTest.getPreview().coordinates();
    return [coordinates.toClient({ x: 160, y: 60 }), coordinates.toClient({ x: 280, y: 80 })];
  });
  await t.p.mouse.move(left.x, left.y);
  await t.p.mouse.down();
  await t.p.mouse.move(right.x, right.y, { steps: 6 });
  await t.p.mouse.up();
  await t.p.waitForFunction(() =>
    window.studioTest.getScene().items.some(item => item.value.type === 'label'),
  );
  await t.ctrlS();
  await t.waitSaved('minha_tela.json');

  // Liga à tela do jogo pelo assistente.
  await t.menu('link-screen');
  const link = t.p.getByRole('dialog', { name: 'Ligar a uma tela do jogo', exact: true });
  await link.waitFor({ timeout: 5000 });
  assert.match(await link.innerText(), /não validad/i, 'o assistente diz que não foi validado no jogo');
  assert.equal(await link.getByLabel('Tela do jogo', { exact: true }).inputValue(), 'ui/hud_screen.json');
  assert.equal(await link.getByLabel('Controle da tela', { exact: true }).inputValue(), 'root_panel');
  await link.getByLabel('Tela do jogo', { exact: true }).selectOption('ui/pause_screen.json');
  assert.equal(
    await link.getByLabel('Controle da tela', { exact: true }).inputValue(),
    'pause_screen_content',
    'cada tela sugere o conteúdo que ela mesma declara',
  );
  await link.getByLabel('Tela do jogo', { exact: true }).selectOption('ui/hud_screen.json');
  assert.match(await link.locator('pre').textContent(), /ui\/hud_screen\.json[\s\S]*insert_front/);
  await link.getByRole('button', { name: 'Ligar à tela', exact: true }).click();
  await t.p.waitForFunction(() => /não validad/i.test(document.getElementById('toast').textContent));
  const override = await fs.readFile(path.join(root, 'ui', 'hud_screen.json'), 'utf8');
  assert.match(override, /\/\/ .*não validada no jogo/i);
  assert.match(override, /"root_panel"/);
  assert.match(override, /"array_name": "controls"/);
  assert.match(override, /"operation": "insert_front"/);
  assert.match(override, /"minha_tela_main@minha_tela\.main": \{\}/);
  await t.p.locator('button.addon-file-row[aria-label="ui/hud_screen.json"]').waitFor({ timeout: 5000 });

  const zip = path.join(t.temp, 'pronto.mcpack'),
    result = await t.exportZip(zip),
    entries = await t.zipEntries(zip);
  assert.equal(result.blocked, false, result.text);
  assert.match(result.text, /não validad/i, 'o resumo lembra que a ligação não foi validada');
  assert.doesNotMatch(result.text, /Nenhuma tela do jogo/);
  assert(entries['manifest.json'] && entries['ui/minha_tela.json']);
  assert(entries['textures/ui/logo_importado.png']);
  assert.equal(Buffer.from(entries['ui/hud_screen.json']).toString(), override);
  assert.deepEqual(JSON.parse(Buffer.from(entries['ui/_ui_defs.json']).toString()), {
    ui_defs: ['ui/minha_tela.json'],
  });

  // A prévia da própria tela já mostra a UI ligada.
  await openRow(t, root, 'ui/hud_screen.json');
  assert(
    await t.p.evaluate(() =>
      window.studioTest.getScene().items.some(item => item.runtimeName === 'minha_tela_main'),
    ),
    'a tela aberta no aplicativo mostra a UI do pack',
  );
}, vanillaBase);

await scenario('ligação: sem pack explica, aba aberta recebe o trecho, e ligar de novo não repete', async t => {
  await t.menu('link-screen');
  await t.p.waitForFunction(() => /Abra um pack/.test(document.getElementById('toast').textContent));
  const root = path.join(t.temp, 'RP'),
    file = path.join(root, 'ui', 'hud_screen.json');
  await writePack(root);
  await fs.writeFile(file, '// meu comentario\n{ "hud_content": { "alpha": 1 } }\n');
  await t.openFolder(root);
  await openRow(t, root, 'ui/hud_screen.json');
  await t.typeAfter('"alpha": 1', ', "$edicao": 2');
  const open = () => t.p.getByRole('dialog', { name: 'Ligar a uma tela do jogo', exact: true }),
    link = async () => {
      await t.menu('link-screen');
      await open().waitFor({ timeout: 5000 });
      await open().getByLabel('UI do pack', { exact: true }).selectOption({ label: 'tela.main' });
      await open().getByRole('button', { name: 'Ligar à tela', exact: true }).click();
      await open().waitFor({ state: 'detached', timeout: 5000 });
    };
  await link();
  await t.p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  const saved = await fs.readFile(file, 'utf8');
  assert.match(saved, /\/\/ meu comentario/, 'o comentário da pessoa fica');
  assert.match(saved, /"\$edicao": 2/, 'a edição da aba sai junto');
  assert.match(saved, /"tela_main@tela\.main": \{\}/);
  assert.equal(await t.p.evaluate(() => window.studioTest.getDocument().text), saved);
  await link();
  await t.p.waitForFunction(() => /já está ligada/.test(document.getElementById('toast').textContent));
  assert.equal(await fs.readFile(file, 'utf8'), saved, 'ligar de novo não muda o arquivo');
}, vanillaBase);
