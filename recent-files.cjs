const fs = require('node:fs/promises'),
  path = require('node:path'),
  { parsePackJson } = require('./pack-json.cjs');

async function bounded(file, max) {
  const stat = await fs.stat(file);
  if (!stat.isFile() || stat.size > max) throw Error('Metadado de pack fora do limite.');
  return fs.readFile(file);
}
async function packIdentity(file) {
  let root = path.dirname(file);
  for (let i = 0; i < 8; i++) {
    let manifest;
    try {
      manifest = parsePackJson(await bounded(path.join(root, 'manifest.json'), 262144));
    } catch {}
    if (manifest?.header) {
      const raw = String(manifest.header.name || path.basename(root)).slice(0, 300),
        key = raw.replace(/^%/, '').replace(/%$/, ''),
        names = {};
      let locales = ['pt_BR', 'en_US'];
      try {
        const list = parsePackJson(await bounded(path.join(root, 'texts/languages.json'), 16384));
        if (Array.isArray(list))
          locales = [
            ...new Set([
              ...locales,
              ...list.filter(l => typeof l === 'string' && /^[a-z]{2}_[A-Z]{2}$/.test(l)),
            ]),
          ].slice(0, 32);
      } catch {}
      for (const locale of locales)
        try {
          const text = (await bounded(path.join(root, 'texts', locale + '.lang'), 1048576)).toString('utf8');
          for (const line of text.split(/\r?\n/)) {
            const at = line.indexOf('=');
            if (at > 0 && line.slice(0, at).trim() === key) {
              names[locale] = line
                .slice(at + 1)
                .split('##')[0]
                .trim()
                .slice(0, 300);
              break;
            }
          }
        } catch {}
      let icon;
      try {
        const png = await bounded(path.join(root, 'pack_icon.png'), 131072);
        if (
          png.length >= 24 &&
          png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
          png.readUInt32BE(16) <= 1024 &&
          png.readUInt32BE(20) <= 1024
        )
          icon = 'data:image/png;base64,' + png.toString('base64');
      } catch {}
      return { name: raw, names, ...(icon ? { icon } : {}), root };
    }
    const parent = path.dirname(root);
    if (parent === root) break;
    root = parent;
  }
  return null;
}
class RecentFiles {
  constructor(file) {
    this.file = file;
    this.rows = [];
    this.pending = Promise.resolve();
  }
  async load() {
    try {
      const rows = JSON.parse(await fs.readFile(this.file, 'utf8'));
      this.rows = Array.isArray(rows)
        ? rows
            .filter(
              r =>
                r &&
                typeof r.path === 'string' &&
                path.isAbsolute(r.path) &&
                /\.(jsonc?|lang)$/i.test(r.path) &&
                typeof r.opened === 'string',
            )
            .slice(0, 40)
        : [];
    } catch {
      this.rows = [];
    }
    return this;
  }
  async record(file) {
    if (!/\.(jsonc?|lang)$/i.test(file)) return;
    const pack = await packIdentity(file),
      thumbnail = this.rows.find(r => r.path === file)?.thumbnail;
    this.rows = [
      {
        ...(thumbnail ? { thumbnail } : {}),
        ...(pack ? { pack } : {}),
        path: file,
        name: path.basename(file),
        opened: new Date().toISOString(),
        kind: path.extname(file).slice(1).toUpperCase(),
      },
      ...this.rows.filter(r => r.path !== file),
    ].slice(0, 40);
    return this.persist();
  }
  persist() {
    const text = JSON.stringify(this.rows, null, 2);
    this.pending = this.pending
      .catch(() => {})
      .then(async () => {
        await fs.mkdir(path.dirname(this.file), { recursive: true });
        await fs.writeFile(this.file + '.tmp', text);
        await fs.rename(this.file + '.tmp', this.file);
      });
    return this.pending;
  }
  async thumbnail(file, image) {
    const row = this.rows.find(r => r.path === file);
    if (!row) throw Error('Arquivo não registrado nos recentes.');
    if (
      typeof image !== 'string' ||
      image.length > 80000 ||
      !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(image)
    )
      throw Error('Miniatura inválida.');
    if (row.thumbnail === image) return false;
    row.thumbnail = image;
    await this.persist();
    return true;
  }

  list() {
    return this.rows.map(r => ({ ...r }));
  }
  async resolve(file) {
    if (!this.rows.some(r => r.path === file)) throw Error('Escolha um arquivo da lista de recentes.');
    const physical = await fs.realpath(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw Error(
        'Não foi possível abrir: este arquivo não está mais neste caminho. Se foi movido, abra pelo novo local. Para tirar da lista, use o ✕ da entrada. · ' +
          path.basename(file),
      );
    });
    if (physical !== file) throw Error('O caminho do arquivo mudou. Abra novamente pelo diálogo.');
    if (!(await fs.stat(physical)).isFile()) throw Error('Arquivo recente indisponível.');
    return physical;
  }
  async remove(file) {
    const kept = this.rows.filter(r => r.path !== file);
    if (kept.length !== this.rows.length) {
      this.rows = kept;
      await this.persist();
    }
    return this.list();
  }
}
module.exports = { RecentFiles, packIdentity };
