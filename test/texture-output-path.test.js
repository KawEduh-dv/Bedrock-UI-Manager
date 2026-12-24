// TEX-17: uma regra só para caminho de imagem no pack, que aceita acentos e recusa o que o disco
// não aceita ou o que sairia do pack.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { textureFilePath, textureOutputPath } from '../texture-output-path.mjs';

const require = createRequire(import.meta.url),
  { copyResources } = require('../resource-copy.cjs');

test('acento, espaço e sinais comuns valem no nome e na pasta', () => {
  for (const relative of [
    'textures/ui/botão azul.png',
    'textures/ações/ícone.tga',
    'textures/ui/ÇÃO.JPG',
    'textures/ui/foto.jpeg',
    'textures/ui/nove.json',
    'textures/日本語/画像.png',
    "textures/ui/d'água (1).png",
  ])
    assert.equal(textureFilePath(relative), relative);
});

test('barra invertida vira barra normal', () => {
  assert.equal(textureFilePath('textures\\ui\\botão.png'), 'textures/ui/botão.png');
});

test('o que sairia do pack ou o disco não aceita é recusado', () => {
  for (const relative of [
    '../fora.png',
    'textures/../fora.png',
    'textures/./a.png',
    '/textures/a.png',
    'C:/textures/a.png',
    'textures//a.png',
    'textures/ui/nome?.png',
    'textures/ui/a<b.png',
    'textures/ui/con.png',
    'textures/com1/a.png',
    'textures/pasta /a.png',
    'textures/pasta./a.png',
    'textures/ui/' + 'a'.repeat(240) + '.png',
  ])
    assert.throws(() => textureFilePath(relative), /caminho|Nome/i, relative);
});

test('fora de textures/ ou com outra extensão é recusado, e cada chamada escolhe as extensões', () => {
  for (const relative of ['ui/botão.png', 'botão.png', 'textures/ui/botão.gif', 'textures/ui/botão'])
    assert.throws(() => textureFilePath(relative), /textures/, relative);
  assert.throws(() => textureFilePath('textures/ui/nove.json', /\.(png|tga)$/i), /textures/);
  assert.equal(textureFilePath('textures/ui/k.tga', /\.(png|tga)$/i), 'textures/ui/k.tga');
  assert.throws(() => textureFilePath(undefined), /inválido/);
});

test('o destino de textura derivada segue a mesma regra de nomes', () => {
  assert.equal(textureOutputPath('textures/ui/botão azul.png'), 'textures/ui/botão azul');
  assert.equal(textureOutputPath('textures/ui/botão azul'), 'textures/ui/botão azul');
  assert.equal(textureOutputPath(''), null);
  assert.throws(() => textureOutputPath('textures/ui/k.tga'), /PNG/);
  assert.throws(() => textureOutputPath('textures/../k.png'), /inválido/);
});

test('a cópia de recursos aceita acentos e mantém a proteção', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-resource-accent-'));
  try {
    const pack = path.join(temp, 'pack'),
      image = path.join(temp, 'botão azul.png');
    await fs.mkdir(pack);
    await fs.writeFile(image, 'imagem');
    const rows = [
      { path: image, relative: 'textures/ui/botão azul.png' },
      { path: image, relative: 'textures\\ações\\ícone.tga' },
    ];
    const plan = await copyResources(pack, rows, { dryRun: true });
    assert.deepEqual(plan.files, ['textures/ui/botão azul.png', 'textures/ações/ícone.tga']);
    await copyResources(pack, rows);
    assert.equal(await fs.readFile(path.join(pack, 'textures', 'ui', 'botão azul.png'), 'utf8'), 'imagem');
    assert.equal(await fs.readFile(path.join(pack, 'textures', 'ações', 'ícone.tga'), 'utf8'), 'imagem');
    for (const relative of ['../fora.png', 'ui/botão.png', 'textures/ui/nome?.png', 'textures/ui/a.gif'])
      await assert.rejects(copyResources(pack, [{ path: image, relative }]), /inválido/, relative);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
});

test('nomes repetidos com caixa diferente continuam sendo copiados uma vez', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-resource-accent-'));
  try {
    const pack = path.join(temp, 'pack'),
      image = path.join(temp, 'a.png');
    await fs.mkdir(pack);
    await fs.writeFile(image, 'imagem');
    const plan = await copyResources(
      pack,
      [
        { path: image, relative: 'textures/ui/Botão.png' },
        { path: image, relative: 'textures/ui/botão.png' },
      ],
      { dryRun: true },
    );
    assert.deepEqual(plan.files, ['textures/ui/Botão.png']);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
});
