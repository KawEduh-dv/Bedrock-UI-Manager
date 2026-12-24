const { parentPort, workerData: w } = require('node:worker_threads');
const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { unpack, safeName } = require('./archive.cjs');
const { within } = require('./io.cjs');
const { readBrarchiveIndex, readBrarchiveEntry } = require('./brarchive.cjs');
const allowed = /\.(jsonc?|png|jpg|jpeg|tga|lang|ttf|woff2?|ogg|wav|fsb|material|bin)$/i;
const progress = (phase, extra = {}) => parentPort.postMessage({ phase, ...extra });
async function main() {
  let root = w.source,
    sha256,
    archive = false;
  if (w.url) {
    let url = new URL(w.url);
    for (let redirects = 0; ; redirects++) {
      if (url.protocol !== 'https:' || url.username || url.password || redirects > 5)
        throw Error('Use uma URL HTTPS sem credenciais.');
      const response = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': 'Bedrock-UI-Manager' },
      });
      if (response.status >= 300 && response.status < 400) {
        url = new URL(response.headers.get('location'), url);
        continue;
      }
      if (!response.ok) throw Error('Download HTTP ' + response.status);
      const total = Number(response.headers.get('content-length')) || 0;
      if (total > 256 * 1048576) throw Error('ZIP excede 256 MiB.');
      const chunks = [];
      let received = 0;
      for await (const chunk of response.body) {
        received += chunk.length;
        if (received > 256 * 1048576) throw Error('ZIP excede 256 MiB.');
        chunks.push(chunk);
        progress('download', { received, total });
      }
      const bytes = Buffer.concat(chunks);
      sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
      if (w.digest && w.digest !== 'sha256:' + sha256)
        throw Error('Hash do arquivo difere do hash publicado.');
      root = bytes;
      archive = true;
      break;
    }
  } else if (w.kind === 'zip') {
    root = await fs.readFile(w.source);
    sha256 = crypto.createHash('sha256').update(root).digest('hex');
    archive = true;
  }
  let notices = [];
  let entries = [];
  if (archive) {
    progress('verificando');
    const unpacked = unpack(new Uint8Array(root));
    notices = Object.entries(unpacked.entries).filter(
      ([name, data]) => /(^|\/)(license|notice|copyright)([._-][^/]*)?$/i.test(name) && data.length < 1048576,
    );
    const counts = new Map(
      unpacked.roots.map(root => [
        root,
        Object.keys(unpacked.entries).filter(n => n.startsWith(root + 'ui/') && /\.jsonc?$/i.test(n)).length,
      ]),
    );
    const chosen = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (!chosen || chosen[1] === 0) throw Error('Nenhuma biblioteca de JSON UI encontrada.');
    entries = Object.entries(unpacked.entries)
      .filter(([name]) => name.startsWith(chosen[0]) && allowed.test(name))
      .map(([name, bytes]) => [safeName(name.slice(chosen[0].length)), bytes]);
  } else {
    const candidates = [];
    async function locate(dir, depth = 0) {
      if (depth > 4) return;
      const children = await fs.readdir(dir, { withFileTypes: true });
      if (
        children.some(e => e.isDirectory() && e.name === 'ui') ||
        (await fs.stat(path.join(dir, '__brarchive', 'ui.brarchive')).then(
          s => s.isFile(),
          () => false,
        ))
      )
        candidates.push(dir);
      for (const child of children)
        if (
          child.isDirectory() &&
          !['.git', 'node_modules', 'ui', 'textures', 'sounds'].includes(child.name) &&
          !child.isSymbolicLink()
        )
          await locate(path.join(dir, child.name), depth + 1);
    }
    await locate(root);
    if (!candidates.length) throw Error('Pasta sem recursos ui/.');
    root = candidates.find(p => path.basename(p) === 'resource_pack') || candidates[0];
    async function collect(dir) {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() && !['.git', 'node_modules'].includes(entry.name)) await collect(full);
        else if (entry.isFile()) {
          const relative = path.relative(root, full).replaceAll('\\', '/');
          if (relative.startsWith('__brarchive/') && /\.brarchive$/i.test(relative)) {
            const prefix = relative.slice('__brarchive/'.length).replace(/\.brarchive$/i, '/');
            for (const member of await readBrarchiveIndex(full)) {
              if (member.stub || !allowed.test(member.name)) continue;
              entries.push([safeName(prefix + member.name), { archivePath: full, ...member }]);
            }
          } else if (allowed.test(entry.name)) entries.push([safeName(relative), full]);
          if (entries.length > 40000) throw Error('Biblioteca excede 40.000 arquivos.');
        }
      }
    }
    await collect(root);
  }
  progress('extraindo', { total: entries.length });
  let bytes = 0,
    count = 0,
    duplicates = 0;
  const files = [],
    seen = new Map();
  for (const [relative, content] of entries) {
    const target = path.resolve(w.destination, relative);
    if (!within(w.destination, target)) throw Error('Caminho fora da biblioteca.');
    const size =
      typeof content === 'string'
        ? (await fs.stat(content)).size
        : content.archivePath
          ? content.size
          : content.length;
    if (size > 64 * 1048576 || bytes + size > 768 * 1048576)
      throw Error('Biblioteca excede limite de tamanho.');
    const data =
      typeof content === 'string'
        ? await fs.readFile(content)
        : content.archivePath
          ? await readBrarchiveEntry(content.archivePath, content)
          : content;
    bytes += data.length;
    if (bytes > 768 * 1048576 || data.length > 64 * 1048576)
      throw Error('Biblioteca excede limite de tamanho.');
    const digest = crypto.createHash('sha256').update(data).digest('hex'),
      key = relative.toLowerCase(),
      prior = seen.get(key);
    if (prior) {
      if (prior !== digest)
        throw Error(
          'Recursos diferentes usam o mesmo caminho: ' +
            relative +
            '. Revise a pasta e o brarchive; nenhum arquivo foi sobrescrito.',
        );
      duplicates++;
      continue;
    }
    seen.set(key, digest);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data, { flag: 'wx' });
    files.push({
      relative,
      size: data.length,
      sha256: digest,
      image: /\.(png|jpg|jpeg|tga)$/i.test(relative),
    });
    if (++count % 200 === 0) progress('indexando', { received: count, total: entries.length });
  }
  if (notices.length) {
    const dest = path.join(w.destination, 'SOURCE_NOTICES');
    await fs.mkdir(dest, { recursive: true });
    for (const [i, [name, data]] of notices.entries())
      await fs.writeFile(path.join(dest, i + '-' + path.basename(name)), data);
  }
  progress('indexando', { received: count, total: entries.length });
  const metadata = {
    official: w.official,
    id: w.id,
    label: w.label,
    origin: w.url || w.source,
    created: new Date().toISOString(),
    sha256,
    bytes,
    duplicates,
    files,
    ui: files.filter(f => f.relative.startsWith('ui/') && /\.jsonc?$/i.test(f.relative)).length,
    textures: files.filter(f => f.image).length,
  };
  await fs.writeFile(path.join(w.destination, 'library-index.json'), JSON.stringify(metadata));
  parentPort.postMessage({ phase: 'completed', metadata });
}
main().catch(e => parentPort.postMessage({ phase: 'failed', error: e.message }));
