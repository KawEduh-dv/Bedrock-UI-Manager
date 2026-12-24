const fs = require('node:fs/promises'),
  path = require('node:path');
const { textureFilePath } = require('./texture-output-path.mjs');
const within = (root, file) => file !== root && file.startsWith(root + path.sep);
async function copyResources(root, rows, { dryRun = false } = {}) {
  const physicalRoot = await fs.realpath(root),
    plan = [],
    conflicts = [];
  let bytes = 0;
  if (!Array.isArray(rows) || rows.length > 2048) throw Error('Lista de recursos inválida.');
  const names = new Set();
  for (const row of rows) {
    const relative = String(row.relative).replaceAll('\\', '/');
    if (names.has(relative.toLowerCase())) continue;
    try {
      textureFilePath(relative);
    } catch {
      throw Error('Caminho de textura inválido: ' + relative);
    }
    names.add(relative.toLowerCase());
    const target = path.resolve(physicalRoot, relative);
    if (!within(physicalRoot, target)) throw Error('Destino fora do pack.');
    // Existing ancestors must resolve inside the authorized pack, even when a
    // child path does not exist yet. This rejects symlink/junction escapes.
    let ancestor = path.dirname(target);
    while (true) {
      try {
        const physical = await fs.realpath(ancestor);
        if (physical !== physicalRoot && !within(physicalRoot, physical))
          throw Error('Destino atravessa uma pasta externa.');
        break;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        ancestor = path.dirname(ancestor);
      }
    }
    const data = await fs.readFile(row.path);
    bytes += data.length;
    if (data.length > 64 * 1048576 || bytes > 256 * 1048576)
      throw Error('Recursos excedem o limite de cópia.');
    try {
      const old = await fs.readFile(target);
      if (!old.equals(data)) conflicts.push(relative);
      else continue;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    plan.push({ relative, target, data });
  }
  if (dryRun || conflicts.length) return { files: plan.map(p => p.relative), bytes, conflicts };
  const created = [];
  try {
    for (const row of plan) {
      await fs.mkdir(path.dirname(row.target), { recursive: true });
      await fs.writeFile(row.target, row.data, { flag: 'wx' });
      created.push(row.target);
    }
  } catch (error) {
    for (const file of created) await fs.unlink(file).catch(() => {});
    throw error;
  }
  return { files: plan.map(p => p.relative), bytes, conflicts: [] };
}
module.exports = { copyResources };
