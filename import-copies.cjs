const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { atomicWrite, within } = require('./io.cjs');

// Cada ZIP, MCPACK ou MCADDON importado vira uma cópia de trabalho na pasta de importações: a pasta
// pack-<hash> e, ao lado dela, o registro pack-<hash>.json com o tamanho e a data de cada arquivo
// extraído. Comparar com o registro diz se a pessoa mudou algo. O registro é gravado por último, então
// pasta sem registro é extração interrompida. Pasta com outro nome veio de versão anterior do aplicativo:
// não há como saber se tem trabalho nela, e por isso nada aqui a apaga.
const MANAGED = /^pack-[0-9a-f]{16}(?:-\d+)?$/,
  KEEP_UNUSED = 7 * 24 * 60 * 60 * 1000;

const recordFile = dest => dest + '.json';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function hashFile(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file)
      .on('data', chunk => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')));
  });
}
async function tree(dir, base = dir, rows = Object.create(null)) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await tree(full, base, rows);
    else {
      const stat = await fs.lstat(full);
      rows[path.relative(base, full).replaceAll('\\', '/')] = [stat.size, stat.mtimeMs];
    }
  }
  return rows;
}
function changedFrom(record, files) {
  const names = Object.keys(files);
  return (
    names.length !== Object.keys(record.files).length ||
    names.some(name => {
      const old = record.files[name];
      return !old || old[0] !== files[name][0] || old[1] !== files[name][1];
    })
  );
}
// Nome livre para a cópia. mkdir sem recursive falha se a pasta existe, e isso reserva o nome.
async function claimCopy(parent, hash) {
  const name = 'pack-' + hash.slice(0, 16);
  for (let index = 1; ; index++) {
    const dest = path.join(parent, name + (index > 1 ? '-' + index : ''));
    try {
      await fs.mkdir(dest);
      return dest;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}
async function recordCopy(dest, { hash, source, roots, behaviorRoots, warnings = [] }) {
  await atomicWrite(
    recordFile(dest),
    JSON.stringify({
      hash,
      source,
      opened: new Date().toISOString(),
      roots,
      behaviorRoots,
      warnings,
      files: await tree(dest),
    }),
  );
}
// undefined: não há registro. null: há, mas não dá para confiar nele, e a pasta fica como desconhecida.
async function readRecord(dest) {
  try {
    const record = JSON.parse(await fs.readFile(recordFile(dest), 'utf8'));
    return typeof record?.hash === 'string' &&
      record.files &&
      typeof record.files === 'object' &&
      Array.isArray(record.roots) &&
      Array.isArray(record.behaviorRoots) &&
      Number.isFinite(Date.parse(record.opened))
      ? record
      : null;
  } catch (error) {
    return error.code === 'ENOENT' ? undefined : null;
  }
}
// Cópias de um arquivo importado, da usada por último para a mais antiga.
async function copiesOf(parent, hash) {
  const prefix = 'pack-' + hash.slice(0, 16),
    rows = [];
  for (const entry of await fs.readdir(parent, { withFileTypes: true }).catch(() => [])) {
    if (!entry.isDirectory() || !MANAGED.test(entry.name) || !entry.name.startsWith(prefix)) continue;
    const dest = path.join(parent, entry.name),
      record = await readRecord(dest);
    if (record?.hash === hash) rows.push({ dest, record, changed: changedFrom(record, await tree(dest)) });
  }
  return rows.sort((a, b) => Date.parse(b.record.opened) - Date.parse(a.record.opened));
}
async function openCopy({ dest, record }) {
  await atomicWrite(recordFile(dest), JSON.stringify({ ...record, opened: new Date().toISOString() }));
  return {
    dest,
    roots: record.roots.map(root => path.join(dest, root)),
    behaviorRoots: record.behaviorRoots.map(root => path.join(dest, root)),
    warnings: record.warnings || [],
  };
}
// Pack da cópia que guarda este arquivo, para quem a reabre em outra sessão pelos recentes. O registro diz
// o nome do arquivo de origem e acha o pack mesmo sem manifest.
async function copyPackOf(parent, file) {
  const name = path.relative(parent, file).split(path.sep)[0];
  if (!within(parent, file) || !MANAGED.test(name)) return null;
  const dest = path.join(parent, name),
    record = await readRecord(dest),
    root = record?.roots
      .map(row => path.resolve(dest, row))
      .sort((a, b) => b.length - a.length)
      .find(row => within(row, file));
  return root ? { root, label: record.source, warnings: record.warnings || [] } : null;
}
// Estado de cada pasta. Só `clean` e `interrupted` dá para refazer importando o arquivo de novo.
async function inspectCopies(parent, inUse) {
  const rows = [];
  for (const entry of await fs.readdir(parent, { withFileTypes: true }).catch(() => [])) {
    if (!entry.isDirectory()) continue;
    const dest = path.join(parent, entry.name),
      record = MANAGED.test(entry.name) ? await readRecord(dest) : null,
      files = await tree(dest),
      state =
        record === null
          ? 'unknown'
          : !record
            ? 'interrupted'
            : changedFrom(record, files)
              ? 'changed'
              : 'clean';
    rows.push({
      dest,
      removable: ['clean', 'interrupted'].includes(state) && !inUse.some(file => within(dest, file)),
      time: record ? Date.parse(record.opened) : (await fs.stat(dest)).mtimeMs,
      bytes: Object.values(files).reduce((sum, row) => sum + row[0], 0),
    });
  }
  return rows;
}
// Apaga só o que dá para refazer. Cópia com alteração, de versão anterior ou em uso nunca sai daqui.
// `inUse` são arquivos e pastas abertos ou nos recentes. `maxAge` poupa o que foi usado há pouco,
// inclusive por outra janela aberta, porque esta não sabe das abas dela.
async function cleanCopies(parent, { inUse = [], maxAge = KEEP_UNUSED, now = Date.now() } = {}) {
  let removed = 0,
    bytes = 0;
  for (const row of await inspectCopies(parent, inUse)) {
    if (!row.removable || now - row.time < maxAge) continue;
    try {
      await fs.rm(row.dest, { recursive: true, force: true, maxRetries: 3 });
      await fs.rm(recordFile(row.dest), { force: true });
      removed++;
      bytes += row.bytes;
    } catch (error) {
      // Arquivo preso por outro programa: fica para a próxima vez.
      if (!['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY'].includes(error.code)) throw error;
    }
  }
  // Registro sem pasta: a pessoa apagou a cópia à mão.
  for (const name of await fs.readdir(parent).catch(() => []))
    if (name.endsWith('.json') && MANAGED.test(name.slice(0, -5))) {
      const folder = await fs.stat(path.join(parent, name.slice(0, -5))).catch(() => null);
      if (!folder) await fs.rm(path.join(parent, name), { force: true });
    }
  return { removed, bytes };
}
// O que a limpeza manual faria agora, para a pessoa decidir antes.
async function summarizeCopies(parent, { inUse = [] } = {}) {
  const rows = await inspectCopies(parent, inUse),
    removable = rows.filter(row => row.removable);
  return {
    copies: rows.length,
    removable: removable.length,
    bytes: removable.reduce((sum, row) => sum + row.bytes, 0),
  };
}
module.exports = {
  claimCopy,
  cleanCopies,
  copiesOf,
  copyPackOf,
  hashFile,
  openCopy,
  recordCopy,
  sha256,
  summarizeCopies,
};
