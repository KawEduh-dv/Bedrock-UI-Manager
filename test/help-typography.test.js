import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { lessons, lessonText } from '../src/learning-content.js';
import { practicalRecipes } from '../src/reference-recipes.js';
import { repositoryRoot } from './environment.js';

// Textos de ajuda em português: lições, receitas da Biblioteca e guias de uso.
async function helpTexts() {
  const rows = [];
  for (const lesson of lessons) {
    const { title, parts, context } = lessonText(lesson, 'pt-BR');
    rows.push(['lição ' + lesson.id, [title, ...parts, context || ''].join('\n')]);
  }
  for (const recipe of practicalRecipes)
    rows.push([
      'receita ' + recipe.id,
      // BIB-28: os rótulos dos campos (inputs) também aparecem na Biblioteca.
      [recipe.name, recipe.description, ...recipe.steps, ...(recipe.inputs || []).map(input => input.label)].join('\n'),
    ]);
  const docs = path.join(repositoryRoot, 'docs');
  for (const name of (await readdir(docs)).filter(name => name.endsWith('.md')))
    rows.push(['docs/' + name, await readFile(path.join(docs, name), 'utf8')]);
  // Trechos de código (`...`) e blocos ``` ficam de fora: lá letra colada a número é identificador.
  return rows.map(([where, text]) => [where, text.normalize('NFC').replace(/```[\s\S]*?```|`[^`\n]*`/g, ' ')]);
}

test('textos de ajuda não colam palavra em número nem em código de formatação', async () => {
  const found = [];
  const glued = [
    // Palavra com acento colada a um número: "até4000", "inspeção3D".
    /[\p{L}]*[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ][\p{L}]*\d+/gu,
    // Número colado a uma palavra com acento: "4000caracteres".
    /\d+[\p{L}]*[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ][\p{L}]*/gu,
    // Medida de grade colada à palavra: "grade2×2".
    /\p{L}{2,}\d+×\d+/gu,
    // Palavra colada a dois-pontos e número: "Studio:143".
    /\p{Lu}\p{Ll}{2,}:\d+/gu,
    // Código de formatação colado à palavra: "Códigos§", "e§b".
    /\p{L}§|§\p{L}\p{L}/gu,
  ];
  for (const [where, text] of await helpTexts())
    for (const pattern of glued) for (const [match] of text.matchAll(pattern)) found.push(where + ': ' + match);
  assert.deepEqual(found, []);
});

test('textos de ajuda não perdem o acento de palavras comuns', async () => {
  // Formas sem acento vistas na auditoria; com acento elas são outras palavras do português.
  const unaccented =
    /\b(numero|numerica|numerico|conversao|formatacao|extracao|demonstracao|versao|explicita|implicitos|comparacao|formulario|codigo|botao|animacao|previa)\b(?![@_])/gi;
  const found = [];
  for (const [where, text] of await helpTexts()) for (const [word] of text.matchAll(unaccented)) found.push(where + ': ' + word);
  assert.deepEqual(found, []);
});
