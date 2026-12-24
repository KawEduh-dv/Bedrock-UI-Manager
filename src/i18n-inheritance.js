// Frases da edição herdada que têm nome de arquivo ou de controle no meio. O dicionário só
// alcança frase inteira, então estas vão por padrão, com a parte variável preservada.
const sentences = [
  [
    /^(.+) é uma referência protegida e não recebe edição, e este pack não tem um arquivo com o namespace (.+)\. Abra no pack o arquivo de mesmo nome ou use Salvar para criar uma cópia editável\.$/,
    '$1 is a protected reference and cannot be edited, and this pack has no file with the namespace $2. Open the file with the same name in the pack or use Save to create an editable copy.',
  ],
  [
    /^(.+) é uma referência protegida e não recebe edição\. Abra no pack o arquivo de mesmo nome ou use Salvar para criar uma cópia editável\.$/,
    '$1 is a protected reference and cannot be edited. Open the file with the same name in the pack or use Save to create an editable copy.',
  ],
  [
    /^Gravado em (.+) como override de (.+)\. A referência protegida não muda\.$/,
    'Saved to $1 as an override of $2. The protected reference does not change.',
  ],
  [
    /^Gravado em (.+) como override de (.+)\. Vale para os (\d+) usos dessa definição\.$/,
    'Saved to $1 as an override of $2. It applies to the $3 uses of this definition.',
  ],
  [
    /^Controle herdado: a gravação usa o arquivo do pack de namespace (.+) ou pede confirmação antes de copiar\.$/,
    'Inherited control: writing uses the pack file with the namespace $1, or asks before copying.',
  ],
  [
    /^Este controle é a raiz da composição e vem de outro arquivo\. Para excluir, abra o arquivo que o declara\.$/,
    'This control is the root of the composition and comes from another file. To delete it, open the file that declares it.',
  ],
  [
    /^Este controle é a raiz da composição e vem de outro arquivo\. Para duplicar, abra o arquivo que o declara\.$/,
    'This control is the root of the composition and comes from another file. To duplicate it, open the file that declares it.',
  ],
  [
    /^Este controle é a raiz da composição e vem de outro arquivo\. Para reordenar, abra o arquivo que o declara\.$/,
    'This control is the root of the composition and comes from another file. To reorder it, open the file that declares it.',
  ],
  [
    /^(.+) herda a lista de filhos de outra definição\.$/,
    '$1 inherits its list of children from another definition.',
  ],
  [
    /^(.+) vem da definição (.*) e não está escrito neste arquivo\.$/,
    '$1 comes from the definition $2 and is not written in this file.',
  ],
  [/^O filho (.+) seria copiado para este arquivo\.$/, 'The child $1 would be copied to this file.'],
  [
    /^O controle (.+) tem (\d+) controles dentro dele e todos entram no arquivo\.$/,
    'The control $1 has $2 controls inside it, and all of them go into the file.',
  ],
  [
    /^Este controle vem de outro arquivo e nada na cadeia dele está neste arquivo, então não há onde gravar\. Abra o arquivo do pack que tem o namespace (.+)\.$/,
    'This control comes from another file and nothing in its chain is in this file, so there is nowhere to write. Open the pack file with the namespace $1.',
  ],
  [/^Copiar controles para (.+)\?$/, 'Copy controls to $1?'],
  [
    /^O arquivo vai de (\d+) para (\d+) caracteres e recebe 1 controle copiado\.$/,
    'The file goes from $1 to $2 characters and receives 1 copied control.',
  ],
  [
    /^O arquivo vai de (\d+) para (\d+) caracteres e recebe (\d+) controles copiados\.$/,
    'The file goes from $1 to $2 characters and receives $3 copied controls.',
  ],
  [/^Excluir (.+)\?$/, 'Delete $1?'],
  [
    /^Esta definição é usada em 1 lugar\. Se ela sair, esses controles ficam sem origem\. Ctrl\+Z desfaz\.$/,
    'This definition is used in 1 place. If it goes, those controls lose their source. Ctrl+Z undoes it.',
  ],
  [
    /^Esta definição é usada em (\d+) lugares\. Se ela sair, esses controles ficam sem origem\. Ctrl\+Z desfaz\.$/,
    'This definition is used in $1 places. If it goes, those controls lose their source. Ctrl+Z undoes it.',
  ],
  [
    /^Valor atual em (.+)\. A alteração vale em (.+) e nos controles dentro dele\.$/,
    'Current value in $1. The change applies to $2 and to the controls inside it.',
  ],
  [/^Vale para os (\d+) estados de (.+)\.$/, 'It applies to the $1 states of $2.'],
  [/^Grava nos (\d+) estados de (.+)$/, 'Writes to the $1 states of $2'],
  [/^Grava em (.+)$/, 'Writes to $1'],
  [/^Grava (.+) em (.+)$/, 'Writes $1 to $2'],
  [
    /^Este valor vem de (.+), então o jogo decide\. Mude a origem desse dado\.$/,
    'This value comes from $1, so the game decides. Change the source of this data.',
  ],
  [
    /^A chave “(.+)” aparece mais de uma vez neste objeto\.$/,
    'The key “$1” appears more than once in this object.',
  ],
  [/^O caminho (.+) não existe neste arquivo\.$/, 'The path $1 does not exist in this file.'],
  [/^Controle alvo da modificação não encontrado: (.+)$/, 'Modification target control not found: $1'],
  [
    /^Copiar a lista herdada para (.+) \((\d+) controles\)\?$/,
    'Copy the inherited list to $1 ($2 controls)?',
  ],
  [/^Copiar a lista herdada para (.+)\?$/, 'Copy the inherited list to $1?'],
];
export function inheritanceText(text) {
  const row = sentences.find(([pattern]) => pattern.test(text));
  return row ? text.replace(row[0], row[1]) : text;
}
