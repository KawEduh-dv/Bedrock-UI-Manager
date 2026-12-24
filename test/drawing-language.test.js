// Frases novas do desenho, da seleção em grupo e da pergunta da D31 também saem em inglês.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InterfaceLanguage } from '../src/i18n.js';
import { sharedEditError } from '../src/shared-edit-consent.js';

const language = Object.create(InterfaceLanguage.prototype);
language.locale = 'en-US';
const portuguese = /[ãõçáéíóúâêô]|\b(?:não|para|arquivo|controle|definição|todos)\b/i;

test('mensagens da edição em grupo e da definição compartilhada têm inglês', () => {
  for (const text of [
    sharedEditError({ uses: 3, key: 'a' }).message,
    'Mudar todos os usos desta definição?',
    'A alteração entra na definição, e todos os lugares que a usam mudam juntos. Ctrl+Z desfaz.',
    'Mudar todos os usos',
    'Para excluir vários controles de uma vez, todos precisam estar declarados neste arquivo. Selecione os herdados um por vez.',
    'Para duplicar vários controles de uma vez, todos precisam estar declarados neste arquivo. Selecione os herdados um por vez.',
    'Uma das definições selecionadas é usada por outros controles. Exclua essa definição sozinha para ver quem depende dela.',
    'Um dos controles tem camada dinâmica: edite a expressão no Inspector.',
    'Depois de começar o arraste, segure Ctrl para mover livremente, sem encaixe nem guias. Com a ferramenta de desenho, Ctrl vale desde o clique. Shift na alça mantém a proporção.',
  ]) {
    const english = language.t(text);
    assert.notEqual(english, text, text);
    assert.doesNotMatch(english, portuguese, english);
  }
});

test('avisos da ferramenta de desenho fora do contexto têm inglês', () => {
  for (const text of [
    'Área pequena demais para um controle. Arraste no preview para definir largura e altura · pai: main',
    'Saia do In Game para desenhar controles.',
    'Mude para Visual ou Dividido para desenhar no preview.',
  ]) {
    const english = language.t(text);
    assert.notEqual(english, text, text);
    assert.doesNotMatch(english, portuguese, english);
  }
});
