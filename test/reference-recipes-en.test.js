import test from 'node:test';
import assert from 'node:assert/strict';
import { practicalRecipes } from '../src/reference-recipes.js';
import { recipeEnglish } from '../src/reference-recipes-en.js';
import { referenceCatalog } from '../src/reference-book-model.js';

test('toda receita da Biblioteca tem nome, descrição e os mesmos passos em inglês', () => {
  const problems = [];
  for (const recipe of practicalRecipes) {
    const english = recipeEnglish[recipe.id];
    if (!recipe.english) problems.push(recipe.id + ': sem nome em inglês');
    if (!english?.description) problems.push(recipe.id + ': sem descrição em inglês');
    if (english?.steps?.length !== recipe.steps.length) problems.push(recipe.id + ': passos em inglês não batem');
  }
  assert.deepEqual(Object.keys(recipeEnglish).sort(), practicalRecipes.map(recipe => recipe.id).sort());
  assert.deepEqual(problems, []);
});

test('a entrada da receita leva o texto em inglês para a Biblioteca', () => {
  const entry = referenceCatalog().find(row => row.id === 'recipe:toggle_visibility');
  assert.equal(entry.englishName, 'Toggle panel visibility');
  assert.match(entry.englishDescription, /^The view binding links #toggle_state/);
  assert.equal(entry.englishSteps.length, entry.steps.length);
});
