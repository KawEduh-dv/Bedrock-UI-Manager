// TEX-21: um único watcher por fonte, sem vazamento nas trocas de aba, sem prender a pasta
// do pack e sem atrapalhar o salvamento atômico de outros programas.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BLUE,
  GREEN,
  RED,
  createPack,
  image,
  launch,
  openFromExplorer,
  openPack,
  openTab,
  pixel,
  png,
  showsColor,
  sleep,
  tempDir,
  until,
  writeAtomic,
} from './resource-watch-fixture.js';

const base = await tempDir('vazamento'),
  root = path.join(base, 'pack');
// Arquivos grandes alongam o trabalho de cada evento, a janela em que watchers antigos escapavam.
const big = Buffer.alloc(12 * 1048576, 7);
const documents = {
  'um.json': {
    namespace: 'um',
    main: {
      type: 'panel',
      size: [320, 200],
      controls: ['a', 'b'].map((n, i) => image(n, 'textures/um/' + n, 10 + i * 36, 10)),
    },
  },
  'dois.json': {
    namespace: 'dois',
    main: {
      type: 'panel',
      size: [320, 200],
      controls: ['e', 'f'].map((n, i) => image(n, 'textures/dois/' + n, 10 + i * 36, 10)),
    },
  },
};
await createPack(root, 'vazamento', documents, {
  'textures/um/a.png': Buffer.concat([png(RED), big]),
  'textures/um/b.png': Buffer.concat([png(RED), big]),
  'textures/dois/e.png': Buffer.concat([png(GREEN), big]),
  'textures/dois/f.png': Buffer.concat([png(GREEN), big]),
  'textures/alvo.png': png(RED),
});

const session = await launch('vazamento'),
  { app, p } = session;
const handles = () =>
  app.evaluate(() => process.getActiveResourcesInfo().filter(name => /FSEvent/i.test(name)).length);
try {
  await openPack(session, root);
  await openFromExplorer(session, 'um.json');
  await sleep(500);
  await openFromExplorer(session, 'dois.json');
  await sleep(700);
  const sources = await p.evaluate(() => window.studioTest.assets.sources.size),
    initial = await handles();
  assert.ok(initial <= sources, 'mais de um watcher por fonte: ' + initial + ' para ' + sources);

  for (let i = 0; i < 12; i++) {
    await fs.appendFile(path.join(root, 'textures', 'dois', 'e.png'), Buffer.from([i]));
    await sleep(230);
    await openTab(session, i % 2 ? 'dois.json' : 'um.json');
    await sleep(60);
    await fs.appendFile(path.join(root, 'textures', 'um', 'a.png'), Buffer.from([i]));
    await sleep(230);
    await openTab(session, i % 2 ? 'um.json' : 'dois.json');
    await sleep(120);
  }
  await sleep(1500);
  const after = await handles();
  assert.equal(after, initial, 'watchers vazaram nas trocas de aba: ' + initial + ' para ' + after);

  // Salvamento atômico de outro programa em ritmo de estresse, bem mais rápido que uma pessoa.
  // No Windows ler ou conferir o alvo no instante exato do rename faz o rename falhar, e o app
  // precisa ler depois de cada mudança, então a taxa não chega a zero nesse ritmo. Medido: 5,3%
  // antes da correção (4 de 75), 0,13% só com o watcher (2 de 1500) e 0 de 1500 sem app.
  const alvo = path.join(root, 'textures', 'alvo.png'),
    failures = [],
    rounds = 120;
  for (let round = 0; round < rounds; round++) {
    await fs.writeFile(alvo, png(RED));
    await sleep(120 + (round % 8) * 30);
    try {
      await writeAtomic(alvo, png(BLUE));
    } catch (error) {
      failures.push({ round, code: error.code });
      await fs.rm(alvo + '.tmp~', { force: true });
    }
  }
  console.log('Renames que falharam com o app aberto: ' + failures.length + ' de ' + rounds);
  assert.ok(failures.length <= 2, 'o app atrapalhou o salvamento atômico: ' + JSON.stringify(failures));

  // Trocar de projeto solta o watcher recursivo dele. As abas seguem abertas e mantêm só a pasta
  // delas, sem descer nas subpastas, até serem fechadas.
  const other = path.join(base, 'outro');
  await createPack(other, 'outro', {
    'outro.json': { namespace: 'outro', main: { type: 'panel', size: [320, 200], controls: [] } },
  });
  await openPack(session, other);
  await sleep(600);
  assert.equal(await handles(), initial + 1, 'o watcher do projeto anterior continuou aberto');
  const watching = await p.evaluate(() => window.studioTest.assets.watching);
  assert.deepEqual([watching.roots, watching.directories], [initial + 1, initial + 1]);
  await p.locator('#tabs button', { hasText: 'um.json' }).first().click({ button: 'middle' });
  await p.locator('#tabs button', { hasText: 'dois.json' }).first().click({ button: 'middle' });
  assert.ok(await until(async () => (await handles()) === initial, 4000), 'fechar as abas não soltou a pasta delas');

  // A pasta do pack vigiado pode ser renomeada com o app aberto.
  const moved = other + '_movido';
  await fs.rename(other, moved);
  await fs.rename(moved, other);
  assert.deepEqual(session.errors, []);
  console.log('PASS um watcher por fonte, sem vazamento, sem prender a pasta e sem atrapalhar salvamento atômico');
} finally {
  await session.close();
  await fs.rm(base, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
