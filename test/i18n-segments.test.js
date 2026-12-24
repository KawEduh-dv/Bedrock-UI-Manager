// UX-26: mensagem montada com ' · ' só traduzia a primeira parte, e contagens e "Rótulo: valor" do
// Inspector ficavam em português no modo English. Cada parte é traduzida; nomes e números ficam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InterfaceLanguage } from '../src/i18n.js';

const english = text => InterfaceLanguage.prototype.t.call({ locale: 'en' }, text);

test('cada parte de uma mensagem montada sai em inglês', () => {
  assert.equal(english('Instância · title · sample.json · sem coleção'), 'Instance · title · sample.json · no collection');
  assert.equal(
    english('Contexto ativo: main · instância / template conforme o modo'),
    'Active context: main · instance / template depending on the mode',
  );
  assert.equal(english('Explícito · sample.json'), 'Explicit · sample.json');
  assert.equal(english('2 usos da definição · 0 usos deste contexto'), '2 use(s) of the definition · 0 use(s) in this context');
  assert.equal(english('0 animações vinculadas'), '0 linked animation(s)');
  assert.equal(english('2 visíveis / 2 instanciados · JSON válido'), '2 visible / 2 instantiated · Valid JSON');
  assert.equal(
    english('Referência original: Olá · Uma chave de tradução será substituída por texto literal somente ao aplicar.'),
    'Original reference: Olá · A translation key is replaced with literal text only when you apply.',
  );
  assert.equal(english('Abrir documentação de size'), 'Open documentation for size');
});

test('nome que não é frase do dicionário fica como está', () => {
  assert.equal(english('Explícito · toString'), 'Explicit · toString');
  assert.equal(english('Origem: constructor'), 'Source: constructor');
  // Em português nada muda.
  assert.equal(InterfaceLanguage.prototype.t.call({ locale: 'pt-BR' }, 'Instância · a · sem coleção'), 'Instância · a · sem coleção');
});

test('espanhol aplica o catálogo da Biblioteca Vanilla e preserva nomes próprios', () => {
  const spanish = text => InterfaceLanguage.prototype.t.call({ locale: 'es' }, text);
  assert.equal(spanish('  Verificar atualizações  '), '  Buscar actualizaciones  ');
  assert.equal(spanish('Instalada: {installed} · disponível: {latest} · {state}'),
    'Instalada: {installed} · disponible: {latest} · {state}');
  assert.equal(spanish('inventory_screen.json'), 'inventory_screen.json');
});
