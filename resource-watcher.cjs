const fs = require('node:fs');
const path = require('node:path');
const { ignoredFolders, resourceFile, scan, within } = require('./io.cjs');

const imageFile = /\.(png|jpe?g|tga)$/i;
// NTFS treats a.png and A.PNG as one file, so the snapshot must too.
const fileKey = process.platform === 'win32' ? name => name.toLowerCase() : name => name;
const stampOf = stat => ({ size: stat.size, mtimeMs: stat.mtimeMs });
const sameStamp = (a, b) => !!a && !!b && a.size === b.size && a.mtimeMs === b.mtimeMs;
const absent = { size: -1, mtimeMs: -1 };
async function eachLimited(items, limit, task) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
async function look(file) {
  try {
    return await fs.promises.lstat(file);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
}
/**
 * Keeps one recursive watcher per source root and reports what changed on disk.
 *
 * The watcher belongs to the source, not to a document, so it never has to be recreated while
 * the source is open and no event is lost to a restart. It reads no file: an event costs one
 * lstat of the file it names, compared by size and mtime. On Windows, touching a file while
 * another program replaces it makes that program's rename fail, and even an lstat can do it. So
 * only the named file is looked at, a change is reported after two equal looks, and then the
 * renderer reads that single file. Nothing touches the file once it stops changing.
 *
 * Example: watch a pack and hear about its changes.
 *   const watcher = new ResourceWatcher({ emit: changes => console.log(changes) });
 *   watcher.sync([{ root: 'C:/pack', mount: '', role: 'project', files: rows }]);
 *
 * Example: confirm the disk when the window gains focus, without any event.
 *   window.on('focus', () => watcher.revalidate());
 *
 * Each change is `{ type: 'created' | 'changed' | 'deleted', path, relative, image, source, role,
 * size, mtimeMs }`. `source` is the root, or null for a file watched on its own.
 *
 * Warnings: call close() on quit, because an open watcher keeps a directory handle. A file changed
 * with the same size and the same mtime cannot be told apart; `revalidate` will not see it either.
 */
class ResourceWatcher {
  constructor({
    emit,
    report = () => {},
    watch = fs.watch,
    quietMs = 60,
    settleMs = 90,
    longestMs = 2000,
    passGapMs = 2000,
    pendingLimit = 512,
    concurrency = 8,
  } = {}) {
    Object.assign(this, { emit, report, watch, quietMs, settleMs, longestMs, passGapMs });
    Object.assign(this, { pendingLimit, concurrency });
    this.roots = new Map();
    this.passes = 0;
  }
  // Starts listening before the caller scans, so a write during the scan is not lost. Changes are
  // held until sync() confirms the source, when the renderer already has its file list. That
  // also goes for a source opened again: the renderer drops it while it reads the new list.
  listen({ root, mount = '', role = 'project', only = null }) {
    let entry = this.roots.get(root);
    // A folder of loose files that now opens as a source needs a recursive handle, and the reverse.
    if (entry && !entry.only !== !only) {
      this.drop(root);
      entry = null;
    }
    if (entry) {
      Object.assign(entry, { mount, role, confirmed: false });
      return entry;
    }
    entry = {
      root,
      mount,
      role,
      only,
      // File dates can run a few ms ahead of Date.now(). The worst case is one needless report.
      since: Date.now(),
      handle: null,
      files: new Map(),
      dirty: new Set(),
      folders: new Set(),
      seen: new Map(),
      queue: Promise.resolve(),
      timer: null,
      firstDirty: 0,
      nextPass: 0,
      rescan: false,
      confirmed: false,
      stamped: false,
      closed: false,
      unwatchable: false,
      identity: null,
    };
    this.roots.set(root, entry);
    this.open(entry);
    return entry;
  }
  // The file list the caller already knows about, from its own scan.
  seed(root, rows) {
    const entry = this.roots.get(root);
    if (!entry) return;
    const previous = entry.files;
    entry.files = new Map();
    for (const row of rows) {
      const relative = path.relative(root, row.path).replaceAll('\\', '/'),
        key = fileKey(relative);
      entry.files.set(key, previous.get(key) ?? { relative });
    }
    entry.stamped = false;
  }
  // Brings the watchers in line with the open sources. `documents` are files open on their own:
  // those outside every source get a watcher on their folder, limited to those names.
  sync(sources, documents = []) {
    const wanted = new Map(sources.map(source => [source.root, source]));
    for (const file of documents) {
      if (sources.some(source => within(source.root, file))) continue;
      const root = path.dirname(file);
      if (!wanted.has(root)) wanted.set(root, { root, role: 'document', only: new Set(), files: [] });
      wanted.get(root).only.add(fileKey(path.basename(file)));
      wanted.get(root).files.push({ path: file });
    }
    for (const root of this.roots.keys()) if (!wanted.has(root)) this.drop(root);
    for (const source of wanted.values()) {
      const known = this.roots.has(source.root),
        entry = this.listen(source);
      if (source.only) entry.only = source.only;
      if (source.files && (source.only || !known || !entry.files.size)) this.seed(source.root, source.files);
      entry.confirmed = true;
      if (!entry.stamped) {
        entry.stamped = true;
        void this.enqueue(entry, () => this.pass(entry, { walk: false }));
      }
      this.wake(entry);
    }
    return this.status();
  }
  // Compares the disk with the snapshot, for what no event reported. Without `force` each root
  // respects a gap proportional to its last pass, so frequent focus changes cost little.
  async revalidate({ force = false } = {}) {
    const now = Date.now(),
      entries = [...this.roots.values()]
        // An unconfirmed source has no reader yet: a change found now would reach nobody.
        .filter(entry => entry.confirmed && (force || now >= entry.nextPass))
        .sort((a, b) => a.files.size - b.files.size),
      total = { created: 0, changed: 0, deleted: 0 };
    for (const entry of entries)
      await this.enqueue(entry, async () => {
        const changes = await this.pass(entry);
        for (const change of changes) total[change.type]++;
      });
    return { ...total, ...this.status() };
  }
  status() {
    const entries = [...this.roots.values()];
    return {
      roots: entries.length,
      directories: entries.filter(entry => entry.handle).length,
      files: entries.reduce((sum, entry) => sum + entry.files.size, 0),
      passes: this.passes,
    };
  }
  watching(root) {
    return !!this.roots.get(root)?.handle;
  }
  drop(root) {
    const entry = this.roots.get(root);
    if (!entry) return;
    entry.closed = true;
    clearTimeout(entry.timer);
    this.shut(entry);
    this.roots.delete(root);
  }
  close() {
    for (const root of [...this.roots.keys()]) this.drop(root);
  }
  open(entry) {
    try {
      entry.handle = this.watch(entry.root, { recursive: !entry.only }, (event, name) =>
        this.notice(entry, event, name),
      );
      entry.handle.on('error', () => this.lost(entry));
      entry.unwatchable = false;
    } catch (error) {
      // Some drives offer no watcher; revalidate() still keeps the source up to date.
      entry.handle = null;
      if (!entry.unwatchable) this.report(error);
      entry.unwatchable = true;
    }
  }
  shut(entry) {
    entry.handle?.close();
    entry.handle = null;
  }
  lost(entry) {
    this.shut(entry);
    entry.rescan = true;
    this.wake(entry, this.settleMs);
  }
  notice(entry, event, name) {
    if (!entry.handle) return;
    // The buffer overflowed, so nobody knows what changed.
    if (name === null || name === undefined) {
      entry.rescan = true;
      this.wake(entry);
      return;
    }
    const text = String(name);
    // Windows reports a deleted root by its absolute path, thousands of times per second.
    if (path.isAbsolute(text)) {
      this.lost(entry);
      return;
    }
    const relative = text.replaceAll('\\', '/');
    if (relative.split('/').some(part => ignoredFolders.has(part))) return;
    if (entry.only ? entry.only.has(fileKey(relative)) : resourceFile.test(relative))
      entry.dirty.add(relative);
    // A folder rename reports the folder alone, never the files inside it.
    else if (event === 'rename' && !entry.only) entry.folders.add(relative);
    else return;
    if (entry.dirty.size + entry.folders.size > this.pendingLimit) {
      entry.rescan = true;
      entry.dirty.clear();
      entry.folders.clear();
    }
    this.wake(entry);
  }
  wake(entry, delay = this.quietMs) {
    if (!entry.confirmed || entry.closed) return;
    if (!entry.rescan && !entry.dirty.size && !entry.folders.size) return;
    const now = Date.now();
    entry.firstDirty ||= now;
    clearTimeout(entry.timer);
    // Writes that never pause still get looked at.
    const wait = Math.max(0, Math.min(delay, this.longestMs - (now - entry.firstDirty)));
    entry.timer = setTimeout(() => {
      entry.firstDirty = 0;
      void this.enqueue(entry, () => this.flush(entry));
    }, wait);
    entry.timer.unref?.();
  }
  enqueue(entry, task) {
    entry.queue = entry.queue.then(async () => {
      if (entry.closed) return;
      try {
        await task();
      } catch (error) {
        this.report(error);
      }
    });
    return entry.queue;
  }
  async flush(entry) {
    if (!entry.confirmed) return;
    if (entry.rescan) {
      entry.rescan = false;
      entry.dirty.clear();
      entry.folders.clear();
      await this.pass(entry);
      return;
    }
    const folders = [...entry.folders],
      names = new Set(entry.dirty),
      changes = [];
    entry.folders.clear();
    entry.dirty.clear();
    for (const name of folders) await this.expand(entry, name, names);
    await eachLimited([...names], this.concurrency, name => this.inspect(entry, name, changes));
    this.publish(changes);
    this.wake(entry, this.settleMs);
  }
  // Turns a folder event into the file names under it: those on disk now and those it used to hold.
  async expand(entry, name, names) {
    const full = path.join(entry.root, name),
      stat = await look(full).catch(() => null);
    if (stat?.isFile()) return;
    if (stat?.isDirectory())
      for (const row of await scan(full).catch(() => [])) names.add(name + '/' + row.relative);
    const prefix = fileKey(name) + '/';
    for (const [key, known] of entry.files) if (key.startsWith(prefix)) names.add(known.relative);
  }
  async inspect(entry, relative, changes) {
    const key = fileKey(relative),
      known = entry.files.get(key),
      seen = entry.seen.get(key),
      now = Date.now();
    let stat;
    try {
      stat = await look(path.join(entry.root, relative));
    } catch {
      if (now - (seen?.since ?? now) < this.longestMs) {
        entry.seen.set(key, { ...absent, since: seen?.since ?? now });
        entry.dirty.add(relative);
      } else entry.seen.delete(key);
      return;
    }
    if (stat?.isDirectory()) entry.folders.add(relative);
    if (!stat?.isFile()) stat = null;
    const current = stat ? stampOf(stat) : absent;
    if (stat ? sameStamp(known, current) : !known) {
      entry.seen.delete(key);
      return;
    }
    // Two equal looks in a row: the writer is done. A delete gets the same patience, because
    // some editors delete the original just before renaming the new file into place.
    if (!sameStamp(seen, current) && now - (seen?.since ?? now) < this.longestMs) {
      entry.seen.set(key, { ...current, since: seen?.since ?? now });
      entry.dirty.add(relative);
      return;
    }
    entry.seen.delete(key);
    this.record(entry, known?.relative ?? relative, stat && current, changes);
  }
  // Applies one verified fact to the snapshot and adds it to the outgoing changes.
  record(entry, relative, stamp, changes) {
    const key = fileKey(relative),
      known = entry.files.get(key);
    if (stamp) entry.files.set(key, { relative, ...stamp });
    else entry.files.delete(key);
    changes.push({
      type: !stamp ? 'deleted' : known ? 'changed' : 'created',
      path: path.join(entry.root, ...relative.split('/')),
      relative: (entry.mount ? entry.mount + '/' : '') + relative,
      image: imageFile.test(relative),
      source: entry.role === 'document' ? null : entry.root,
      role: entry.role,
      ...stamp,
    });
  }
  async checkRoot(entry) {
    const stat = await fs.promises.stat(entry.root, { bigint: true }).catch(() => null);
    if (!stat?.isDirectory()) {
      this.shut(entry);
      entry.identity = null;
      return false;
    }
    // Same path, another folder: the handle still points at the old one, wherever it went.
    const identity = String(stat.ino);
    if (entry.identity && entry.identity !== identity) this.shut(entry);
    entry.identity = identity;
    if (!entry.handle) this.open(entry);
    return true;
  }
  // Compares every file with the snapshot. With `walk: false` it only records the stamps of the
  // known list, which is how a source gets its baseline without a second scan of the folder.
  // A file touched while the source was opening gets no stamp: the renderer may hold its old
  // bytes, so it is reported instead. Dates decide, not events: Windows can deliver the event of
  // an older write after the watcher opens, and ctime sees a rename that preserves mtime.
  async pass(entry, { walk = true } = {}) {
    const started = Date.now(),
      changes = [],
      present = new Set(),
      reachable = await this.checkRoot(entry);
    let names = [...entry.files.values()].map(known => known.relative);
    if (reachable && walk && !entry.only) names = (await scan(entry.root)).map(row => row.relative);
    if (reachable)
      await eachLimited(names, this.concurrency, async relative => {
        const key = fileKey(relative);
        let stat;
        try {
          stat = await look(path.join(entry.root, relative));
        } catch {
          present.add(key);
          return;
        }
        if (!stat?.isFile()) return;
        present.add(key);
        const known = entry.files.get(key),
          stamp = stampOf(stat);
        if (known && known.relative !== relative) {
          // Only the letter case changed: the list must show the new name.
          this.record(entry, known.relative, null, changes);
          this.record(entry, relative, stamp, changes);
        } else if (known && known.size === undefined) {
          if (Math.max(stat.mtimeMs, stat.ctimeMs) > entry.since) entry.dirty.add(relative);
          else entry.files.set(key, { relative, ...stamp });
        } else if (!sameStamp(known, stamp)) this.record(entry, relative, stamp, changes);
      });
    if (walk || !reachable)
      for (const [key, known] of [...entry.files])
        if (!present.has(key)) this.record(entry, known.relative, null, changes);
    this.publish(changes);
    this.passes++;
    entry.nextPass = Date.now() + Math.max(this.passGapMs, (Date.now() - started) * 20);
    this.wake(entry, this.settleMs);
    return changes;
  }
  publish(changes) {
    if (!changes.length) return;
    try {
      this.emit(changes);
    } catch (error) {
      this.report(error);
    }
  }
}
module.exports = { ResourceWatcher };
