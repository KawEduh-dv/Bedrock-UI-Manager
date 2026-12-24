// Gera dist/licenses/THIRD_PARTY_NOTICES.txt a partir do que o Rollup realmente colocou no bundle, mais
// os pacotes que o processo principal carrega. Pacote sem texto de licença reprova o build: aviso
// adicionado à mão, um por um, foi o que deixou a lista incompleta (BLD-13).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const licenseFile = /^(?:licen[cs]e|copying|notice|thirdpartynotices)(?:[-_.].*)?$/i;

// Componentes que não vêm do npm. O texto fica em public/licenses.
const additional = [
  {
    name: 'Noto Sans',
    version: '2.000',
    license: 'OFL-1.1',
    repository: 'https://github.com/notofonts/latin-greek-cyrillic',
    files: ['NotoSans-OFL-1.1.txt'],
  },
  {
    name: 'ColorBrewer',
    license: 'Apache-2.0',
    repository: 'https://colorbrewer2.org',
    files: ['ColorBrewer-NOTICE.txt', 'ColorBrewer-Apache-2.0.txt'],
  },
  {
    name: 'Pixelify Sans',
    license: 'OFL-1.1',
    repository: 'https://github.com/eifetx/Pixelify-Sans',
    files: ['PixelifySans-OFL.txt'],
  },
  {
    name: 'Jersey 10',
    license: 'OFL-1.1',
    repository: 'https://github.com/scfried/soft-type-jersey',
    files: ['Jersey10-OFL.txt'],
  },
];

export function packageFolder(id) {
  const file = id.replace(/^\0/, '').split('?')[0].replaceAll('\\', '/'),
    marker = '/node_modules/',
    at = file.lastIndexOf(marker);
  if (at < 0) return null;
  const parts = file.slice(at + marker.length).split('/');
  return file.slice(0, at + marker.length) + parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/');
}

const repositoryOf = manifest =>
  (typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url)
    ?.replace(/^git\+/, '')
    .replace(/\.git$/, '') ||
  manifest.homepage ||
  '';

async function licenseTexts(folder, name, licenses) {
  const entries = await fs.readdir(folder, { withFileTypes: true }),
    files = entries.filter(entry => entry.isFile() && licenseFile.test(entry.name)).map(entry => entry.name),
    texts = [];
  for (const file of files.sort()) texts.push(await fs.readFile(path.join(folder, file), 'utf8'));
  if (texts.length) return texts;
  // Alguns pacotes publicam sem o arquivo de licença: o texto fica em public/licenses com o nome dele.
  const local = await fs.readdir(licenses).catch(() => []),
    prefix = name.replace(/^@/, '').replaceAll('/', '-') + '-';
  for (const file of local.filter(row => row.startsWith(prefix)))
    texts.push(await fs.readFile(path.join(licenses, file), 'utf8'));
  return texts;
}

export async function describePackage(folder, { licenses = path.join(root, 'public', 'licenses') } = {}) {
  const manifest = JSON.parse(await fs.readFile(path.join(folder, 'package.json'), 'utf8')),
    texts = await licenseTexts(folder, manifest.name, licenses);
  if (!texts.length)
    throw Error(
      `${manifest.name} entrou no pacote sem texto de licença. Coloque o texto em public/licenses/${manifest.name.replace(/^@/, '').replaceAll('/', '-')}-LICENSE.txt.`,
    );
  return {
    name: manifest.name,
    version: manifest.version,
    license: manifest.license || 'veja o texto abaixo',
    repository: repositoryOf(manifest),
    texts,
  };
}

// Pacotes de dependencies e os que eles puxam: é o que o electron-builder copia para o app.asar.
async function runtimeFolders(start = root, seen = new Map()) {
  const manifest = JSON.parse(await fs.readFile(path.join(start, 'package.json'), 'utf8'));
  for (const name of Object.keys(manifest.dependencies || {})) {
    const folder = await fs.realpath(path.join(start, 'node_modules', name));
    if (seen.has(folder)) continue;
    seen.set(folder, name);
    await runtimeFolders(folder, seen);
  }
  return [...seen.keys()];
}

export function renderNotices(packages) {
  const line = character => character.repeat(78),
    sorted = [...packages].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const title = row => [row.name, row.version].filter(Boolean).join(' ');
  return [
    'Bedrock UI Manager: avisos de componentes de terceiros',
    '',
    'Gerado no build a partir do que entrou no pacote. O Electron e o Chromium acompanham o executável',
    'com os próprios arquivos LICENSE.electron.txt e LICENSES.chromium.html.',
    '',
    ...sorted.map(row => `- ${title(row)} (${row.license})`),
    '',
    ...sorted.flatMap(row => [
      line('='),
      title(row),
      'Licença: ' + row.license,
      ...(row.repository ? ['Origem: ' + row.repository] : []),
      line('-'),
      ...row.texts.map(text => text.trimEnd() + '\n'),
    ]),
  ].join('\n');
}

export async function collectNotices(moduleIds, { licenses = path.join(root, 'public', 'licenses') } = {}) {
  const folders = new Set(await runtimeFolders());
  for (const id of moduleIds) {
    const folder = packageFolder(id);
    if (folder) folders.add(path.resolve(folder));
  }
  const packages = new Map();
  for (const folder of folders) {
    const row = await describePackage(folder, { licenses });
    packages.set(row.name + '@' + row.version, row);
  }
  const extras = await Promise.all(
    additional.map(async row => ({
      ...row,
      texts: await Promise.all(row.files.map(file => fs.readFile(path.join(licenses, file), 'utf8'))),
    })),
  );
  return [...packages.values(), ...extras];
}

// Os workers são compilados à parte e só aparecem no build principal como arquivos prontos. Por isso o
// coletor roda nos dois: primeiro nos workers, depois no bundle principal, que grava o resultado.
export function thirdPartyNotices() {
  const moduleIds = new Set();
  const collect = bundle => {
    for (const chunk of Object.values(bundle))
      if (chunk.type === 'chunk')
        for (const [id, info] of Object.entries(chunk.modules))
          if (info.renderedLength > 0) moduleIds.add(id);
  };
  return {
    worker: {
      name: 'bedrock-third-party-notices-worker',
      generateBundle: (_options, bundle) => collect(bundle),
    },
    main: {
      name: 'bedrock-third-party-notices',
      async generateBundle(_options, bundle) {
        collect(bundle);
        const packages = await collectNotices(moduleIds);
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/THIRD_PARTY_NOTICES.txt',
          source: renderNotices(packages),
        });
      },
    },
  };
}
