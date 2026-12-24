// O que a edição herdada diz à pessoa também sai em inglês, inclusive as frases com nome de
// arquivo ou de controle no meio, que o dicionário sozinho não alcança.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InterfaceLanguage } from '../src/i18n.js';
import { protectedTargetError } from '../src/model.js';
import { copyConsentError } from '../src/local-property.js';

const language = Object.create(InterfaceLanguage.prototype);
language.locale = 'en-US';
const portuguese = /[ãõçáéíóúâêô]|\b(?:não|para|arquivo|controle|definição)\b/i;
const reference = { name: 'tela.json' };
const messages = [
  protectedTargetError(reference).message,
  protectedTargetError(reference, 'tela').message,
  copyConsentError(reference, {}, 'motivo').message,
  'Gravado em tela.json como override de menu/titulo. A referência protegida não muda.',
  'Gravado em tela.json como override de estado/rotulo. Vale para os 8 usos dessa definição.',
  'Gravação no pack como override · tela.json · menu/titulo',
  'Controle herdado: a gravação usa o arquivo do pack de namespace tela ou pede confirmação antes de copiar.',
  'Este controle é a raiz da composição e vem de outro arquivo. Para excluir, abra o arquivo que o declara.',
  'Este controle é a raiz da composição e vem de outro arquivo. Para duplicar, abra o arquivo que o declara.',
  'Este controle é a raiz da composição e vem de outro arquivo. Para reordenar, abra o arquivo que o declara.',
  'lista herda a lista de filhos de outra definição.',
  'titulo vem da definição tela e não está escrito neste arquivo.',
  'O filho marca seria copiado para este arquivo.',
  'O controle lista tem 2 controles dentro dele e todos entram no arquivo.',
  'Este controle vem de outro arquivo e nada na cadeia dele está neste arquivo, então não há onde gravar. Abra o arquivo do pack que tem o namespace tela.',
  'Copiar controles para tela.json?',
  'O arquivo vai de 100 para 200 caracteres e recebe 1 controle copiado.',
  'O arquivo vai de 100 para 200 caracteres e recebe 3 controles copiados.',
  'Excluir base?',
  'Esta definição é usada em 1 lugar. Se ela sair, esses controles ficam sem origem. Ctrl+Z desfaz.',
  'Esta definição é usada em 2 lugares. Se ela sair, esses controles ficam sem origem. Ctrl+Z desfaz.',
  'Valor atual em tela.json · menu / $x. A alteração vale em botao e nos controles dentro dele.',
  'Vale para os 4 estados de botao.',
  'Grava $button_text em botao',
  'Grava nos 4 estados de botao',
  'Grava em rotulo',
  'Este valor vem de #texto, então o jogo decide. Mude a origem desse dado.',
  'A chave “size” aparece mais de uma vez neste objeto.',
  'O caminho a / b não existe neste arquivo.',
  'Controle alvo da modificação não encontrado: titulo',
  'Copiar a lista herdada para tela.json (3 controles)?',
  'Copiar a lista herdada para tela.json?',
  'Nada foi gravado: a cópia dos controles foi cancelada.',
  'Os estados deste botão vêm de arquivos diferentes. Edite um de cada vez.',
  'Aplicar tamanho calculado em pixels',
  'Selecione um controle primeiro.',
  'Este valor vem de um binding do jogo. Edite o binding para trocar a origem.',
  'A prévia e a edição usam a última ocorrência. O jogo pode ler outra, então apague a repetição para ter certeza do resultado.',
  'Apagar esta repetição',
  'A lista deste contêiner é montada com modifications. Mover o filho daqui apagaria essas operações. Edite-as no código.',
  'Esta lista é montada com modifications e tem nomes repetidos, então a mudança não pode ser escrita como operação. Edite pelo código.',
  'Este valor vem de uma referência protegida e não há override dele neste arquivo para remover. Defina outro valor.',
  'A lista de filhos desta definição não pode ser escrita como operação no pack. Edite pelo código.',
  'O documento inteiro não pode ser removido.',
  'O formato não tem como gravar só esta alteração aqui, então a lista herdada precisa ser copiada para o arquivo.',
  'A cópia deixa de acompanhar a origem. Ctrl+Z desfaz.',
  'A cópia deixa de acompanhar a origem.',
  'O vínculo é herdado ou dinâmico. Abra sua origem para editar sem substituir outras ações.',
  'Escolha manter o valor inicial ou final da animação.',
  'Selecione novamente o controle da animação.',
];
test('REV-heranca-12: mensagens da edição herdada saem em inglês', () => {
  const untranslated = messages.filter(message => {
    const english = language.t(message);
    return english === message || portuguese.test(english.replace(/tela\.json|menu\/titulo/g, ''));
  });
  assert.deepEqual(untranslated, []);
});
test('REV-heranca-12: nome de arquivo e de controle atravessam a tradução sem mudar', () => {
  assert.equal(
    language.t('Gravado em pause_screen.json como override de menu_background/button_panel. Vale para os 12 usos dessa definição.'),
    'Saved to pause_screen.json as an override of menu_background/button_panel. It applies to the 12 uses of this definition.',
  );
  assert.equal(language.t('Excluir minha_base?'), 'Delete minha_base?');
});
test('em português a frase segue como foi escrita', () => {
  const portugueseLanguage = Object.create(InterfaceLanguage.prototype);
  portugueseLanguage.locale = 'pt-BR';
  assert.equal(portugueseLanguage.t(messages[3]), messages[3]);
});
