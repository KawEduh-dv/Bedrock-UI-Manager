const fs = require('node:fs/promises');
const path = require('node:path');
const { unzipSync, zipSync } = require('fflate');
const { within } = require('./io.cjs');
const { exportEntries } = require('./folder-export.cjs');
const { parsePackJson } = require('./pack-json.cjs');
const { claimCopy, copiesOf, openCopy, recordCopy, sha256 } = require('./import-copies.cjs');
const { Worker, isMainThread } = require('node:worker_threads');
const LIMIT = 768 * 1024 * 1024;
function safeName(name) {
  // Compactadores gravam ./ no início quando a pasta é zipada por dentro.
  const normalized = name.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '');
  if (
    !normalized ||
    normalized.includes('\0') ||
    normalized.startsWith('/') ||
    /[:]/.test(normalized) ||
    normalized.split('/').some(p => p === '..' || /[. ]$/.test(p))
  )
    throw Error('Caminho inválido dentro do ZIP: ' + name);
  return normalized;
}
function unpack(bytes) {
  if (bytes.length > 256 * 1024 * 1024) throw Error('ZIP maior que 256 MB. Extraia e abra a pasta.');
  let total = 0,
    count = 0;
  const names = new Set(),
    entries = Object.create(null),
    warnings = [];
  function decode(input, prefix = '', depth = 0) {
    if (depth > 4) throw Error('Arquivo contém mais de quatro níveis de ZIP/MCPACK/MCADDON.');
    let decoded;
    try {
      decoded = unzipSync(input, {
        filter: file => {
          if (/^(?:\.\/)+$/.test(file.name.replaceAll('\\', '/'))) return false;
          const name = prefix + safeName(file.name);
          const key = name.toLowerCase();
          if (names.has(key)) throw Error('Caminho repetido no ZIP: ' + name);
          names.add(key);
          total += file.originalSize;
          count++;
          if (count > 40000 || total > LIMIT || file.originalSize > 64 * 1024 * 1024)
            throw Error(
              'ZIP excede os limites de importação (768 MB / 40.000 arquivos / 64 MB por arquivo).',
            );
          return !name.endsWith('/');
        },
      });
    } catch (error) {
      // Só falha de leitura de arquivo interno passa: ele fica no pack como arquivo comum, sem conteúdo
      // extraído. Caminho inválido e limite excedido, os erros sem código numérico, recusam o pack inteiro.
      if (!depth || typeof error.code !== 'number') throw error;
      warnings.push(prefix.slice(0, -'.contents/'.length));
      return;
    }
    for (const [relative, data] of Object.entries(decoded)) {
      const name = prefix + safeName(relative);
      entries[name] = data;
      if (/\.(?:mcpack|mcaddon|zip)$/i.test(relative)) decode(data, name + '.contents/', depth + 1);
    }
  }
  decode(bytes);
  const roots = new Map();
  const manifests = [],
    behaviorRoots = [];
  for (const [name, data] of Object.entries(entries))
    if (/(?:^|\/)manifest\.json$/i.test(name)) {
      try {
        const manifest = parsePackJson(data),
          root = name.slice(0, -'manifest.json'.length);
        manifests.push({ root, manifest });
        if (manifest.modules?.some(module => module.type === 'resources')) roots.set(root, 1);
        if (manifest.modules?.some(module => ['data', 'script'].includes(module.type)))
          behaviorRoots.push(root);
      } catch {}
    }
  for (const name of Object.keys(entries)) {
    const normalized = safeName(name),
      match = normalized.match(/^(.*?)(?:^|\/)(ui|textures)\//i);
    if (match) {
      const inferred = match[1] ? (match[1].endsWith('/') ? match[1] : match[1] + '/') : '',
        owner = manifests
          .filter(m => name.startsWith(m.root))
          .sort((a, b) => b.root.length - a.root.length)[0],
        root = owner?.root ?? inferred;
      if (
        owner &&
        !owner.manifest.modules?.some(module => module.type === 'resources') &&
        match[2].toLowerCase() !== 'ui'
      )
        continue;
      roots.set(root, (roots.get(root) || 0) + 1);
    }
  }
  if (!roots.size && !behaviorRoots.length)
    throw Error('Não foi encontrado um pack com manifest, ui/ ou textures/ no ZIP/MCPACK/MCADDON.');
  return { entries, roots: [...roots.keys()], behaviorRoots, warnings };
}
async function extractArchive(file, parent) {
  if (isMainThread)
    return new Promise((resolve, reject) => {
      const worker = new Worker(path.join(__dirname, 'archive-worker.cjs'), { workerData: { file, parent } });
      // The ZIP library reports with numbers. Past this point the file is simply not a valid one.
      const failed = ({ message, code, syscall }) =>
        reject(
          Object.assign(Error(message), {
            code: typeof code === 'number' ? 'EBADZIP' : code,
            syscall,
            path: file,
          }),
        );
      worker.once('message', message =>
        message.error ? failed({ ...message, message: message.error }) : resolve(message.result),
      );
      worker.once('error', failed);
      worker.once('exit', code => {
        if (code) reject(Error('Importação interrompida (worker ' + code + ').'));
      });
    });
  // Importar de novo o mesmo arquivo reaproveita a cópia que ninguém alterou.
  const archive = await fs.readFile(file),
    hash = sha256(archive),
    clean = (await copiesOf(parent, hash)).find(copy => !copy.changed);
  if (clean) return openCopy(clean);
  const { entries, roots, behaviorRoots, warnings } = unpack(new Uint8Array(archive));
  await fs.mkdir(parent, { recursive: true });
  const dest = await claimCopy(parent, hash);
  try {
    for (const [name, bytes] of Object.entries(entries)) {
      const target = path.resolve(dest, safeName(name));
      if (!within(dest, target)) throw Error('Caminho fora do pack.');
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, bytes, { flag: 'wx' });
    }
    await recordCopy(dest, { hash, source: path.basename(file), roots, behaviorRoots, warnings });
  } catch (error) {
    await fs.rm(dest, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    throw error;
  }
  return {
    dest,
    roots: roots.map(root => path.join(dest, root)),
    behaviorRoots: behaviorRoots.map(root => path.join(dest, root)),
    warnings,
  };
}
// O conteúdo vem do mesmo plano da exportação para pasta; aqui só muda a escrita.
async function exportZip(root, changes = [], plan = {}) {
  const { entries } = await exportEntries({ ...plan, sourceRoot: root, changes }),
    files = Object.create(null);
  for (const entry of entries.values()) files[entry.relative] = new Uint8Array(entry.data);
  return zipSync(files, { level: 1 });
}
module.exports = { unpack, safeName, extractArchive, exportZip };
