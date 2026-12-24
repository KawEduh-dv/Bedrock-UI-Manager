const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { within } = require('./io.cjs');
const MAX_BYTES = 768 * 1024 * 1024,
  MAX_FILES = 40000;
function relativePath(input) {
  if (typeof input !== 'string' || !input || input.includes('\0'))
    throw Error('Caminho de exportação inválido.');
  const value = input.replaceAll('\\', '/');
  if (
    value.startsWith('/') ||
    value.includes(':') ||
    value
      .split('/')
      .some(
        p =>
          !p ||
          p === '.' ||
          p === '..' ||
          /[. ]$/.test(p) ||
          /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p),
      )
  )
    throw Error('Caminho de exportação inválido: ' + input);
  return value;
}
// Monta o conteúdo da exportação. Pasta e ZIP/MCPACK partem daqui e só diferem na escrita.
async function exportEntries({
  sourceRoot,
  mount = '',
  files = [],
  changes = [],
  uiFiles = [],
  vanillaFiles = [],
  title = 'Bedrock UI export',
  includeOutside = false,
  preview = false,
}) {
  const { finishExportEntries, isPackFile } = await import('./export-entries.mjs');
  const entries = new Map(),
    outside = [],
    overrides = new Map(),
    prefix = mount ? relativePath(mount) + '/' : '';
  let bytes = 0;
  // A aba pode apontar para um arquivo apagado do disco: o texto dela ainda é o que vale exportar.
  for (const change of changes)
    overrides.set(
      await fs.realpath(change.path).catch(error => {
        if (error.code === 'ENOENT') return path.resolve(change.path);
        throw error;
      }),
      change.text,
    );
  const add = async (relative, data, origin) => {
    relative = relativePath(relative);
    data = Buffer.from(data);
    const key = relative.toLowerCase(),
      old = entries.get(key);
    if (old) {
      if (!preview && !old.data.equals(data))
        throw Error('Recursos diferentes usam o mesmo caminho: ' + relative);
      return;
    }
    bytes += data.length;
    if (entries.size >= MAX_FILES || bytes > MAX_BYTES)
      throw Error('Exportação excede 40.000 arquivos / 768 MiB.');
    entries.set(key, { relative, data, origin });
  };
  const applied = new Set();
  const readSource = async (relative, file, root) => {
    const physical = await fs.realpath(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw Error(
        'Arquivo não encontrado: ' +
          relative.replaceAll('\\', '/') +
          '. Ele foi apagado ou movido depois de aberto. Confira o arquivo e exporte de novo.',
        { cause: error },
      );
    });
    if (root && !within(root, physical)) throw Error('Recurso aponta para fora da origem: ' + file);
    if (overrides.has(physical)) {
      applied.add(physical);
      return Buffer.from(overrides.get(physical));
    }
    // O resumo só precisa saber o que sai: fora o manifest e as UIs, que são conferidos, nada é lido.
    return preview && !/^(?:ui[\\/].+\.jsonc?|manifest\.json)$/i.test(relative)
      ? Buffer.alloc(0)
      : fs.readFile(physical);
  };
  if (sourceRoot) {
    const physicalRoot = await fs.realpath(sourceRoot);
    const visit = async dir => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        if (entry.isSymbolicLink() || ['.git', 'node_modules'].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        const relative = (prefix + path.relative(physicalRoot, full)).replaceAll('\\', '/');
        if (entry.isDirectory()) await visit(full);
        else if (/\.(bak|tmp)$/i.test(entry.name)) continue;
        else if (!includeOutside && !isPackFile(relative)) outside.push(relative);
        else await add(relative, await readSource(relative, full, physicalRoot), full);
      }
    };
    await visit(physicalRoot);
    for (const [file, text] of overrides)
      if (!applied.has(file)) {
        if (!within(physicalRoot, file)) throw Error('Recurso aponta para fora da origem: ' + file);
        await add(prefix + path.relative(physicalRoot, file), text, file);
      }
  }
  for (const file of files) {
    const data =
      file.text !== undefined
        ? file.text
        : await readSource(file.relative, file.path, file.root && (await fs.realpath(file.root)));
    await add(file.relative, data, file.path || 'documento não salvo');
  }
  const summary = finishExportEntries(entries, {
    uiFiles: [...new Set(uiFiles.map(relativePath))],
    vanillaFiles,
    title,
  });
  if (
    entries.size > MAX_FILES ||
    [...entries.values()].reduce((sum, entry) => sum + entry.data.length, 0) > MAX_BYTES
  )
    throw Error('Exportação excede 40.000 arquivos / 768 MiB.');
  return { entries, outside: outside.sort(), ...summary };
}
// O que a exportação vai levar, sem gravar nada e sem ler imagens e sons.
async function exportPreview(plan) {
  const { exportContents } = await import('./export-entries.mjs'),
    { entries, ...summary } = await exportEntries({ ...plan, preview: true });
  return exportContents(
    [...entries.values()].map(entry => entry.relative),
    summary,
  );
}
// Every export owns a new child directory. Originals and existing destination
// packs are never overwritten, even if the copy fails halfway through.
async function exportFolder({ parent, name = 'ui_export', ...plan }) {
  const physicalParent = await fs.realpath(parent);
  if (plan.sourceRoot && within(await fs.realpath(plan.sourceRoot), physicalParent))
    throw Error('Escolha um destino fora do pack de origem.');
  const { entries, ...summary } = await exportEntries(plan);
  const safeName =
    String(name)
      .replace(/[^\p{L}\p{N}_ -]/gu, '_')
      .trim()
      .slice(0, 70) || 'ui_export';
  const destination = await fs.mkdtemp(path.join(physicalParent, safeName + '-'));
  if (!within(physicalParent, destination) || path.dirname(destination) !== physicalParent)
    throw Error('Destino inválido.');
  try {
    for (const entry of entries.values()) {
      const file = path.resolve(destination, entry.relative);
      if (!within(destination, file)) throw Error('Arquivo fora do destino.');
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, entry.data, { flag: 'wx' });
    }
    return {
      ...summary,
      path: destination,
      files: entries.size,
      bytes: [...entries.values()].reduce((n, e) => n + e.data.length, 0),
      entries: [...entries.values()].map(e => ({
        relative: e.relative,
        bytes: e.data.length,
        sha256: createHash('sha256').update(e.data).digest('hex'),
      })),
    };
  } catch (error) {
    if (within(physicalParent, destination) && path.dirname(destination) === physicalParent)
      await fs.rm(destination, { recursive: true, force: true });
    throw error;
  }
}
module.exports = { exportEntries, exportFolder, exportPreview, relativePath };
