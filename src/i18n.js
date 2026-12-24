import { inheritanceText } from './i18n-inheritance.js';
import en from './i18n/app.en.json' with { type: 'json' };
import es from './i18n/app.es.json' with { type: 'json' };
import { catalogueText } from './i18n/runtime.js';
const catalogues = { en, es };
const loadCatalogue = {
  fr: () => import('./i18n/app.fr.json', { with: { type: 'json' } }),
  de: () => import('./i18n/app.de.json', { with: { type: 'json' } }),
  it: () => import('./i18n/app.it.json', { with: { type: 'json' } }),
  ja: () => import('./i18n/app.ja.json', { with: { type: 'json' } }),
  pl: () => import('./i18n/app.pl.json', { with: { type: 'json' } }),
};
const filesCount = count => count + (count === '1' ? ' file' : ' files');
const englishCount = (count, noun) => count + ' ' + noun + (count === '1' ? '' : 's');
export class InterfaceLanguage {
  constructor(locale = 'pt-BR') {
    this.locale = locale;
    // O idioma salvo vale desde a abertura, não só depois de trocar em Configurações.
    // Sem documentElement (testes de lógica sem DOM completo) não há página para marcar.
    if (document.documentElement) document.documentElement.lang = locale;
    this.texts = new WeakMap();
    this.attributes = new WeakMap();
    this.pending = new Set();
    this.observer = new MutationObserver(records => {
      for (const record of records)
        if (record.type === 'characterData') this.pending.add(record.target);
        else if (record.type === 'childList') for (const node of record.addedNodes) this.pending.add(node);
        else this.pending.add(record.target);
      if (!this.frame)
        this.frame = requestAnimationFrame(() => {
          this.frame = 0;
          const roots = new Set(this.pending);
          this.pending.clear();
          for (const root of roots) {
            if (!root.isConnected) continue;
            let covered = false;
            for (let parent = root.parentNode; parent; parent = parent.parentNode)
              if (roots.has(parent)) {
                covered = true;
                break;
              }
            if (!covered) this.translate(root);
          }
        });
    });
    this.observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title', 'aria-label', 'placeholder'],
    });
    this.translate(document.body);
    this.load(locale);
  }
  t(text) {
    if (this.locale === 'pt-BR') return text;
    const match = /^(\s*)(.*?)(\s*)$/s.exec(text);
    const translated = catalogueText(catalogues[this.locale], match[2], this.locale !== 'en');
    if (translated !== null) return match[1] + translated + match[3];
    let value = en[match[2]];
    if (!value) {
      const core = match[2],
        prefixes = {
          'Expandir animações de ': 'Expand animations for ',
          'Recolher animações de ': 'Collapse animations for ',
          'Selecionar controle ': 'Select control ',
          'Expandir filhos de ': 'Expand children of ',
          'Recolher filhos de ': 'Collapse children of ',
          'Curva ': 'Curve ',
          'Usos locais de ': 'Local uses of ',
          'Referências de ': 'References to ',
          'Namespace: ': 'Namespace: ',
          'Definição: ': 'Definition: ',
          'Propriedade ': 'Property ',
          'Ver origem de ': 'Show origin of ',
          'Remover override de ': 'Remove override for ',
          'Abrir documentação de ': 'Open documentation for ',
          'Editar parâmetro ': 'Edit parameter ',
          'Gravação na definição compartilhada · ': 'Writing the shared definition · ',
          'Gravação na instância deste contexto': 'Writing the instance in this context',
          'Selecionado: ': 'Selected: ',
          'Editando ': 'Editing ',
          'Referência não resolvida: ': 'Unresolved reference: ',
          'Herança circular: ': 'Circular inheritance: ',
          'Identificador duplicado entre irmãos: ': 'Duplicate sibling identifier: ',
          'Textura não encontrada nas fontes de recursos: ': 'Texture missing from resource sources: ',
          'Caminho de textura fora do padrão: ': 'Non-standard texture path: ',
          'Dependência JSON UI ausente: ': 'Missing JSON UI dependency: ',
          'JSON inválido. Corrija antes de exportar: ': 'Invalid JSON. Fix it before exporting: ',
          'UI nova fora de ui/_ui_defs.json. Exportar o pack registra na cópia exportada: ':
            'New UI missing from ui/_ui_defs.json. Exporting the pack registers it in the exported copy: ',
          'Arquivos fora de ui/ ainda não registrados em ui/_ui_defs.json: ':
            'Files outside ui/ not yet registered in ui/_ui_defs.json: ',
          'Edição de referência protegida sai como arquivo do pack: ':
            'Edit to a protected reference is exported as a pack file: ',
          'Documento ainda sem arquivo entra no pack como: ': 'Document without a file enters the pack as: ',
          'Arquivos internos que não abriram ficaram no pack como arquivos comuns: ':
            'Inner files that could not be opened stay in the pack as regular files: ',
          'Tradução alterada fora do pack não entra na exportação. Para levar, use Criar override no pack em Localização: ':
            'A translation edited outside the pack stays out of the export. To include it, use Create pack override in Localization: ',
          'Aba de fora do pack aberto não entra na exportação. Para levar, salve o arquivo dentro do pack: ':
            'A tab from outside the open pack stays out of the export. To include it, save the file inside the pack: ',
          'Arquivo vanilla sem edição fica de fora, porque o jogo já tem esse arquivo. Edite antes de exportar: ':
            'An unedited vanilla file stays out because the game already has it. Edit it before exporting: ',
          'A exportação não foi gravada e o destino ficou como estava. Confira se há espaço em disco e se o arquivo não está aberto em outro programa: ':
            'The export was not written and the destination was left as it was. Check the free disk space and that the file is not open in another program: ',
          'A pasta do pack não foi encontrada. Abra o pack de novo: ':
            'The pack folder was not found. Open the pack again: ',
          'Aba de outro pack fica de fora desta exportação: ':
            'A tab from another pack stays out of this export: ',
          'Ligação com tela do jogo ainda não validada no jogo: ':
            'Link to a game screen not validated in the game yet: ',
          'Corrija o JSON do arquivo da tela antes de ligar a UI: ':
            'Fix the JSON of the screen file before linking the UI: ',
          'ZIP exportado: ': 'ZIP exported: ',
          'Textura literal não encontrada: ': 'Missing literal texture: ',
          'Âncora não reconhecida: ': 'Unknown anchor: ',
          'Valor fora da lista conhecida: ': 'Value outside the known list: ',
          'O valor foi mantido no arquivo. Valores conhecidos: ':
            'The value was kept in the file. Known values: ',
          'Nível de experiência · ': 'Experience level · ',
          'Mostrar nível · ': 'Show level · ',
          'Progresso da experiência · ': 'Experience progress · ',
          'Prévia: ': 'Preview: ',
          'Uma pasta de recursos salva não foi encontrada. Se ela fica em um disco externo, conecte o disco e abra o aplicativo de novo. Se não usa mais, remova em Recursos. Pasta: ':
            'A saved resource folder was not found. If it is on an external drive, connect the drive and open the app again. If you no longer use it, remove it in Resources. Folder: ',
          'O arquivo com as pastas de recursos salvas estava danificado, e parte da lista se perdeu. Adicione de novo em Recursos as pastas que faltarem. O arquivo original foi guardado em: ':
            'The file with your saved resource folders was damaged, and part of the list was lost. Add the missing folders again in Resources. The original file was kept at: ',
          'Não salvo: ': 'Not saved: ',
          'Não exportado: ': 'Not exported: ',
          'Não concluído: ': 'Not completed: ',
          'Não foi possível abrir: ': 'Could not open: ',
          'Guardado em ': 'Kept on ',
          'Salvo em ': 'Saved to ',
          'Salvo, mas com JSON inválido: ': 'Saved, but with invalid JSON: ',
          'Restaurar rascunho ': 'Restore draft ',
          'Descartar rascunho ': 'Discard draft ',
          'Rascunho danificado separado em ': 'Damaged draft set aside in ',
          'Não foi possível ler os rascunhos guardados: ': 'Could not read the kept drafts: ',
        };
      // A whole sentence of the dictionary wins, with or without the file name after it.
      const prefix = !en[core.split(' · ')[0]] && Object.keys(prefixes).find(p => core.startsWith(p));
      if (prefix)
        value =
          prefixes[prefix] +
          (/^(?:Prévia|Não)/.test(prefix) ? this.t(core.slice(prefix.length)) : core.slice(prefix.length));
      else {
        const parts = core.split(' · ');
        value =
          parts.length > 1 && en[parts[0]]
            ? [en[parts[0]], ...parts.slice(1)].join(' · ')
            : core
                .replace(/^JSON inválido na linha (\d+), coluna (\d+)$/, 'Invalid JSON on line $1, column $2')
                .replace(/^JSON inválido na linha (\d+)$/, 'Invalid JSON on line $1')
                .replace(/^(\d+) resultado\(s\)/, '$1 result(s)')
                .replace(/(\d+) arquivo\(s\) com sintaxe parcial/, '$1 file(s) with partial syntax')
                .replace(
                  'Nenhum uso resolvível deste alias no escopo local.',
                  'No resolvable uses of this alias in its local scope.',
                )
                .replace('Nenhuma referência resolvível encontrada.', 'No resolvable reference found.')
                .replace(
                  /^Recursos recarregados\. Novos: (\d+) · Alterados: (\d+) · Removidos: (\d+)\.$/,
                  'Resources reloaded. New: $1 · Changed: $2 · Removed: $3.',
                )
                .replace(
                  /^O arquivo (.+) segue em uso por outro programa\. Feche esse programa e use Recarregar recursos\.$/,
                  'The file $1 is still in use by another program. Close that program and use Reload resources.',
                )
                .replace(
                  /^Esta imagem tem (\d+) × (\d+) px e passa do limite de 1 milhão de pixels do editor interno\. Use Abrir no editor externo\. O arquivo não foi alterado\.$/,
                  'This image is $1 × $2 px, over the 1 million pixel limit of the internal editor. Use Open in external editor. The file was not changed.',
                )
                .replace(
                  /^O programa (.+) não abriu \((.+)\)\. Clique de novo para escolher outro\.$/,
                  'The program $1 did not open ($2). Click again to choose another one.',
                )
                .replace(
                  /^Este rascunho foi salvo como cópia em (.+) e é diferente deste arquivo\.$/,
                  'This draft was saved as a copy at $1 and is different from this file.',
                )
                .replace(
                  /^Já existe um arquivo em (.+)\. Escolha outro nome: a importação não substitui imagens\.$/,
                  'A file already exists at $1. Choose another name: importing does not replace images.',
                )
                .replace(
                  /Arquivo não encontrado no disco: (.+)\. Confira se ele foi movido ou renomeado e use Recarregar recursos\.$/,
                  'File not found on disk: $1. Check whether it was moved or renamed and use Reload resources.',
                )
                .replace(
                  /O arquivo da imagem (.+) está em uso por outro programa ou sem permissão de leitura\. Feche esse programa e use Recarregar recursos\.$/,
                  'The file of the image $1 is in use by another program or cannot be read. Close that program and use Reload resources.',
                )
                .replace(
                  /A imagem (.+) passa do limite de 32 MB da prévia\. Reduza o arquivo em um editor de imagens: (.+)\.$/,
                  'The image $1 is over the 32 MB limit of the preview. Reduce the file in an image editor: $2.',
                )
                .replace(
                  /A imagem (.+) não abre: o TGA está corrompido ou usa um formato que a prévia não lê\. Abra (.+) em um editor de imagens e salve de novo como TGA de 24 ou 32 bits ou como PNG\.$/,
                  'The image $1 does not open: the TGA is corrupted or uses a format the preview cannot read. Open $2 in an image editor and save it again as a 24 or 32 bit TGA or as PNG.',
                )
                .replace(
                  /A imagem (.+) não abre: o arquivo está corrompido ou não é uma imagem\. Abra (.+) em um editor de imagens e salve de novo em PNG ou TGA\.$/,
                  'The image $1 does not open: the file is corrupted or is not an image. Open $2 in an image editor and save it again as PNG or TGA.',
                )
                .replace(
                  /A imagem (.+) não abriu\. Confira o arquivo (.+) e use Recarregar recursos\.$/,
                  'The image $1 did not open. Check the file $2 and use Reload resources.',
                )
                .replace(
                  /A imagem (.+) não pôde ser lida\. O arquivo está em uso por outro programa ou sem permissão de leitura\. A leitura será repetida sozinha\.$/,
                  'The image $1 could not be read. The file is in use by another program or cannot be read. The read will be repeated automatically.',
                )
                .replace(
                  /A imagem (.+) não pôde ser relida e a prévia mostra a última versão boa\. O arquivo está em uso por outro programa ou sem permissão de leitura\. A leitura será repetida sozinha\.$/,
                  'The image $1 could not be read again and the preview shows the last good version. The file is in use by another program or cannot be read. The read will be repeated automatically.',
                )
                .replace(
                  /Os metadados da imagem (.+) têm um erro de JSON e foram ignorados, então o nine-slice não vale\. Corrija (.+)\.$/,
                  'The metadata of the image $1 has a JSON error and was ignored, so its nine-slice does not apply. Fix $2.',
                )
                .replace(
                  /A textura (.+) tem mais de um arquivo: (.+)\. A prévia abre (.+), mas o jogo pode escolher outro\. Mantenha um só ou confira no Minecraft\.$/,
                  'The texture $1 has more than one file: $2. The preview opens $3, but the game may choose another one. Keep only one or check it in Minecraft.',
                )
                .replace(
                  /^(.+) é um link para (.+), e o app não lê links\. Adicione esta pasta para ver os arquivos na prévia, ou copie-os para o pack\. Ela não entra no ZIP exportado\.$/,
                  '$1 is a link to $2, and the app does not read links. Add this folder to see the files in the preview, or copy them into the pack. It is not included in the exported ZIP.',
                )
                .replace(
                  /^(.+) é um link para (.+), dentro do próprio pack, e o app não lê links\. Use o caminho real da pasta no JSON\.$/,
                  '$1 is a link to $2, inside the pack itself, and the app does not read links. Use the real path of the folder in the JSON.',
                )
                .replace(
                  /^(.+) é um link para (.+), que contém o próprio pack\. O app não lê links, e este formaria um ciclo\.$/,
                  '$1 is a link to $2, which contains the pack itself. The app does not read links, and this one would form a cycle.',
                )
                .replace(
                  /^(.+) é um link para o arquivo (.+), e o app não lê links\. Copie o arquivo para o pack\.$/,
                  '$1 is a link to the file $2, and the app does not read links. Copy the file into the pack.',
                )
                .replace(
                  /^(.+) é um link quebrado: o destino não existe mais\. Refaça o link ou apague-o\.$/,
                  '$1 is a broken link: its target no longer exists. Make the link again or delete it.',
                )
                .replace(
                  /^Links não lidos: (.+?)( e mais (\d+))?\. Veja em Recursos\.$/,
                  (_, names, more, count) =>
                    'Unread links: ' + names + (more ? ' and ' + count + ' more' : '') + '. See Resources.',
                )
                .replace(/^Links não lidos · (\d+)$/, 'Unread links · $1')
                .replace(
                  /A textura (.+) fica em (.+), que é um link para outra pasta, e o app não lê links\. Veja o que fazer em Recursos\.$/,
                  'The texture $1 is in $2, which is a link to another folder, and the app does not read links. See what to do in Resources.',
                )
                .replace(
                  /^(\d+) erros? (confirmados? )?· (\d+) avisos? · (\d+) informaç(?:ão|ões)( de contexto)?(?: · (\d+) resultados?)?$/,
                  (_, errors, confirmed, warnings, info, context, shown) =>
                    englishCount(errors, confirmed ? 'confirmed error' : 'error') +
                    ' · ' +
                    englishCount(warnings, 'warning') +
                    ' · ' +
                    englishCount(info, context ? 'context note' : 'note') +
                    (shown === undefined ? '' : ' · ' + englishCount(shown, 'result')),
                )
                .replace(
                  /^JSON inválido na linha (\d+), coluna (\d+): /,
                  'Invalid JSON at line $1, column $2: ',
                )
                .replace(
                  /^Arquivos que saem: (\d+) \(interface: (\d+), textura: (\d+), outros: (\d+)\)\.$/,
                  'Files going out: $1 (interface: $2, texture: $3, other: $4).',
                )
                .replace(
                  'Ficam de fora por não serem de resource pack: ',
                  'Left out because they are not resource pack files: ',
                )
                .replace('Registradas em ui/_ui_defs.json: ', 'Registered in ui/_ui_defs.json: ')
                .replace(/^Projeto ativo agora: (.+?)\.(?= |$)/, 'Active project is now: $1.')
                .replace(
                  /^Projeto ativo: (.+?)\. Cada aba usa o pack dela\./,
                  'Active project: $1. Each tab uses its own pack.',
                )
                .replace(' As abas do outro pack continuam abertas.', " The other pack's tabs stay open.")
                .replace(
                  /^Base vanilla aberta só para consulta: (.+) · (\d+) arquivos?\./,
                  (_, name, count) =>
                    'Vanilla base opened for reference only: ' + name + ' · ' + filesCount(count) + '.',
                )
                .replace(
                  /^Recursos adicionados: (.+) · (\d+) arquivos?\./,
                  (_, name, count) => 'Resources added: ' + name + ' · ' + filesCount(count) + '.',
                )
                .replace(
                  /^Já existe uma pasta com esse nome e ela tem arquivos: (.+)\. Escolha outro nome ou outra pasta\.$/,
                  'A folder with this name already exists and has files: $1. Choose another name or another folder.',
                )
                .replace(
                  /^Pasta exportada: (.+) · (\d+) arquivos?$/,
                  (_, folder, count) => 'Folder exported: ' + folder + ' · ' + filesCount(count),
                )
                .replace(
                  /^Arquivo não encontrado: (.+)\. Ele foi apagado ou movido depois de aberto\. Confira o arquivo e exporte de novo\.$/,
                  'File not found: $1. It was deleted or moved after being opened. Check the file and export again.',
                )
                .replace(
                  /^Já existe um arquivo com esse nome: (.+)\. Escolha outro nome ou outra pasta\.$/,
                  'A file with this name already exists: $1. Choose another name or another folder.',
                )
                .replace(
                  /^UI ligada à tela em (.+)\. Ligação ainda não validada no jogo: exporte o pack e confira a tela no Minecraft\.$/,
                  'UI linked to the screen in $1. Link not validated in the game yet: export the pack and check the screen in Minecraft.',
                )
                .replace(
                  /^Pack criado em (.+)\. Desenhe a UI e salve para ela ficar no pack\.$/,
                  'Pack created at $1. Draw the UI and save it to keep it in the pack.',
                )
                .replace(
                  /^(ui\/.+) já é um arquivo do jogo\. Escolha outro nome para a UI\.$/,
                  '$1 is already a game file. Choose another name for the UI.',
                )
                .replace(
                  /^O namespace (.+) já é usado pelo jogo\. Escolha outro nome para a UI\.$/,
                  'The namespace $1 is already used by the game. Choose another name for the UI.',
                )
                .replace(
                  /^Pack aberto: (.+) · (\d+) arquivos?\./,
                  (_, name, count) => 'Pack opened: ' + name + ' · ' + filesCount(count) + '.',
                )
                .replace(/ Para começar, abra (.+?)\.(?= |$)/, ' To start, open $1.')
                .replace(
                  ' Ainda não há UI neste pack: use UI vazia e salve na pasta ui/.',
                  ' This pack has no UI yet: use Empty UI and save it in the ui/ folder.',
                )
                .replace(
                  'Esta pasta está vazia ou não tem arquivos de pack, e nada mudou.',
                  'This folder is empty or has no pack files, and nothing changed.',
                )
                .replace(
                  /Você abriu só a pasta (\w+)\/ de um pack\. Para usar o pack inteiro, abra a pasta acima dela, onde fica manifest\.json\./,
                  'You opened only the $1/ folder of a pack. To use the whole pack, open the folder above it, where manifest.json is.',
                )
                .replace(
                  /manifest\.json com problema\. JSON inválido na linha (\d+), coluna (\d+): manifest\.json\. Corrija esse arquivo para o jogo aceitar o pack\./,
                  'manifest.json has a problem. Invalid JSON at line $1, column $2: manifest.json. Fix this file so the game accepts the pack.',
                )
                .replace(
                  'O manifest.json desta pasta não declara um resource pack. Para editar UI, abra a pasta do Resource Pack (RP) do addon.',
                  'The manifest.json in this folder does not declare a resource pack. To edit UI, open the folder of the addon Resource Pack (RP).',
                )
                .replace(
                  /Esta pasta não é um pack, mas tem packs dentro: (.+?)\. Abra a pasta de um deles\./,
                  'This folder is not a pack, but it has packs inside: $1. Open the folder of one of them.',
                )
                .replace(
                  'Esta pasta não parece um pack: faltam manifest.json, ui/ e textures/.',
                  'This folder does not look like a pack: manifest.json, ui/ and textures/ are missing.',
                )
                .replace(
                  /Esta pasta tem (ui\/ e textures\/|ui\/|textures\/), mas falta manifest\.json\. Dá para editar, e a exportação cria um manifest novo\. Se o pack for outro, escolha a pasta onde fica manifest\.json\./,
                  (_, folders) =>
                    'This folder has ' +
                    folders.replace(' e ', ' and ') +
                    ', but manifest.json is missing. You can edit it, and exporting creates a new manifest. If the pack is another one, choose the folder where manifest.json is.',
                )
                .replace(
                  'Escolha a pasta do pack, onde fica manifest.json, ou crie um com Novo pack na tela Início.',
                  'Choose the pack folder, where manifest.json is, or create one with New pack on the Home screen.',
                )
                .replace(
                  ' Arquivos com JSON inválido ficaram de fora: ',
                  ' Files with invalid JSON were left out: ',
                )
                .replace(/ e mais (\d+)\.$/, ' and $1 more.')
                .replace(/ e mais (\d+)\. Open the folder/, ' and $1 more. Open the folder')
                .replace(
                  /^Apaga as cópias que dá para refazer importando o arquivo de novo: (\d+) de (\d+), /,
                  'Deletes the copies that can be recreated by importing the file again: $1 of $2, ',
                )
                .replace(
                  ' Cópias com alterações, de versão anterior do aplicativo ou em uso ficam guardadas. Para apagar essas, use Abrir pasta.',
                  ' Copies with changes, from an earlier version of the app or in use are kept. To delete those, use Open folder.',
                );
      }
    }
    // UX-26: numa mensagem montada com ' · ', cada parte é traduzida, não só a primeira.
    if (!en[match[2]]) value = value.split(' · ').map(translateSegment).join(' · ');
    value = inheritanceText(value);
    if (value === match[2]) value = catalogueText(catalogues[this.locale], value) ?? value;
    return match[1] + value + match[3];
  }
  translate(root) {
    const excluded = node =>
      node.parentElement?.closest(
        '.cm-editor,.monaco-editor,.studio-code-editor,pre,code,input,textarea,.selection-context,#tree,#files,#tabs,.translation-row,.translation-sample,.animation-list-entry,[data-user-content]',
      );
    const text = node => {
      if (excluded(node)) return;
      let state = this.texts.get(node);
      if (!state || node.nodeValue !== state.last) state = { original: node.nodeValue };
      const translated = this.t(state.original);
      state.last = translated;
      this.texts.set(node, state);
      if (node.nodeValue !== translated) node.nodeValue = translated;
    };
    if (root.nodeType === 3) {
      text(root);
      return;
    }
    if (root.nodeType !== 1) return;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode()); ) text(node);
    for (const node of [root, ...root.querySelectorAll('[title],[aria-label],[placeholder]')]) {
      if (node.closest('.cm-editor,.monaco-editor,.studio-code-editor,[data-user-content]')) continue;
      let state = this.attributes.get(node);
      if (!state) this.attributes.set(node, (state = {}));
      for (const name of ['title', 'aria-label', 'placeholder']) {
        if (!node.hasAttribute(name)) continue;
        const value = node.getAttribute(name),
          previous = state[name];
        const original = previous && value === previous.last ? previous.original : value,
          last = this.t(original);
        state[name] = { original, last };
        if (value !== last) node.setAttribute(name, last);
      }
    }
  }
  set(locale) {
    this.locale = locale;
    document.documentElement.lang = locale;
    this.translate(document.body);
    this.load(locale);
  }
  load(locale) {
    if (!loadCatalogue[locale] || catalogues[locale]) return;
    loadCatalogue[locale]()
      .then(({ default: catalogue }) => {
        catalogues[locale] = catalogue;
        if (this.locale === locale) this.translate(document.body);
      })
      .catch(error => console.warn('Interface catalogue unavailable', locale, error));
  }
}
/**
 * Tradução de uma parte de mensagem montada (UX-26): frase do dicionário, contagem conhecida ou
 * "Rótulo: valor", com o rótulo no dicionário como "Rótulo:".
 *
 * Exemplo: `translateSegment('sem coleção')` devolve 'no collection'.
 * Exemplo: `translateSegment('Contexto ativo: main')` devolve 'Active context: main'.
 *
 * Aviso: nomes e números ficam como estão; parte que não é reconhecida volta sem mudança.
 * @param {string} segment
 * @returns {string}
 */
function translateSegment(segment) {
  if (Object.hasOwn(en, segment)) return en[segment];
  const counts = [
    [/^(\d+) usos? da definição$/, '$1 use(s) of the definition'],
    [/^(\d+) usos? deste contexto$/, '$1 use(s) in this context'],
    [/^(\d+) animaç(?:ão|ões) vinculadas?$/, '$1 linked animation(s)'],
    [/^(\d+) visíve(?:l|is) \/ (\d+) instanciados?$/, '$1 visible / $2 instantiated'],
  ];
  for (const [pattern, english] of counts)
    if (pattern.test(segment)) return segment.replace(pattern, english);
  const label = /^([^:]+): (.+)$/s.exec(segment);
  if (label && Object.hasOwn(en, label[1] + ':')) return en[label[1] + ':'] + ' ' + label[2];
  return segment;
}
