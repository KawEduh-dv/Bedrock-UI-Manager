// Fontes do jogo instaladas pela pessoa em userData/fonts. Sem Electron, para os testes usarem a mesma regra.
const fs = require('node:fs/promises');
const path = require('node:path');
const { readFontNames } = require('./font-metadata.cjs');
const { fontExtensions, gameFonts, recognizeGameFont } = require('./game-font-catalog.mjs');
const { isRawFailure, plainError } = require('./error-text.cjs');

const MAX_FONT_BYTES = 16 * 1024 * 1024;
const isFontFile = name => fontExtensions.includes(path.extname(name).slice(1).toLowerCase());
// What the system answered goes to the technical log; the screen gets the sentence of error-text.cjs.
function refusal(error, log) {
  if (!isRawFailure(error)) return error.message;
  log?.(error);
  return plainError('gameFonts', error);
}

async function inspectFont(file) {
  const name = path.basename(file);
  if (!isFontFile(name))
    throw Error(name + ' não é uma fonte. Escolha um arquivo .ttf, .otf, .woff ou .woff2.');
  const stat = await fs.stat(file);
  if (stat.size > MAX_FONT_BYTES) throw Error(name + ' é maior que 16 MB e não pode ser usada.');
  const bytes = await fs.readFile(file);
  let names;
  try {
    ({ names } = readFontNames(bytes));
  } catch {
    throw Error(name + ' está danificado ou não é uma fonte. Escolha outro arquivo.');
  }
  return { name, bytes, names, family: recognizeGameFont({ file: name, names }) };
}

// A primeira pasta tem prioridade: a fonte da pessoa vale mais que a de desenvolvimento.
async function readGameFonts(folders, log) {
  const fonts = new Map(),
    ignored = [];
  for (const { folder, origin } of folders) {
    const entries = await fs.readdir(folder, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const entry of entries) {
      if (!entry.isFile() || !isFontFile(entry.name)) continue;
      try {
        const font = await inspectFont(path.join(folder, entry.name));
        if (!font.family) {
          // Noto Sans também mora em src/fonts, mas é a fonte padrão e não precisa de aviso.
          if (origin !== 'dev') ignored.push({ file: entry.name, reason: 'not-game-font' });
          continue;
        }
        if (fonts.has(font.family)) continue;
        const { label } = gameFonts.find(row => row.family === font.family);
        fonts.set(font.family, {
          family: font.family,
          label,
          file: entry.name,
          origin,
          data: new Uint8Array(font.bytes),
        });
      } catch (error) {
        ignored.push({ file: entry.name, reason: 'invalid', message: refusal(error, log) });
      }
    }
  }
  return { fonts: [...fonts.values()], ignored };
}

// O nome padronizado garante uma só cópia por papel, mesmo quando a extensão muda.
async function installGameFont(folder, source, family) {
  if (!gameFonts.some(row => row.family === family)) throw Error('Fonte do jogo desconhecida.');
  const { bytes } = await inspectFont(source);
  await fs.mkdir(folder, { recursive: true });
  const target = path.join(folder, family + path.extname(source).toLowerCase()),
    temporary = target + '.tmp';
  await fs.writeFile(temporary, bytes);
  await fs.rename(temporary, target);
  for (const extension of fontExtensions) {
    const other = path.join(folder, family + '.' + extension);
    if (other !== target) await fs.rm(other, { force: true });
  }
  return target;
}

// Arquivo cujo nome e conteúdo não dizem qual fonte ele é: a pessoa escolhe o papel dele na prévia.
async function askFamily({ dialog, parent }, name) {
  const { response } = await dialog.showMessageBox(parent(), {
    type: 'question',
    message: 'Qual fonte do jogo é ' + name + '?',
    detail: 'O arquivo não diz qual fonte ele é. Escolha onde a prévia deve usá-lo.',
    buttons: [...gameFonts.map(font => font.label), 'Ignorar arquivo'],
    cancelId: gameFonts.length,
  });
  return gameFonts[response]?.family ?? null;
}

function gameFontsHandler(host) {
  const { dialog, shell, parent, folder, devFolder, log } = host;
  const list = async () => ({
    ...(await readGameFonts(
      [{ folder, origin: 'user' }, ...(devFolder ? [{ folder: devFolder, origin: 'dev' }] : [])],
      log,
    )),
    folder,
  });
  return async ({ action } = {}) => {
    if (action === 'list') return list();
    if (action === 'open') {
      await fs.mkdir(folder, { recursive: true });
      const failure = await shell.openPath(folder);
      if (failure) throw Error(failure);
      return true;
    }
    if (action !== 'add') throw Error('Ação de fontes inválida.');
    const selection = await dialog.showOpenDialog(parent(), {
      title: 'Adicionar fontes do jogo',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Fontes', extensions: fontExtensions }],
    });
    if (selection.canceled) return null;
    const added = [],
      rejected = [];
    for (const file of selection.filePaths) {
      try {
        const { name, family } = await inspectFont(file),
          chosen = family ?? (await askFamily(host, name));
        if (!chosen) continue;
        await installGameFont(folder, file, chosen);
        added.push(chosen);
      } catch (error) {
        rejected.push(refusal(error, log));
      }
    }
    return { ...(await list()), added, rejected };
  };
}

module.exports = { gameFontsHandler, inspectFont, installGameFont, readGameFonts };
