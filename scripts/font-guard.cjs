// Guarda da distribuição (DECISOES.md, D25). As fontes do Minecraft têm direitos autorais e só podem
// entrar em build pessoal, com BEDROCK_UI_EMBED_FONTS=1. A guarda procura em dist/ pelo que está gravado
// dentro de cada fonte, porque o nome do arquivo sozinho não prova nada.
const fs = require('node:fs/promises');
const path = require('node:path');
const { readFontNames } = require('../font-metadata.cjs');

const FONT_FILE = /\.(?:ttf|otf|woff2?)$/i;
const BRAND = /mojang|minecraft/i;
const DATA_FONT = /data:(?:font\/[\w.+-]+|application\/(?:x-)?font[\w.+-]*);base64,([A-Za-z0-9+/=]+)/g;
const NAME_LABELS = { 0: 'copyright', 1: 'família', 4: 'nome', 6: 'nome interno', 7: 'marca', 13: 'licença' };

function proprietaryReason(bytes, file) {
  if (BRAND.test(path.basename(file))) return 'nome do arquivo';
  let names;
  try {
    ({ names } = readFontNames(bytes));
  } catch {
    // Quem não pode ser lido não pode ser liberado.
    return 'fonte ilegível';
  }
  for (const [id, label] of Object.entries(NAME_LABELS))
    if (BRAND.test(names[id] || '')) return label + ': ' + names[id];
  return null;
}

async function walk(folder) {
  const entries = await fs.readdir(folder, { recursive: true, withFileTypes: true }).catch(error => {
    throw error.code === 'ENOENT' ? Error('Falta a pasta dist. Rode pnpm build antes de empacotar.') : error;
  });
  return entries.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));
}

async function findProprietaryFonts(dist) {
  const offenders = [];
  for (const file of await walk(dist)) {
    const relative = path.relative(dist, file).replaceAll('\\', '/');
    if (FONT_FILE.test(file)) {
      const reason = proprietaryReason(await fs.readFile(file), file);
      if (reason) offenders.push({ file: relative, reason });
    } else if (/\.(?:css|js|html)$/i.test(file)) {
      // Fonte pequena vira data: dentro do CSS e não aparece como arquivo.
      const text = await fs.readFile(file, 'utf8');
      for (const [, base64] of text.matchAll(DATA_FONT)) {
        const reason = proprietaryReason(Buffer.from(base64, 'base64'), 'embutida');
        if (reason) offenders.push({ file: relative, reason });
      }
    }
  }
  return offenders;
}

async function enforceFontGuard(dist, { env = process.env, log = console.warn } = {}) {
  const offenders = await findProprietaryFonts(dist);
  if (!offenders.length) return { offenders, personal: false };
  const list = offenders.map(row => `  ${row.file} (${row.reason})`).join('\n');
  if (env.BEDROCK_UI_EMBED_FONTS === '1') {
    log(
      `Build pessoal: dist tem fontes do Minecraft, porque BEDROCK_UI_EMBED_FONTS=1. Não distribua este arquivo.\n${list}`,
    );
    return { offenders, personal: true };
  }
  throw Error(
    `dist tem fontes do Minecraft, que não podem entrar na distribuição:\n${list}\nRode pnpm build sem BEDROCK_UI_EMBED_FONTS. Para um build só seu, defina BEDROCK_UI_EMBED_FONTS=1 também neste comando.`,
  );
}

module.exports = { enforceFontGuard, findProprietaryFonts };
