// Conteúdo final de um pack exportado. Pasta, ZIP e MCPACK, no aplicativo e no navegador, passam por
// aqui e só diferem na escrita. As entradas são um Map de caminho em minúsculas para { relative, data }.
import { applyEdits, modify, parse } from 'jsonc-parser';

const uiJson = /^ui\/.+\.jsonc?$/i,
  uiSupportFile = /(?:^|\/)_(?:global_variables|ui_defs)\.jsonc?$/i,
  pathKey = value => value.replaceAll('\\', '/').toLowerCase(),
  encode = text => new TextEncoder().encode(text);

export const isUiDefinitionFile = relative => uiJson.test(relative) && !uiSupportFile.test(relative);
// Tipos de arquivo que um resource pack usa, conferidos nos samples oficiais e na wiki. O resto, como
// documento pessoal que estava na pasta ou configuração de ferramenta em pasta oculta, só sai se a pessoa
// confirmar no resumo da exportação. relative: o caminho inteiro, com barras normais.
export const isPackFile = relative =>
  !/(?:^|\/)\./.test(relative) &&
  /\.(?:jsonc?|png|jpe?g|tga|lang|ogg|fsb|wav|mp3|hdr|ttf|otf|material|bin)$/i.test(relative);
// O que o resumo mostra antes de exportar. relatives: os caminhos que vão sair.
export function exportContents(relatives, details = {}) {
  const inside = folder => relatives.filter(file => file.toLowerCase().startsWith(folder)).length,
    ui = inside('ui/'),
    textures = inside('textures/');
  return { ...details, files: relatives.length, ui, textures, other: relatives.length - ui - textures };
}

// O jsonc-parser recusa BOM, e UTF-16 só vira texto com o decodificador certo.
function decodeText(bytes) {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : 'utf-8';
  return new TextDecoder(encoding).decode(bytes);
}
function readObject(entry) {
  const errors = [];
  let data;
  try {
    data = parse(decodeText(entry.data), errors, { allowTrailingComma: true, disallowComments: false });
  } catch (error) {
    // O leitor é recursivo, e JSON fundo demais estoura a pilha dele.
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
  return !errors.length && data && typeof data === 'object' && !Array.isArray(data) ? data : null;
}
function listed(files, limit = 20) {
  const extra = files.length - limit;
  return files.slice(0, limit).join(', ') + (extra > 0 ? ' e mais ' + extra : '');
}
// A wiki pede listar só arquivos novos: caminho vanilla já está no catálogo do jogo. O texto só
// recebe os caminhos que faltam, então comentários e formatação do catálogo continuam como estavam.
function registerUiFiles(entries, candidates, vanillaFiles) {
  const entry = entries.get('ui/_ui_defs.json'),
    catalog = entry ? readObject(entry) : { ui_defs: [] };
  if (!Array.isArray(catalog.ui_defs)) throw Error('_ui_defs precisa conter uma lista ui_defs.');
  const known = new Set(
      [...catalog.ui_defs, ...vanillaFiles].filter(file => typeof file === 'string').map(pathKey),
    ),
    additions = candidates.filter(file => {
      const key = pathKey(file);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });
  if (!additions.length) return additions;
  let text = entry ? decodeText(entry.data) : '{\n  "ui_defs": []\n}\n';
  for (const file of additions)
    text = applyEdits(
      text,
      modify(text, ['ui_defs', -1], file, { formattingOptions: { insertSpaces: true, tabSize: 2 } }),
    );
  entries.set('ui/_ui_defs.json', {
    relative: entry?.relative ?? 'ui/_ui_defs.json',
    data: encode(text),
    origin: 'catálogo consolidado',
  });
  return additions;
}
// Manifest de resource pack com identificadores novos. generated_with é o campo que a documentação da
// Microsoft reserva para a ferramenta que gerou o arquivo.
export function packManifest({ name, description, tool }) {
  return {
    format_version: 2,
    header: {
      name,
      description,
      uuid: crypto.randomUUID(),
      version: [1, 0, 0],
      min_engine_version: [1, 21, 0],
    },
    modules: [{ type: 'resources', uuid: crypto.randomUUID(), version: [1, 0, 0] }],
    ...(tool ? { metadata: { generated_with: { bedrock_ui_manager: [tool] } } } : {}),
  };
}
function ensureManifest(entries, title) {
  const entry = entries.get('manifest.json');
  if (entry) {
    const manifest = readObject(entry);
    if (!manifest) throw Error('JSON inválido em manifest.json');
    if (!Array.isArray(manifest.modules) || !manifest.modules.some(module => module?.type === 'resources'))
      throw Error('O projeto não é um resource pack.');
    return false;
  }
  entries.set('manifest.json', {
    relative: 'manifest.json',
    origin: 'manifest gerado',
    data: encode(
      JSON.stringify(
        packManifest({ name: title, description: 'UI exportada pelo Bedrock UI Manager' }),
        null,
        2,
      ) + '\n',
    ),
  });
  return true;
}
// Recusa JSON quebrado em ui/, confere manifest e registra as UIs novas. Toda UI da exportação com
// namespace entra no catálogo, tenha ela sido indexada ou não: o que vale é o que vai sair no pack.
// uiFiles só precisam estar lá. Sem namespace, como a ligação com uma tela, o arquivo não vai ao catálogo.
export function finishExportEntries(
  entries,
  { uiFiles = [], vanillaFiles = [], title = 'Bedrock UI export' } = {},
) {
  for (const file of uiFiles)
    if (!entries.has(pathKey(file))) throw Error('Definição UI ausente na exportação: ' + file);
  const invalid = [],
    definitions = [];
  for (const [key, entry] of entries)
    if (uiJson.test(key)) {
      const data = readObject(entry);
      if (!data) invalid.push(entry.relative);
      else if (isUiDefinitionFile(key) && typeof data.namespace === 'string')
        definitions.push(entry.relative);
    }
  if (invalid.length) throw Error('JSON inválido. Corrija antes de exportar: ' + listed(invalid.sort()));
  return {
    registered: registerUiFiles(entries, definitions.sort(), vanillaFiles),
    manifestCreated: ensureManifest(entries, title),
  };
}
