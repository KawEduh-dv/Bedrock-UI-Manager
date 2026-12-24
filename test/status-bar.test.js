import test from 'node:test';
import assert from 'node:assert/strict';
import { keepsSeverity } from '../src/status-bar.js';

// UX-16: a cor da barra vale só para o texto que veio com a gravidade.
test('o texto escrito com gravidade mantém o nível, também traduzido', () => {
  const en = { 'Autosave falhou': 'Autosave failed' };
  assert.equal(keepsSeverity('Autosave falhou', 'Autosave falhou'), true);
  assert.equal(keepsSeverity('Autosave failed', 'Autosave falhou', text => en[text] ?? text), true);
});

test('outro texto na barra perde o nível do anterior', () => {
  assert.equal(keepsSeverity('Indexando…', 'Autosave falhou'), false);
  assert.equal(keepsSeverity('Pronto', null), false);
});
