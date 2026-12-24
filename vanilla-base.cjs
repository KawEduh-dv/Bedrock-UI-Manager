// Encontra a pasta resource_pack dos samples oficiais do Minecraft Bedrock.
// A ordem de busca é a de DECISOES.md (D26): caminho salvo, STUDIO_SAMPLES,
// Documentos do sistema, homedir/Documents e OneDrive. O módulo não depende do
// Electron para que os testes usem exatamente a mesma regra do aplicativo.
const fs = require('node:fs/promises');
const path = require('node:path');

// Formas em que a base aparece depois de baixar ou clonar o repositório. A forma
// vazia cobre a pessoa que escolheu diretamente a pasta resource_pack.
const LAYOUTS = [
  [],
  ['resource_pack'],
  ['bedrock-samples-main', 'resource_pack'],
  ['bedrock-samples-main', 'bedrock-samples-main', 'resource_pack'],
  ['bedrock-samples', 'resource_pack'],
];
// O OneDrive cria a pasta com o nome traduzido no disco, enquanto a pasta local
// do Windows continua Documents e só é exibida traduzida.
const ONEDRIVE_DOCUMENTS = ['Documents', 'Documentos'];

// Todo pack feito no aplicativo tem ui/_ui_defs.json, então esse arquivo sozinho não prova nada: a pasta do
// pack da pessoa viraria referência protegida, sem como desfazer. Estas telas só existem juntas nos
// recursos completos do jogo (conferido nos samples oficiais).
const BASE_FILES = [
  '_ui_defs.json',
  'ui_common.json',
  'hud_screen.json',
  'inventory_screen.json',
  'start_screen.json',
];

async function isResourcePack(folder) {
  const found = await Promise.all(
    BASE_FILES.map(name =>
      fs.stat(path.join(folder, 'ui', name)).then(
        stat => stat.isFile(),
        () => false,
      ),
    ),
  );
  return found.every(Boolean);
}

async function findResourcePack(folder) {
  if (!folder) return null;
  for (const layout of LAYOUTS) {
    const candidate = path.join(folder, ...layout);
    if (await isResourcePack(candidate)) return fs.realpath(candidate);
  }
  return null;
}

function vanillaBaseCandidates({ saved, env = process.env, documents, home } = {}) {
  const drives = [env.OneDrive, env.OneDriveConsumer, env.OneDriveCommercial];
  if (home) drives.push(path.join(home, 'OneDrive'));
  const rows = [
    { origin: 'saved', folder: saved },
    { origin: 'env', folder: env.STUDIO_SAMPLES },
    { origin: 'documents', folder: documents },
    { origin: 'home', folder: home && path.join(home, 'Documents') },
    ...drives
      .filter(Boolean)
      .flatMap(drive =>
        ONEDRIVE_DOCUMENTS.map(name => ({ origin: 'onedrive', folder: path.join(drive, name) })),
      ),
  ];
  const seen = new Set();
  return rows.filter(row => {
    if (!row.folder) return false;
    const key = path.resolve(row.folder).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function resolveVanillaBase(options) {
  const tried = [];
  for (const { origin, folder } of vanillaBaseCandidates(options)) {
    const root = await findResourcePack(folder);
    if (root) return { root, origin, tried };
    tried.push(folder);
  }
  return { root: null, origin: null, tried };
}

module.exports = { findResourcePack, resolveVanillaBase, vanillaBaseCandidates };
