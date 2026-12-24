// O que dizer da pasta que a pessoa abriu e de como mostrar as abas de vários packs. Fica fora de app.js
// para os textos e as regras terem teste sem abrir o aplicativo.
import { isUiDefinitionFile } from '../export-entries.mjs';
import { parseUI } from './model.js';

const choosePack =
  'Escolha a pasta do pack, onde fica manifest.json, ou crie um com Novo pack na tela Início.';
const relativeOf = file => file.relative.replaceAll('\\', '/');
export const fileCount = count => count + (count === 1 ? ' arquivo' : ' arquivos');
const listed = (names, limit = 3) =>
  names.slice(0, limit).join(', ') + (names.length > limit ? ' e mais ' + (names.length - limit) : '');

// Primeira UI do catálogo do pack, ou a primeira da pasta ui/ quando o catálogo não ajuda.
export function firstUiFile(source) {
  const files = new Map((source.files || []).map(file => [relativeOf(file).toLowerCase(), file])),
    catalog = source.texts?.find(row => row.path === files.get('ui/_ui_defs.json')?.path),
    entries = catalog ? parseUI(catalog.text).data?.ui_defs : null;
  for (const relative of Array.isArray(entries) ? entries : []) {
    const file = typeof relative === 'string' && files.get(relative.replaceAll('\\', '/').toLowerCase());
    if (file) return file;
  }
  return [...files.values()]
    .filter(file => isUiDefinitionFile(relativeOf(file)))
    .sort((a, b) => relativeOf(a).localeCompare(relativeOf(b)))[0];
}

// manifest.json dentro de subpasta: a pessoa abriu a pasta de cima. Só o primeiro nível de cada pack conta.
function innerPacks(files) {
  const roots = files
    .map(file => relativeOf(file).match(/^(.+)\/manifest\.json$/i)?.[1])
    .filter(Boolean)
    .sort();
  return roots.filter(root => !roots.some(other => root.startsWith(other + '/')));
}

// message: o que aconteceu e o que fazer. kind: empty (nada de pack), warning (abriu com ressalva), ok.
export function packStatus(source, invalidFiles = []) {
  const files = source.files || [],
    names = files.map(file => relativeOf(file).toLowerCase()),
    label = source.label || '',
    manifest = names.includes('manifest.json'),
    ui = names.some(name => name.startsWith('ui/')),
    textures = names.some(name => name.startsWith('textures/'));
  if (!files.length)
    return {
      kind: 'empty',
      message: 'Esta pasta está vazia ou não tem arquivos de pack, e nada mudou. ' + choosePack,
    };
  if (source.mount)
    return {
      kind: 'warning',
      message:
        'Você abriu só a pasta ' +
        source.mount +
        '/ de um pack. Para usar o pack inteiro, abra a pasta acima dela, onde fica manifest.json.',
    };
  const broken = invalidFiles.find(row => row.relative.toLowerCase() === 'manifest.json');
  if (broken)
    return {
      kind: 'warning',
      message:
        'manifest.json com problema. ' +
        broken.message +
        '. Corrija esse arquivo para o jogo aceitar o pack.',
    };
  if (manifest) {
    const row = source.texts?.find(text => text.path === files[names.indexOf('manifest.json')].path),
      modules = row ? parseUI(row.text).data?.modules : null;
    if (Array.isArray(modules) && !modules.some(module => module?.type === 'resources'))
      return {
        kind: 'warning',
        message:
          'O manifest.json desta pasta não declara um resource pack. Para editar UI, abra a pasta do Resource Pack (RP) do addon.',
      };
  } else {
    const inner = innerPacks(files);
    if (inner.length)
      return {
        kind: 'warning',
        message:
          'Esta pasta não é um pack, mas tem packs dentro: ' + listed(inner) + '. Abra a pasta de um deles.',
      };
    if (!ui && !textures)
      return {
        kind: 'warning',
        message: 'Esta pasta não parece um pack: faltam manifest.json, ui/ e textures/. ' + choosePack,
      };
    return {
      kind: 'warning',
      message:
        'Esta pasta tem ' +
        (ui && textures ? 'ui/ e textures/' : ui ? 'ui/' : 'textures/') +
        ', mas falta manifest.json. Dá para editar, e a exportação cria um manifest novo. Se o pack for outro, escolha a pasta onde fica manifest.json.',
    };
  }
  const first = firstUiFile(source);
  return {
    kind: 'ok',
    message:
      'Pack aberto: ' +
      label +
      ' · ' +
      fileCount(files.length) +
      '.' +
      (first
        ? ' Para começar, abra ' + relativeOf(first) + '.'
        : ' Ainda não há UI neste pack: use UI vazia e salve na pasta ui/.'),
  };
}

// Texto de cada aba. Só nome repetido em packs diferentes ganha o pack, para o nome curto continuar curto.
export function tabCaptions(documents, projectLabel) {
  const packs = new Map();
  for (const row of documents)
    packs.set(row.name, (packs.get(row.name) || new Set()).add(row.contextProject ?? null));
  return documents.map(row =>
    packs.get(row.name).size > 1 && row.contextProject
      ? row.name + ' · ' + projectLabel(row.contextProject)
      : row.name,
  );
}
