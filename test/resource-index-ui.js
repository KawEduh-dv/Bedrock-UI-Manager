// TEX-05: arquivo novo, renomeado ou apagado fora do app entra no índice sem reabrir a pasta,
// reabrir por Recentes usa a lista atual e Recarregar recursos fica à vista.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  YELLOW,
  createPack,
  explorerRows,
  image,
  isErrorTile,
  launch,
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  showsColor,
  tempDir,
  until,
  write,
} from './resource-watch-fixture.js';

const root = await tempDir('indice'),
  other = await tempDir('indice-outro');
await createPack(
  root,
  'indice',
  {
    'main.json': {
      namespace: 'indice',
      main: {
        type: 'panel',
        size: [320, 200],
        controls: [
          image('c_novo', 'textures/ui/novo', 10, 10),
          image('c_fundo', 'textures/pasta_nova/fundo', 50, 10),
          image('c_renomear', 'textures/ui/renomear', 90, 10),
          image('c_apagar', 'textures/ui/apagar', 130, 10),
          image('c_mover', 'textures/mover/dentro', 170, 10),
          image('c_recente', 'textures/ui/recente', 210, 10),
          image('c_mesmo', 'textures/ui/mesmo', 250, 10),
        ],
      },
    },
  },
  {
    'textures/ui/renomear.png': png(YELLOW),
    'textures/ui/apagar.png': png(RED),
    'textures/mover/dentro.png': png(GREEN),
    // Bytes depois do fim do PNG são ignorados e deixam folga para trocar a cor sem mudar o tamanho.
    'textures/ui/mesmo.png': Buffer.concat([png(RED), Buffer.alloc(64)]),
  },
);
// utimes grava em milissegundos: a data precisa ser redonda para voltar exatamente igual depois.
const stamp = new Date(Date.now() - 3600000);
await fs.utimes(path.join(root, 'textures', 'ui', 'mesmo.png'), stamp, stamp);
await createPack(other, 'outro', {
  'outro.json': { namespace: 'outro', main: { type: 'panel', size: [320, 200], controls: [] } },
});

const session = await launch('indice'),
  { app, p } = session;
const texture = name => path.join(root, 'textures', 'ui', name);
const tile = async name => isErrorTile((await pixel(p, name)).rgba);
// O contador do Explorador conta o que está em disco, sem reabrir a pasta.
const countMatchesDisk = async () => {
  const entries = await fs.readdir(root, { recursive: true, withFileTypes: true }),
    onDisk = entries.filter(entry => entry.isFile()).length;
  return until(async () => (await p.locator('#filecount').textContent()).startsWith(onDisk + ' '), 4000);
};
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await showsColor(p, 'c_apagar', RED, 8000), 'textura inicial não apareceu');
  assert.ok(await until(() => tile('c_novo'), 4000), 'textura ausente sem ladrilho de erro');

  // Criado fora: a prévia e o Explorador encontram sem reabrir a pasta.
  await write(root, 'textures/ui/novo.png', png(BLUE));
  assert.ok(await showsColor(p, 'c_novo', BLUE, 4000), 'arquivo novo não entrou na prévia');
  assert.ok((await explorerRows(p)).some(row => row.includes('novo.png')), 'arquivo novo fora do Explorador');
  assert.ok(await countMatchesDisk(), 'o contador não seguiu o arquivo novo');

  // Subpasta nova, com a imagem criada depois da pasta.
  await write(root, 'textures/pasta_nova/fundo.png', png(GREEN));
  assert.ok(await showsColor(p, 'c_fundo', GREEN, 4000), 'subpasta nova não entrou na prévia');

  // Renomeado: o nome antigo sai e o novo entra.
  await fs.rename(texture('renomear.png'), texture('renomeado.png'));
  assert.ok(await until(() => tile('c_renomear'), 4000), 'referência ao nome antigo não virou erro');
  const rows = await explorerRows(p);
  assert.ok(rows.some(row => row.includes('renomeado.png')), 'nome novo fora do Explorador');
  assert.ok(!rows.some(row => row.includes('renomear.png')), 'nome antigo segue no Explorador');
  assert.equal(
    await p.evaluate(() => window.studioTest.assets.texturePath('textures/ui/renomeado')?.split(/[\\/]/).at(-1)),
    'renomeado.png',
  );

  // Apagado e restaurado.
  await fs.rm(texture('apagar.png'));
  assert.ok(await until(() => tile('c_apagar'), 4000), 'arquivo apagado não virou erro');
  assert.ok(await countMatchesDisk(), 'o contador não seguiu o arquivo apagado');
  await write(root, 'textures/ui/apagar.png', png(GREEN));
  assert.ok(await showsColor(p, 'c_apagar', GREEN, 4000), 'arquivo restaurado não voltou');

  // Pasta inteira renomeada: o sistema só avisa a pasta, não cada arquivo de dentro.
  await fs.rename(path.join(root, 'textures', 'mover'), path.join(root, 'textures', 'movida'));
  assert.ok(await until(() => tile('c_mover'), 4000), 'pasta renomeada não virou erro');
  assert.ok(
    await until(
      () => p.evaluate(() => !!window.studioTest.assets.texturePath('textures/movida/dentro')),
      4000,
    ),
    'arquivos da pasta renomeada não entraram no índice',
  );

  // Recentes: arquivo criado com outro projeto carregado aparece ao reabrir, sem Abrir pasta.
  await openPack(session, other);
  await write(root, 'textures/ui/recente.png', png(BLUE));
  await p.waitForTimeout(600);
  await p.evaluate(file => window.studioTest.workspaceHome.host.open(file), path.join(root, 'ui', 'main.json'));
  await p.waitForFunction(root => window.studioTest.assets.root === root, await fs.realpath(root), {
    timeout: 10000,
  });
  assert.ok(await showsColor(p, 'c_recente', BLUE, 4000), 'reabrir por Recentes usou a lista velha');
  assert.ok(await countMatchesDisk(), 'reabrir por Recentes manteve o contador velho');

  // Recarregar recursos: comando à vista, lê de novo o que nenhum evento denuncia.
  const mesmo = texture('mesmo.png'),
    before = await fs.stat(mesmo);
  await p.locator('#studio-menu-resources>summary').click();
  const command = p.locator('[data-command-for=reload-resources]');
  await command.waitFor({ state: 'visible', timeout: 4000 });
  await p.keyboard.press('Escape');
  await p.locator('#explorer-reload-resources').waitFor({ state: 'visible', timeout: 4000 });
  const green = png(GREEN);
  await fs.writeFile(mesmo, Buffer.concat([green, Buffer.alloc(before.size - green.length)]));
  await fs.utimes(mesmo, stamp, stamp);
  const after = await fs.stat(mesmo);
  assert.deepEqual([after.size, after.mtimeMs], [before.size, before.mtimeMs], 'o teste precisa manter tamanho e data');
  await p.waitForTimeout(700);
  assert.ok(near((await pixel(p, 'c_mesmo')).rgba, RED), 'arquivo com mesmo tamanho e data não deveria disparar');
  await p.locator('#explorer-reload-resources').click();
  assert.ok(
    await showsColor(p, 'c_mesmo', GREEN, 5000),
    'Recarregar recursos não releu a imagem: ' + JSON.stringify(await pixel(p, 'c_mesmo')),
  );
  const toast = () => p.locator('#toast').textContent();
  assert.ok(
    await until(async () => /^Recursos recarregados\. Novos: \d+ · Alterados: \d+ · Removidos: \d+\.$/.test(await toast()), 30000),
    'a conclusão de Recarregar recursos não apareceu: ' + (await toast()),
  );

  // O comando e o aviso também existem em inglês.
  await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
  assert.ok(
    await until(
      async () => (await p.locator('#explorer-reload-resources').getAttribute('title')) === 'Reload resources',
      4000,
    ),
    'o botão não foi traduzido',
  );
  await p.locator('#explorer-reload-resources').click();
  assert.ok(
    await until(async () => /^Resources reloaded\. New: \d+ · Changed: \d+ · Removed: \d+\.$/.test(await toast()), 30000),
    'o aviso não foi traduzido: ' + (await toast()),
  );
  assert.deepEqual(session.errors, []);
  console.log('PASS arquivo novo, renomeado, apagado, pasta renomeada, Recentes e Recarregar recursos');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  await fs.rm(other, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
