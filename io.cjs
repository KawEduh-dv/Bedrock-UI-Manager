const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { decodeText, encodeText, sameText } = require('./text-encoding.cjs');
function within(root, file) {
  const rel = path.relative(path.resolve(root), path.resolve(file));
  return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
}
// One line per file: what reads a file and then changes it, or changes what is known
// about it, waits for the step ahead. On Windows another case still names the same file.
const fileLines = new Map();
const fileKey = file => {
  const resolved = path.resolve(file);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
};
const sameFile = (a, b) => fileKey(a) === fileKey(b);
async function inFileLine(file, work) {
  const key = fileKey(file),
    previous = fileLines.get(key) || Promise.resolve(),
    task = previous.catch(() => {}).then(work);
  fileLines.set(key, task);
  try {
    return await task;
  } finally {
    if (fileLines.get(key) === task) fileLines.delete(key);
  }
}
// `expected` is what the document knows about the disk: the text it is based on, or null
// when the file should not exist. Without it the save does not ask.
function atomicSave(file, text, expected, options) {
  return inFileLine(file, () => atomicSaveNow(file, text, expected, options));
}
const heldElsewhere = error => error.code === 'EPERM' || error.code === 'EBUSY';
const busyWaits = [20, 40, 80, 160, 320, 640, 1280];
// Windows refuses for a moment while something else still has the file open, such as an
// antivirus, the indexer or a program reading it. That passes, so it is worth waiting.
async function whileBusy(work) {
  for (const wait of busyWaits)
    try {
      return await work();
    } catch (error) {
      if (!heldElsewhere(error)) throw error;
      await new Promise(resolve => setTimeout(resolve, wait));
    }
  return work();
}
// The temporary file is an implementation detail: the failure is about this file.
function plainRefusal(file, error) {
  if (!heldElsewhere(error) && error.code !== 'EACCES') return Object.assign(error, { path: file });
  return Object.assign(
    Error(
      'Não salvo: outro programa está usando o arquivo, ou falta permissão para gravar nele. Feche o outro programa e salve de novo, ou use Exportar cópia. · ' +
        path.basename(file),
    ),
    { code: error.code },
  );
}
function externalChange(current) {
  return Object.assign(
    Error(
      current
        ? 'O arquivo foi alterado fora do editor. Exporte uma cópia para preservar as duas versões.'
        : 'O arquivo foi apagado ou movido fora do editor. Nada foi gravado. Abra o pack de novo e repita a ação.',
    ),
    {
      code: 'EXTERNAL_CHANGE',
      disk: { text: current?.text ?? null, lossless: current?.lossless ?? true, missing: !current },
    },
  );
}
// What the file holds right now. Reading changes nothing a document knows about it.
function diskState(file) {
  return inFileLine(file, async () => {
    try {
      const { text, lossless } = decodeText(await whileBusy(() => fs.readFile(file)));
      return { text, lossless, missing: false };
    } catch (error) {
      if (error.code === 'ENOENT') return { text: null, lossless: true, missing: true };
      throw plainRefusal(file, error);
    }
  });
}
async function assertWritable(file) {
  try {
    await fs.access(file, constants.W_OK);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw Object.assign(
      Error(
        'Não salvo: o arquivo está marcado como somente leitura. Tire essa marca nas propriedades do arquivo e salve de novo, ou use Exportar cópia. · ' +
          path.basename(file),
      ),
      { code: error.code },
    );
  }
}
// A .bak left read-only by an older version would refuse every rename over it.
async function clearReadOnly(file) {
  try {
    await fs.access(file, constants.W_OK);
  } catch (error) {
    if (error.code !== 'ENOENT') await fs.chmod(file, (await fs.stat(file)).mode | 0o200);
  }
}
// Written from the bytes just read: copyFile would carry the read-only attribute
// over. Returns the failure instead of throwing, because a backup that could not
// be refreshed must not cost the person the save they asked for.
async function writeBackup(file, bytes) {
  const backup = file + '.bak',
    tmp = backup + '.' + crypto.randomUUID() + '.tmp';
  try {
    await fs.writeFile(tmp, bytes, { flag: 'wx' });
    await clearReadOnly(backup);
    await whileBusy(() => fs.rename(tmp, backup));
    return null;
  } catch (error) {
    return error;
  } finally {
    await fs.rm(tmp, { force: true, maxRetries: 3 }).catch(() => {});
  }
}
// Without `encoding` the file keeps the one it already has. A file that could not
// be written back byte for byte stays untouched unless the caller owns its content.
async function atomicSaveNow(file, text, expected, { encoding, replaceUnreadable = false } = {}) {
  let bytes;
  try {
    bytes = await whileBusy(() => fs.readFile(file));
  } catch (e) {
    if (e.code !== 'ENOENT') throw plainRefusal(file, e);
  }
  const current = bytes && decodeText(bytes);
  if (current && !current.lossless && !replaceUnreadable)
    throw Error(
      'Não salvo: o arquivo não está em UTF-8 nem em UTF-16 e gravar por cima estragaria o conteúdo. Use Exportar cópia para gravar uma versão em UTF-8 com outro nome. · ' +
        path.basename(file),
    );
  const holds = value => (value === null ? !current : !!current && sameText(current.text, value));
  // A disk that already has this text agrees with the save, however it got there.
  if (expected !== undefined && !holds(expected) && !holds(text)) throw externalChange(current);
  const output = encodeText(text, encoding ?? current?.encoding ?? 'utf-8');
  if (bytes?.equals(output)) return { written: false };
  if (bytes) await assertWritable(file);
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    await fs.writeFile(tmp, output, { flag: 'wx' });
    const backupFailure = bytes && (await writeBackup(file, bytes));
    await whileBusy(() => fs.rename(tmp, file));
    return { written: true, ...(backupFailure ? { backupError: backupFailure.message } : {}) };
  } catch (error) {
    throw plainRefusal(file, error);
  } finally {
    await fs.rm(tmp, { force: true, maxRetries: 3 }).catch(() => {});
  }
}
// Troca o arquivo de uma vez: se a escrita falhar no meio, o conteúdo anterior continua inteiro.
async function atomicWrite(file, data) {
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    await fs.writeFile(tmp, data, { flag: 'wx' });
    await whileBusy(() => fs.rename(tmp, file));
  } finally {
    await fs.rm(tmp, { force: true, maxRetries: 3 }).catch(() => {});
  }
}
const resourceFile = /\.(jsonc?|png|jpg|jpeg|tga|lang)$/i;
const ignoredFolders = new Set(['node_modules', '.git']);
/**
 * Lists the resource files under a folder. A symbolic link or junction is never followed: the ZIP
 * export does not follow them either, and that keeps a pack from reaching files outside it, or
 * going around in a cycle. Pass `links` to hear about each one it skipped.
 *
 * Example: the files of a pack.
 *   const files = await scan('C:/pack');
 *
 * Example: and what was left out, to tell the person.
 *   const links = [];
 *   const files = await scan('C:/pack', { links });
 *   const rows = await describeLinks('C:/pack', links);
 *
 * Warning: throws when the folder has more than `maxFiles` files, because that is rarely a pack.
 */
async function scan(root, { extensions = resourceFile, maxFiles = 40000, links } = {}) {
  const files = [];
  async function visit(dir) {
    // A folder can leave between being listed and being read. Only the root has to exist.
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(error => {
      if (dir === root || !['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
      return [];
    });
    for (const entry of entries) {
      if (ignoredFolders.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        links?.push({ path: full, relative: path.relative(root, full).replaceAll('\\', '/') });
        continue;
      }
      if (entry.isDirectory()) await visit(full);
      else if (extensions.test(entry.name))
        files.push({
          path: full,
          relative: path.relative(root, full).replaceAll('\\', '/'),
          image: /\.(png|jpg|jpeg|tga)$/i.test(entry.name),
        });
      if (files.length > maxFiles) throw Error('Pasta muito grande. Selecione apenas o pack correspondente.');
    }
  }
  await visit(root);
  return files;
}
// Where a save may go, decided before anything touches the disk. A protected reference is
// never written over: saving one asks for a new file, and Save original refuses.
function saveRoute({ file, copy, saveAs, original, automatic, expected }, isProtected) {
  const guarded = !!file && isProtected(file);
  if (automatic && (!file || copy || saveAs || original || guarded))
    throw Error('Autosave exige arquivo editável já salvo.');
  if (original && guarded)
    throw Error(
      'Não salvo: este arquivo é uma referência protegida e não pode ser alterado. Use Salvar para criar uma cópia editável.',
    );
  if (copy || saveAs || !file || guarded) return 'choose';
  // Only the document knows what the disk should hold: another tab or a new read of the
  // same file must not answer for it.
  if (expected === undefined)
    throw Error('Não salvo: falta a versão de referência deste documento. Abra o arquivo de novo.');
  return 'in place';
}

/**
 * Says what each link left out by `scan` points to: `folder` outside the pack, `inside` the pack,
 * `loop` for a folder that contains the pack, `file`, or `broken` when the target is gone.
 *
 * Example: tell a junction apart from a cycle.
 *   await describeLinks('C:/pack', [{ path: 'C:/pack/textures/volta', relative: 'textures/volta' }]);
 *   // [{ relative: 'textures/volta', kind: 'loop', target: 'C:/' }]
 *
 * Example: `target` is the real path, so it is the same however the link was written.
 *   const [{ target }] = await describeLinks(root, links);
 *
 * Warning: a link to a file that is not a resource is dropped, because nothing was lost with it.
 */
async function describeLinks(root, links) {
  const physical = await fs.realpath(root),
    rows = [];
  for (const { path: file, relative } of links) {
    let target, stat;
    try {
      target = await fs.realpath(file);
      stat = await fs.stat(target);
    } catch {
      rows.push({ relative, kind: 'broken', target: await fs.readlink(file).catch(() => '') });
      continue;
    }
    if (stat.isDirectory())
      rows.push({
        relative,
        target,
        kind: within(target, physical) ? 'loop' : within(physical, target) ? 'inside' : 'folder',
      });
    else if (resourceFile.test(relative)) rows.push({ relative, kind: 'file', target });
  }
  return rows;
}
module.exports = {
  within,
  atomicSave,
  atomicWrite,
  diskState,
  inFileLine,
  sameFile,
  saveRoute,
  scan,
  describeLinks,
  resourceFile,
  ignoredFolders,
};
