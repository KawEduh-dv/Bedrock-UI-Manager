// TEX-03: toda forma de referência à mesma imagem acompanha a edição feita fora do app,
// e a prévia, os diagnósticos e os metadados concordam sobre qual arquivo ela aponta.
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
  near,
  openFromExplorer,
  openPack,
  pixel,
  png,
  sleep,
  tempDir,
  tga,
  until,
  write,
  writeAtomic,
} from './resource-watch-fixture.js';

const base = await tempDir('formas'),
  root = path.join(base, 'Pacote de Ação');
const files = {
  k_plain: 'textures/ui/k1.png',
  k_ext: 'textures/ui/k2.png',
  k_case: 'textures/ui/k3.png',
  k_dot: 'textures/ui/k4.png',
  k_tga: 'textures/ui/k5.tga',
  k_fora: 'outra_pasta/k6.png',
  k_var: 'textures/ui/k7.png',
  k_acento: 'textures/ui/botão azul.png',
  k_barra: 'textures/ui/k9.png',
  k_raiz: 'textures/ui/k10.png',
  k_jpeg: 'textures/ui/k11.jpeg',
};
const references = {
  k_plain: 'textures/ui/k1',
  k_ext: 'textures/ui/k2.png',
  k_case: 'TEXTURES/UI/K3',
  k_dot: './textures/ui/k4',
  k_tga: 'textures/ui/k5',
  k_fora: 'outra_pasta/k6',
  k_var: '$tex',
  k_acento: 'textures/ui/botão azul',
  k_barra: 'textures\\ui\\k9',
  k_raiz: '/textures/ui/k10',
  k_jpeg: 'textures/ui/k11.jpeg',
};
const bytes = (file, color) => (file.endsWith('.tga') ? tga(color) : png(color));
const controls = Object.entries(references).map(([name, texture], index) =>
  image(
    name,
    texture,
    10 + (index % 6) * 36,
    10 + Math.floor(index / 6) * 36,
    texture === '$tex' ? { '$tex': 'textures/ui/k7' } : {},
  ),
);
controls.push(
  image('ausente', 'textures/ui/nao_existe', 10, 90),
  image('nine', './textures/ui/nove', 50, 90, { size: [48, 48] }),
);
await createPack(root, 'formas', { 'main.json': { namespace: 'formas', main: { type: 'panel', size: [320, 200], controls } } });
for (const file of Object.values(files)) await write(root, file, bytes(file, RED));
await write(root, 'textures/ui/nove.png', png(RED));
await write(root, 'textures/ui/nove.json', JSON.stringify({ nineslice_size: 4, base_size: [16, 16] }));

const session = await launch('formas'),
  { p } = session;
try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  for (const name of Object.keys(references))
    assert.ok(
      await until(async () => near((await pixel(p, name)).rgba, RED), 8000),
      'textura inicial de ' + name + ' não apareceu: ' + JSON.stringify(await pixel(p, name)),
    );

  for (const [label, writer, color] of [
    ['gravação atômica', writeAtomic, GREEN],
    ['gravação direta', (file, data) => fs.writeFile(file, data), BLUE],
  ])
    for (const [name, relative] of Object.entries(files)) {
      await writer(path.join(root, relative), bytes(relative, color));
      assert.ok(
        await until(async () => near((await pixel(p, name)).rgba, color), 4000),
        label + ' não chegou à prévia em ' + references[name] + ': ' + JSON.stringify(await pixel(p, name)),
      );
    }

  // Diagnósticos e prévia precisam concordar. Só o arquivo que não existe é "não encontrado".
  await p.evaluate(() => window.studioTest.render());
  await sleep(300);
  const notFound = await p.evaluate(() =>
    [...document.querySelectorAll('#issues button')]
      .map(row => row.textContent)
      .filter(text => text.includes('não encontrada')),
  );
  assert.equal(notFound.length, 1, JSON.stringify(notFound));
  assert.match(notFound[0], /nao_existe/);

  // A mesma referência encontra o sidecar, senão a nine-slice some.
  const metadata = await p.evaluate(() => {
    const assets = window.studioTest.assets;
    return ['./textures/ui/nove', 'TEXTURES/UI/NOVE.PNG', 'textures\\ui\\nove'].map(
      reference => assets.textureMetadata(reference).nineslice_size,
    );
  });
  assert.deepEqual(metadata, [4, 4, 4]);

  // O grafo de preparação conhece a textura que está fora de textures/ e as formas alternativas.
  const graph = await p.evaluate(() => [...window.studioTest.preparation.graph.textures]);
  assert.ok(graph.includes('outra_pasta/k6'), JSON.stringify(graph));
  assert.ok(graph.includes('textures/ui/k4'), JSON.stringify(graph));
  assert.deepEqual(session.errors, []);
  console.log('PASS toda forma de referência acompanha a edição externa e concorda com os diagnósticos');
} finally {
  await session.close();
  await fs.rm(base, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
