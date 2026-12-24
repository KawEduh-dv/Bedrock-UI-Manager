// Confere o resultado de pnpm build: o que precisa estar no dist está, e o que não pode estar não está.
//
//   node scripts/verify-dist.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { importedPackages } from './check-code.mjs';

const require = createRequire(import.meta.url);
const { findProprietaryFonts } = require('./font-guard.cjs');

// O que precisa ter aviso: os pacotes do processo principal, tudo que src importa e as fontes que vão junto.
export async function requiredNotices(root) {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  return [
    ...new Set([...Object.keys(manifest.dependencies), ...(await importedPackages(root)), 'Noto Sans', 'Pixelify Sans', 'Jersey 10']),
  ];
}

export async function distProblems(dist, { root, env = process.env } = {}) {
  if (!(await fs.stat(dist).catch(() => null))) return ['Falta a pasta dist. Rode pnpm build.'];
  const problems = [];
  if (env.BEDROCK_UI_EMBED_FONTS !== '1')
    for (const row of await findProprietaryFonts(dist))
      problems.push(`${row.file}: fonte que não pode ser distribuída (${row.reason})`);
  const text = await fs
    .readFile(path.join(dist, 'licenses', 'THIRD_PARTY_NOTICES.txt'), 'utf8')
    .catch(() => null);
  if (text === null) problems.push('Falta licenses/THIRD_PARTY_NOTICES.txt no dist.');
  else
    for (const name of await requiredNotices(root))
      if (!text.includes(`\n- ${name} `)) problems.push(`Falta o aviso de licença de ${name}.`);
  if (text && !/SIL OPEN FONT LICENSE/.test(text)) problems.push('Falta o texto da OFL da Noto Sans.');
  const assets = await fs.readdir(path.join(dist, 'assets')).catch(() => []);
  if (!assets.some(file => /^NotoSans-Regular-.*\.woff2$/.test(file)))
    problems.push('Falta a Noto Sans em assets: sem ela, a prévia cai na fonte do sistema.');
  return problems;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
    problems = await distProblems(path.join(root, 'dist'), { root });
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else console.log('dist conferido.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
