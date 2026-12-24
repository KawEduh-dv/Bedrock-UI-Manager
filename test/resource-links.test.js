// TEX-20: pasta em junção ou link não é seguida, nem em ciclo, e quem abre o pack fica sabendo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Resources } from '../src/resources.js';
import { linkNote, unreadLinks } from '../src/resource-links.js';

const require = createRequire(import.meta.url),
  { describeLinks, scan } = require('../io.cjs');

async function pack(run) {
  const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-links-'))),
    root = path.join(temp, 'pack'),
    outside = path.join(temp, 'fora');
  await fs.mkdir(path.join(root, 'textures', 'ui'), { recursive: true });
  await fs.mkdir(outside);
  await fs.writeFile(path.join(root, 'textures', 'ui', 'dentro.png'), 'imagem');
  await fs.writeFile(path.join(outside, 'fora.png'), 'imagem');
  try {
    await run({ temp, root, outside });
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}
const junction = (target, link) => fs.symlink(target, link, 'junction');

test('junção não é seguida, mas é informada a quem pede', () =>
  pack(async ({ root, outside }) => {
    const link = path.join(root, 'textures', 'ligada');
    await junction(outside, link);
    const links = [],
      files = await scan(root, { links });
    assert.deepEqual(
      files.map(file => file.relative),
      ['textures/ui/dentro.png'],
    );
    assert.deepEqual(links, [{ path: link, relative: 'textures/ligada' }]);
    assert.deepEqual(await describeLinks(root, links), [
      { relative: 'textures/ligada', target: outside, kind: 'folder' },
    ]);
  }));

test('sem pedir os links, a varredura segue igual', () =>
  pack(async ({ root, outside }) => {
    await junction(outside, path.join(root, 'textures', 'ligada'));
    assert.equal((await scan(root)).length, 1);
  }));

test('link para uma pasta que contém o pack termina e é chamado de ciclo', () =>
  pack(async ({ temp, root }) => {
    await junction(temp, path.join(root, 'textures', 'volta'));
    await junction(root, path.join(root, 'textures', 'raiz'));
    const links = [],
      files = await scan(root, { links });
    assert.equal(files.length, 1, 'a varredura não entrou no ciclo');
    const rows = await describeLinks(root, links);
    assert.deepEqual(rows.map(row => [row.relative, row.kind]).sort(), [
      ['textures/raiz', 'loop'],
      ['textures/volta', 'loop'],
    ]);
  }));

test('link para dentro do próprio pack é reconhecido', () =>
  pack(async ({ root }) => {
    await junction(path.join(root, 'textures', 'ui'), path.join(root, 'textures', 'atalho'));
    const links = [];
    await scan(root, { links });
    const [row] = await describeLinks(root, links);
    assert.equal(row.kind, 'inside');
    assert.equal(row.target, path.join(root, 'textures', 'ui'));
  }));

test('link quebrado é informado', () =>
  pack(async ({ root, outside }) => {
    const target = path.join(outside, 'sumiu');
    await fs.mkdir(target);
    await junction(target, path.join(root, 'textures', 'quebrado'));
    await fs.rm(target, { recursive: true });
    const links = [];
    await scan(root, { links });
    const [row] = await describeLinks(root, links);
    assert.equal(row.kind, 'broken');
    assert.equal(row.relative, 'textures/quebrado');
  }));

test('link em pasta ignorada não vira aviso', () =>
  pack(async ({ root, outside }) => {
    await junction(outside, path.join(root, 'node_modules'));
    const links = [];
    await scan(root, { links });
    assert.deepEqual(links, []);
  }));

test('link para arquivo avisa só se o arquivo fosse um recurso', async t => {
  await pack(async ({ root, outside }) => {
    const image = path.join(outside, 'fora.png'),
      note = path.join(outside, 'nota.txt');
    await fs.writeFile(note, 'x');
    try {
      await fs.symlink(image, path.join(root, 'textures', 'imagem.png'), 'file');
      await fs.symlink(note, path.join(root, 'textures', 'nota.txt'), 'file');
    } catch (error) {
      if (error.code === 'EPERM') return t.skip('o Windows só cria link de arquivo com permissão');
      throw error;
    }
    const links = [];
    await scan(root, { links });
    assert.deepEqual(await describeLinks(root, links), [
      { relative: 'textures/imagem.png', kind: 'file', target: image },
    ]);
  });
});

// O Windows só cria link de arquivo com permissão, e a classificação não depende de quem criou.
test('destino que é arquivo vira aviso só se fosse um recurso', () =>
  pack(async ({ root, outside }) => {
    const image = path.join(outside, 'fora.png'),
      note = path.join(outside, 'nota.txt');
    await fs.writeFile(note, 'x');
    assert.deepEqual(
      await describeLinks(root, [
        { path: image, relative: 'textures/imagem.png' },
        { path: note, relative: 'textures/nota.txt' },
      ]),
      [{ relative: 'textures/imagem.png', kind: 'file', target: image }],
    );
  }));

test('cada tipo de link tem uma frase com o que fazer', () => {
  const row = (kind, target = 'C:/fora') => linkNote({ kind, relative: 'textures/ligada', target });
  assert.match(row('folder'), /textures\/ligada é um link para C:\/fora/);
  assert.match(row('folder'), /Adicione esta pasta/);
  assert.match(row('folder'), /não entra no ZIP/);
  assert.match(row('inside'), /caminho real da pasta/);
  assert.match(row('loop'), /contém o próprio pack/);
  assert.match(row('file'), /Copie o arquivo para o pack/);
  assert.match(row('broken', ''), /link quebrado/);
});

test('o link deixa de contar quando a pasta dele vira uma fonte', () => {
  const link = { relative: 'textures/ligada', kind: 'folder', target: '/fora' },
    pack = { root: '/pack', links: [link] };
  assert.deepEqual(unreadLinks([pack]), [link]);
  assert.deepEqual(unreadLinks([pack, { root: '/fora' }]), []);
  assert.deepEqual(unreadLinks([{ root: '/sem' }]), []);
  const loop = { relative: 'textures/volta', kind: 'loop', target: '/pack' };
  assert.deepEqual(unreadLinks([{ root: '/pack', links: [loop] }]), [loop], 'o ciclo segue avisado');
});

test('a textura atrás de um link já adicionado não culpa mais o link', () => {
  const r = new Resources();
  r.sources.set('/pack', {
    id: '/pack',
    root: '/pack',
    role: 'project',
    texts: [],
    files: [],
    links: [{ relative: 'textures/ligada', kind: 'folder', target: '/fora' }],
  });
  r.rebuild();
  assert.equal(r.linkFor('textures/ligada/junc')?.relative, 'textures/ligada');
  assert.equal(r.linkFor('TEXTURES/LIGADA/JUNC.PNG')?.relative, 'textures/ligada');
  assert.equal(r.linkFor('textures/ligadas/junc'), null);
  r.sources.set('/fora', { id: '/fora', root: '/fora', role: 'extra', texts: [], files: [] });
  assert.equal(r.linkFor('textures/ligada/junc'), null);
});
