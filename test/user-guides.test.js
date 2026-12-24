import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { repositoryRoot } from './environment.js';

// Guias de uso: README e os .md da raiz de docs/. docs/development guarda histórico técnico.
async function userGuides() {
  const docs = path.join(repositoryRoot, 'docs');
  const names = (await readdir(docs)).filter(name => name.endsWith('.md'));
  const files = [path.join(repositoryRoot, 'README.md'), ...names.map(name => path.join(docs, name))];
  return Promise.all(files.map(async file => ({ file, text: (await readFile(file, 'utf8')).normalize('NFC') })));
}

const relative = file => path.relative(repositoryRoot, file).replaceAll('\\', '/');

test('links relativos dos guias de uso apontam para arquivos que existem', async () => {
  const broken = [];
  for (const { file, text } of await userGuides())
    for (const [, target] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(target)) continue;
      if (!existsSync(path.resolve(path.dirname(file), decodeURI(target)))) broken.push(relative(file) + ' → ' + target);
    }
  assert.deepEqual(broken, []);
});

test('guias de uso não carregam marcas de desenvolvimento nem packs de terceiros', async () => {
  const found = [];
  const marks = /interno r\d+|\bR\d{2,3}\b|fonte (?:pós-|após )?R\d|Better Dogs|neste chat|nesta revisão|checkpoint/gi;
  for (const { file, text } of await userGuides())
    for (const [mark] of text.matchAll(marks)) found.push(relative(file) + ': ' + mark);
  assert.deepEqual(found, []);
});

test('guias de uso não fixam contagens do catálogo, que mudam a cada versão', async () => {
  const found = [];
  for (const { file, text } of await userGuides())
    for (const [claim] of text.matchAll(/\d+\s*(?:entradas|demos|demonstrações|laboratórios|propriedades,)/g))
      found.push(relative(file) + ': ' + claim);
  assert.deepEqual(found, []);
});

test('cada guia existe uma vez: nada de cópia com o mesmo nome em docs/development', async () => {
  const user = new Set((await readdir(path.join(repositoryRoot, 'docs'))).filter(name => name.endsWith('.md')));
  const development = (await readdir(path.join(repositoryRoot, 'docs', 'development'))).filter(name => user.has(name));
  assert.deepEqual(development, []);
});

// Rótulos em negrito são nomes de botões, menus e campos: precisam existir no código da interface.
async function interfaceSource() {
  const dir = path.join(repositoryRoot, 'src');
  const names = (await readdir(dir)).filter(name => name.endsWith('.js') || name.endsWith('.json'));
  const parts = await Promise.all(names.map(name => readFile(path.join(dir, name), 'utf8')));
  for (const name of ['index.html', 'main.cjs']) parts.push(await readFile(path.join(repositoryRoot, name), 'utf8'));
  return parts.join('\n').normalize('NFC');
}

test('rótulos em negrito citados nos guias de uso existem na interface', async () => {
  const source = await interfaceSource();
  const missing = [];
  for (const { file, text } of await userGuides()) {
    if (file.endsWith('README.md')) continue;
    for (const [, bold] of text.matchAll(/\*\*([^*]+)\*\*/g))
      for (const label of bold.split(/ [→›] /)) {
        // Nomes de controles dos exercícios (botao_abrir, painel_menu) e símbolos soltos não são rótulos.
        if (/^[a-z0-9_.-]+$/.test(label) || label.length < 3) continue;
        if (!source.includes(label)) missing.push(relative(file) + ': ' + label);
      }
  }
  assert.deepEqual(missing, []);
});
