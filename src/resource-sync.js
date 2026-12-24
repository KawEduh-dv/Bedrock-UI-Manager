import { readErrorCode } from './texture-failure.js';
const transient = /^(EBUSY|EPERM|EACCES|EMFILE|ENFILE)\b/;
// A file the catalog lists can be gone a moment before its delete is reported.
const notYet = /^(ENOENT|EBUSY|EPERM|EACCES|EMFILE|ENFILE)\b/;
const catalog = /(^|\/)_ui_defs\.json$/i;
const conflict = 'Conflito externo: alterações locais preservadas.';
const fileName = path => String(path).split(/[\\/]/).at(-1);
const latestByPath = changes => [...new Map(changes.map(change => [change.path, change])).values()];
/**
 * Applies what the file watcher reports to the indexed resources and to the open documents.
 *
 * Batches run one at a time, in order. A changed image only invalidates that image, so a pixel
 * change costs a repaint. Text changes and new or deleted files go through the host, which decides
 * how much of the interface to rebuild.
 *
 * Example: wire it to the watcher.
 *   const sync = new ResourceSync(assets, host);
 *   window.studio.onResourcesChanged(changes => sync.receive(changes));
 *
 * Example: wait until everything received so far is applied.
 *   await sync.receive(changes);
 *
 * The host provides `document(path)`, `external(path, reason, visible)`, `stop()` and
 * `changed(outcome)`, where `outcome` is `{ texts, structure }`. `stop()` runs only when a text
 * really changed, and `changed` always follows it, so preparation is never left cancelled.
 *
 * Warning: a document with unsaved edits is never overwritten. The change is logged through
 * `external` and the local text stays. A batch that fails does not hold back the next ones: the
 * first error rejects `receive` after the queue is empty.
 */
export class ResourceSync {
  constructor(assets, host, { retryFirstMs = 100, retryLongestMs = 4000, retryAttempts = 9 } = {}) {
    Object.assign(this, { assets, host, retryFirstMs, retryLongestMs, retryAttempts });
    this.waiting = [];
    this.attempts = new Map();
  }
  receive(changes) {
    this.waiting.push(...changes);
    this.running ??= Promise.resolve().then(() => this.drain());
    return this.running;
  }
  async drain() {
    let failure;
    while (this.waiting.length)
      await this.apply(latestByPath(this.waiting.splice(0))).catch(error => (failure ??= error));
    // Cleared in the step that saw the queue empty, so no change waits for the next one.
    this.running = null;
    if (failure) throw failure;
  }
  // Reads every indexed text again, for the changes no size or date gives away.
  rereadTexts() {
    return this.receive(
      [...this.assets.sources.values()].flatMap(source =>
        source.files
          .filter(file => !file.image)
          .map(file => ({ ...file, type: 'changed', source: source.id || source.root })),
      ),
    );
  }
  async apply(changes) {
    const { assets, host } = this,
      pending = [],
      catalogs = changes.filter(change => catalog.test(change.relative || ''));
    for (const change of changes) {
      if (change.image) continue;
      const open = host.document(change.path);
      if (change.type === 'deleted') {
        if (open) host.external(change.path, 'Arquivo apagado fora do app. O texto segue aberto na aba.');
      } else if (open?.dirty) host.external(change.path, conflict);
      else if (open || assets.indexable(change)) pending.push({ change, open, prior: open?.text });
    }
    const rows = await this.read(pending);
    const outcome = assets.applyFileChanges(
      changes,
      rows.map(row => row.text),
    );
    if (outcome.texts || catalogs.length || rows.some(row => row.open && row.open.text !== row.text.text)) {
      host.stop();
      // Whatever happens below, `changed` has to start the preparation again.
      outcome.texts = true;
    }
    for (const { open, prior, text } of rows) {
      if (open && (open.dirty || open.text !== prior)) {
        host.external(text.path, conflict);
        continue;
      }
      // New bytes decide the encoding lock again, even when the decoded text is the same.
      const relocked = !!open?.fileChanged?.(text),
        adopted = !!open && open.text !== text.text;
      if (adopted) {
        open.prepared = assets.preparedFile(text.path, text.text);
        // A locked file still follows the disk: the lock is about typing, not about this.
        open.setText(text.text, { fromDisk: true });
        open.saved = text.text;
      }
      if (relocked) outcome.texts = true;
      if (!adopted && !relocked && !outcome.modified.has(text.path)) continue;
      if (!(await window.studio.acceptDependency({ file: text.path, text: text.text })))
        host.external(text.path, 'Arquivo alterado novamente durante a leitura.');
    }
    // The catalog decides which files outside ui/ are indexed at all.
    for (const change of catalogs) await this.reindex(change);
    if (outcome.texts || outcome.structure) await host.changed(outcome);
  }
  // Goes through every text of the source, so one file that is busy now must not cost the batch.
  // The catalog itself was read fine, which is why it has a count of its own.
  async reindex(change) {
    const key = 'catálogo ' + change.path;
    try {
      await this.assets.reindexSource(change.source);
      this.attempts.delete(key);
    } catch (error) {
      // The main process puts its own sentence in the message and keeps the code apart.
      if (notYet.test(readErrorCode(error) ?? error.message))
        this.retry(change, key, /'(.+)'/.exec(error.message)?.[1] ?? change.path);
      else this.host.external(change.path, error.message);
    }
  }
  async read(pending) {
    const rows = [],
      byPath = new Map(pending.map(row => [row.change.path, row]));
    for (let i = 0; i < pending.length; i += 400) {
      const paths = pending.slice(i, i + 400).map(row => row.change.path);
      for (const text of await window.studio.index(paths, { partial: true })) {
        const row = byPath.get(text.path),
          // The main process sends a written sentence in error and the system code apart (DADOS-22).
          code = text.code ?? text.error;
        if (text.error === undefined) {
          this.attempts.delete(text.path);
          rows.push({ ...row, text });
        } else if (transient.test(code)) this.retry(row.change);
        else if (!code.startsWith('ENOENT')) this.host.external(text.path, text.error);
      }
    }
    return rows;
  }
  // The file is locked for now. Its text stays as it was, and the read comes back by itself.
  retry(change, key = change.path, file = change.path) {
    const attempt = (this.attempts.get(key) || 0) + 1;
    if (attempt > this.retryAttempts) {
      this.attempts.delete(key);
      this.host.external(
        change.path,
        'O arquivo ' +
          fileName(file) +
          ' segue em uso por outro programa. Feche esse programa e use Recarregar recursos.',
        true,
      );
      return;
    }
    this.attempts.set(key, attempt);
    const delay = Math.min(this.retryFirstMs * 2 ** (attempt - 1), this.retryLongestMs);
    const timer = setTimeout(
      () => this.receive([change]).catch(error => this.host.external(change.path, error.message)),
      delay,
    );
    timer.unref?.();
  }
}
