const fs = require('node:fs/promises'),
  path = require('node:path');
const { constants } = require('node:fs');
const { within } = require('./io.cjs');

const notThere = error => error.code === 'ENOENT' || error.code === 'ENOTDIR';
// What Windows answers for an execution alias, a link only the system can follow.
const aliasErrors = new Set(['EACCES', 'EPERM', 'UNKNOWN']);
const rememberedCopies = 2000;
/**
 * Opens images in the external program the person chose, and remembers that program.
 *
 * An editable file opens where it is, so the program saves over the real file and nothing else
 * has to be kept in sync. A protected file (vanilla, reference) cannot be touched: it gets one copy
 * in the pack, at the same relative path, so the texture reference keeps resolving and now finds
 * the copy. That copy is remembered by the physical path of the original, per pack, and a later
 * request opens it again instead of making another.
 *
 * Example: remember the program picked in the native chooser, then open an image of the project.
 *   const external = await new ExternalTextureEditor({ store: 'C:/profile/external-editor.json' }).load();
 *   await external.choose('C:/Tools/aseprite.exe');
 *   await external.open(await external.prepare({ file, relative, editable: true }));
 *
 * Example: open a vanilla image. The first call copies it into the pack; the next ones do not.
 *   const target = await external.prepare({ file, relative, editable: false, pack: { root, mount: '' } });
 *   target.copied; // true only the first time
 *
 * Warning: `choose` must only receive what the native chooser returned, and `prepare` only files of
 * an open source. An executable never comes from a pack or from the renderer. The program runs
 * without a shell, with the file as one literal argument.
 */
class ExternalTextureEditor {
  constructor({
    spawn = (...args) => require('node:child_process').spawn(...args),
    store = null,
    files = fs,
  } = {}) {
    Object.assign(this, { spawn, store, files });
    this.editor = null;
    this.copies = [];
    this.writing = Promise.resolve();
  }
  // A damaged or missing store just means nothing is remembered yet.
  async load() {
    if (!this.store) return this;
    try {
      const saved = JSON.parse(await this.files.readFile(this.store, 'utf8'));
      if (typeof saved.editor === 'string') this.editor = saved.editor;
      if (Array.isArray(saved.copies))
        this.copies = saved.copies.filter(row =>
          ['source', 'pack', 'copy', 'relative'].every(key => typeof row?.[key] === 'string'),
        );
    } catch {}
    return this;
  }
  // Writes wait for each other: two saves in a row must not leave the older one on disk.
  persist() {
    if (!this.store) return Promise.resolve();
    const { store, files } = this,
      text = JSON.stringify({ editor: this.editor, copies: this.copies }, null, 2),
      temporary = store + '.tmp';
    this.writing = this.writing
      .catch(() => {})
      .then(async () => {
        await files.mkdir(path.dirname(store), { recursive: true });
        await files.writeFile(temporary, text);
        await files.rename(temporary, store);
      });
    return this.writing;
  }
  status() {
    return this.editor ? { label: path.basename(this.editor), file: this.editor } : null;
  }
  async choose(file) {
    this.editor = await this.verified(file);
    await this.persist();
    return this.status();
  }
  // False when there is no program or the remembered one is gone: the person has to pick another.
  async ready() {
    if (!this.editor) return false;
    try {
      this.editor = await this.verified(this.editor);
      return true;
    } catch {
      this.editor = null;
      await this.persist();
      return false;
    }
  }
  async verified(file) {
    if (typeof file !== 'string' || path.extname(file).toLowerCase() !== '.exe')
      throw Error('Escolha o executável .exe do editor.');
    let physical;
    try {
      physical = await this.files.realpath(file);
    } catch (error) {
      if (await this.executionAlias(file, error)) return file;
      throw error;
    }
    const stat = await this.files.stat(physical);
    if (!stat.isFile()) throw Error('Editor inválido.');
    const handle = await this.files.open(physical, 'r');
    try {
      const header = Buffer.alloc(2);
      await handle.read(header, 0, 2, 0);
      if (header.toString() !== 'MZ') throw Error('O arquivo não é um executável Windows.');
    } finally {
      await handle.close();
    }
    return physical;
  }
  // Store apps, Paint among them, install a link in WindowsApps that Windows can start but that
  // nothing can open or resolve. It is kept as chosen, and the link itself names an .exe.
  async executionAlias(file, error) {
    if (!aliasErrors.has(error.code)) return false;
    try {
      const link = await this.files.lstat(file);
      return link.isSymbolicLink() && path.extname(await this.files.readlink(file)).toLowerCase() === '.exe';
    } catch {
      return false;
    }
  }
  /**
   * Decides which file the program receives. `editable` says the image may be written where it
   * is. Otherwise `pack` is `{ root, mount }`, the pack that receives the copy, or null when there
   * is none. The result is `{ file, relative, size, copied, reused }`.
   */
  async prepare({ file, relative, editable, pack = null }) {
    const physical = await this.files.realpath(file),
      stat = await this.files.stat(physical);
    if (!stat.isFile()) throw Error('Imagem inválida.');
    if (editable) return { file: physical, relative, size: stat.size, copied: false, reused: false };
    if (!pack)
      throw Error(
        'Esta imagem é protegida e não há um pack editável aberto. Abra o seu pack para o app criar uma cópia dela lá.',
      );
    const root = await this.files.realpath(pack.root),
      known = this.copies.find(row => row.source === physical && row.pack === root);
    if (known) {
      const copy = await this.files.stat(known.copy).catch(() => null);
      if (copy?.isFile())
        return { file: known.copy, relative: known.relative, size: copy.size, copied: false, reused: true };
    }
    const inside = pack.mount
      ? relative.startsWith(pack.mount + '/')
        ? relative.slice(pack.mount.length + 1)
        : null
      : relative;
    if (!inside) throw Error('O caminho desta imagem não existe neste pack. Abra o pack certo.');
    const copy = await this.copyOnce(root, inside, physical);
    this.copies = [
      ...this.copies.filter(row => !(row.source === physical && row.pack === root)),
      { source: physical, pack: root, copy: copy.file, relative },
    ].slice(-rememberedCopies);
    await this.persist();
    return { file: copy.file, relative, size: stat.size, copied: copy.created, reused: !copy.created };
  }
  // A file already at that path belongs to the pack and wins: it is opened, never overwritten.
  async copyOnce(root, relative, source) {
    const parts = relative.split('/');
    if (parts.some(part => !part || part === '.' || part === '..')) throw Error('Destino inválido.');
    const file = path.join(root, ...parts),
      folder = path.dirname(file);
    let ancestor = folder;
    while (true) {
      try {
        if (!within(root, await this.files.realpath(ancestor))) throw Error('Destino externo ao pack.');
        break;
      } catch (error) {
        if (!notThere(error)) throw error;
        const parent = path.dirname(ancestor);
        if (parent === ancestor) throw error;
        ancestor = parent;
      }
    }
    await this.files.mkdir(folder, { recursive: true });
    let created = true;
    try {
      await this.files.copyFile(source, file, constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      created = false;
    }
    if (created)
      try {
        await this.files.copyFile(
          source.replace(/\.[^.\\/]+$/, '.json'),
          file.replace(/\.[^.\\/]+$/, '.json'),
          constants.COPYFILE_EXCL,
        );
      } catch (error) {
        if (!notThere(error) && error.code !== 'EEXIST') throw error;
      }
    return { file, created };
  }
  // `target` comes from prepare(). Failing to start forgets the program, so the next try asks again.
  async open(target) {
    if (!this.editor) throw Error('Escolha primeiro o editor externo.');
    const editor = this.editor,
      label = path.basename(editor);
    try {
      const pid = await new Promise((resolve, reject) => {
        const child = this.spawn(editor, [target.file], {
          shell: false,
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.once('error', reject);
        child.once('spawn', () => {
          child.unref();
          resolve(child.pid);
        });
      });
      return { ...target, label, pid };
    } catch (error) {
      this.editor = null;
      await this.persist();
      throw Error(
        'O programa ' + label + ' não abriu (' + error.message + '). Clique de novo para escolher outro.',
      );
    }
  }
}
module.exports = { ExternalTextureEditor };
