import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { lessons, lessonText } from '../src/learning-content.js';
import { practicalRecipes } from '../src/reference-recipes.js';
import { skipUnlessVanillaBase, vanillaBase, repositoryRoot } from './environment.js';

// Textos de ajuda: lições (pt e en), passos e descrições das receitas e as opções dos quizzes.
async function helpTexts() {
  const texts = [];
  for (const lesson of lessons)
    for (const locale of ['pt-BR', 'en']) {
      const { title, parts, context } = lessonText(lesson, locale);
      texts.push({ where: lesson.id + ' (' + locale + ')', text: [title, ...parts, context || ''].join('\n') });
    }
  for (const recipe of practicalRecipes)
    texts.push({ where: 'receita ' + recipe.id, text: [recipe.name, recipe.description, ...(recipe.steps || [])].join('\n') });
  const center = await readFile(path.join(repositoryRoot, 'src', 'learning-center.js'), 'utf8');
  texts.push({ where: 'learning-center.js', text: center });
  return texts.map(row => ({ ...row, text: row.text.normalize('NFC') }));
}

// Código da interface, sem os próprios textos de ajuda: um rótulo citado precisa existir aqui.
async function interfaceSource() {
  const help = new Set(['learning-content.js', 'reference-recipes.js', 'learning-center.js']);
  const dir = path.join(repositoryRoot, 'src');
  const names = (await readdir(dir)).filter(name => name.endsWith('.js') && !help.has(name));
  const parts = await Promise.all(names.map(name => readFile(path.join(dir, name), 'utf8')));
  parts.push(await readFile(path.join(repositoryRoot, 'index.html'), 'utf8'));
  return parts.join('\n').normalize('NFC');
}

test('rótulos de menu e do Inspector citados nas lições existem na interface', async () => {
  const source = await interfaceSource();
  const missing = [];
  for (const { where, text } of await helpTexts()) {
    // "Arquivo → Exportar UI e dependências para pasta." e semelhantes: o item precisa existir.
    for (const [, item] of text.matchAll(/Arquivo → ([^.;,\n]+?)(?=[.;,\n]| e (?:abra|use|confira))/g))
      if (!source.includes("'" + item.trim() + "'")) missing.push(where + ': Arquivo → ' + item.trim());
    // Seções do Inspector citadas por nome.
    for (const [, section] of text.matchAll(/(Interações e (?:ações|dados))/g)) {
      const inspector = /no Inspector|Inspector,|in Inspector/.test(text);
      if (!source.includes("'" + section + "'")) missing.push(where + ': ' + section);
      else if (inspector && section !== 'Interações e dados') missing.push(where + ': seção do Inspector chamada ' + section);
    }
    for (const label of ['Referência de tamanho'])
      if (text.includes(label) && !source.includes(label)) missing.push(where + ': ' + label);
  }
  assert.deepEqual(missing, []);
});

test('lições não usam o mesmo painel com dois nomes', async () => {
  const names = new Set();
  for (const { text } of await helpTexts()) for (const [name] of text.matchAll(/Interações e (?:ações|dados)/g)) names.add(name);
  assert.deepEqual([...names], ['Interações e dados']);
});

// Exemplos: templates (@namespace.nome) e bindings globais precisam existir nos samples oficiais.
// namespace.template é o nome genérico usado na explicação, não um exemplo.
const localNamespaces = new Set(['namespace', 'reference_lab', 'server_form', 'training', 'studio', 'demo']);
test(
  'templates e bindings globais dos exemplos das lições existem nos samples oficiais',
  { skip: await skipUnlessVanillaBase() },
  async () => {
    const ui = path.join(await vanillaBase(), 'ui');
    const files = [];
    const scan = async dir => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) await scan(file);
        else if (entry.name.endsWith('.json')) files.push(file);
      }
    };
    await scan(ui);
    const samples = (await Promise.all(files.map(file => readFile(file, 'utf8')))).join('\n');
    const definitions = new Set();
    for (const file of files) {
      const text = await readFile(file, 'utf8');
      const namespace = /"namespace"\s*:\s*"([^"]+)"/.exec(text)?.[1];
      if (!namespace) continue;
      for (const [, name] of text.matchAll(/^\s{2}"([A-Za-z0-9_]+)(?:@[^"]*)?"\s*:/gm)) definitions.add(namespace + '.' + name);
    }
    const problems = [];
    for (const { where, text } of await helpTexts()) {
      for (const [, reference] of text.matchAll(/@([a-z0-9_]+\.[A-Za-z0-9_]+)/g))
        if (!localNamespaces.has(reference.split('.')[0]) && !definitions.has(reference)) problems.push(where + ': @' + reference);
      for (const [binding] of text.matchAll(/\{[^{}]*"binding_type"\s*:\s*"global"[^{}]*\}/g)) {
        const name = /"binding_name"\s*:\s*"(#[A-Za-z0-9_]+)"/.exec(binding)?.[1];
        if (name && !samples.includes('"' + name + '"')) problems.push(where + ': binding global ' + name);
      }
      for (const [, parameter] of text.matchAll(/"(\$[A-Za-z0-9_]+)"\s*:/g))
        if (!samples.includes(parameter)) problems.push(where + ': parâmetro ' + parameter);
    }
    assert.deepEqual(problems, []);
  },
);
