import assert from 'node:assert/strict';
import test from 'node:test';
import { unsavedSummary, unsavedTitle, unsavedWork } from '../src/unsaved-work.js';

// ANIM-37: configuração de spritesheet que o modo Animação ainda não gravou entra no trabalho não salvo (D3).
test('ANIM-37: spritesheet pendente conta como trabalho a perder', () => {
  const work = unsavedWork({ animation: true });
  assert.equal(work.any, true);
  assert.equal(work.animation, true);
  assert.match(unsavedSummary(work), /spritesheet/);
  assert.equal(unsavedTitle(work, null), '● Bedrock UI Manager');
});

test('ANIM-37: sem spritesheet pendente nada muda', () => {
  const work = unsavedWork({});
  assert.equal(work.any, false);
  assert.equal(work.animation, false);
  assert.equal(unsavedSummary(work), '');
});
