import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { repositoryRoot } from './environment.js';
import { userGuideEntries } from '../src/user-guides.js';
import { referenceSearch, referenceExample } from '../src/reference-book-model.js';

// BIB-20: os guias de uso (docs/*.md) entram na Biblioteca, com título, introdução e seções em
// texto limpo, sem marcação Markdown à mostra.
async function guideFiles() {
  const docs = path.join(repositoryRoot, 'docs'),
    names = (await readdir(docs)).filter(name => name.endsWith('.md'));
  return Object.fromEntries(
    await Promise.all(names.map(async name => ['../docs/' + name, await readFile(path.join(docs, name), 'utf8')])),
  );
}

test('cada guia de docs vira uma entrada da Biblioteca com seções', async () => {
  const files = await guideFiles(),
    entries = userGuideEntries(files);
  assert.equal(entries.length, Object.keys(files).length);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  for (const entry of entries) {
    assert.match(entry.id, /^guide:doc-/);
    assert.ok(entry.name && !entry.name.startsWith('#'), entry.id);
    assert.ok(entry.description.length > 20, entry.id + ' sem introdução');
    const text = JSON.stringify([entry.name, entry.description, entry.sections]);
    assert.doesNotMatch(text, /\*\*|\]\(|^#|`/, entry.id + ' com marcação Markdown');
  }
  const actions = entries.find(entry => entry.name === 'Ações e animações');
  assert.ok(actions.sections.length >= 5);
  const first = actions.sections[0];
  assert.match(first.title, /Botão que toca uma animação/);
  assert.ok(first.list.length >= 5, 'passos numerados viram lista');
  assert.match(first.list[0], /^Abra Ajuda → Tutorial de Ações e Animações/);
  // O guia não ganha a demonstração genérica das visões gerais.
  assert.equal(referenceExample(actions), null);
});

test('a busca da Biblioteca encontra o guia pelo assunto', async () => {
  const rows = userGuideEntries(await guideFiles());
  assert.equal(referenceSearch(rows, 'exportar pasta')[0]?.name, 'Exportar uma UI para uma pasta');
});
