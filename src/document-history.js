import { applyPatch, ownText, patchBytes, revertPatch } from './text-patch.js';
// IndexedDB keeps history out of the pack and survives a renderer restart.
//
// A cadeia de edições fica em linhas separadas, e cada gravação só escreve o que mudou: a última
// linha, as novas e o cabeçalho, nunca o histórico inteiro. Uma âncora guarda um estado completo,
// e os passos, que valem nos dois sentidos, levam dela a qualquer outro estado.
const rowChanges = 512,
  rowBytes = 256 * 1024,
  anchorDistance = 2000;
const rowKey = (path, id) => path + '::row::' + id,
  anchorKey = (path, id) => path + '::anchor::' + id;
const encodeChange = patch => [patch.from, patch.removed, patch.inserted];
const decodeChange = change => {
  if (!Array.isArray(change) || change.length !== 3) return null;
  const [from, removed, inserted] = change;
  if (!Number.isInteger(from) || from < 0 || typeof removed !== 'string' || typeof inserted !== 'string')
    return null;
  return { from, removed, inserted };
};
const emptyJournal = () => ({ chain: [], rows: [], next: 0, index: 0, anchor: null, leftovers: [] });
const chainOf = document => [...document.undoStack, ...document.redoStack.slice().reverse()];
export function encodeHistory(document) {
  const index = document.undoStack.length;
  return {
    version: 2,
    path: document.path,
    changes: chainOf(document).map(encodeChange),
    index,
    anchor: { index, text: document.text },
    updated: Date.now(),
  };
}
// Versão 1: cada estado era uma troca sobre o anterior, a partir do texto vazio.
function upgradeRecord(record) {
  let text = '',
    first = '';
  const changes = [];
  for (const [position, change] of record.changes.entries()) {
    if (!Array.isArray(change) || change.length !== 3) return null;
    const [from, remove, insert] = change;
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(remove) ||
      from < 0 ||
      remove < 0 ||
      from + remove > text.length ||
      typeof insert !== 'string'
    )
      return null;
    if (position) changes.push([from, ownText(text.slice(from, from + remove)), insert]);
    text = text.slice(0, from) + insert + text.slice(from + remove);
    if (!position) first = text;
  }
  return { ...record, version: 2, changes, anchor: { index: 0, text: first } };
}
// Acha, na cadeia, o estado igual ao texto do disco. Só o comprimento é conferido em todos os
// estados: os que batem são reconstruídos um de cada vez, sem nunca guardar a cadeia de textos.
function locateHistory(record, { path, text }) {
  if (record?.path !== path) return null;
  if (record.version === 1 && Array.isArray(record.changes)) record = upgradeRecord(record);
  else if (record.version !== 2 || !Array.isArray(record.changes)) return null;
  if (!record || !Number.isInteger(record.anchor?.index) || typeof record.anchor.text !== 'string')
    return null;
  const chain = [];
  for (const change of record.changes) {
    const patch = decodeChange(change);
    if (!patch) return null;
    chain.push(patch);
  }
  const anchor = record.anchor.index;
  if (anchor < 0 || anchor > chain.length) return null;
  const lengths = new Array(chain.length + 1);
  lengths[anchor] = record.anchor.text.length;
  for (let i = anchor; i < chain.length; i++)
    lengths[i + 1] = lengths[i] + chain[i].inserted.length - chain[i].removed.length;
  for (let i = anchor; i > 0; i--)
    lengths[i - 1] = lengths[i] - chain[i - 1].inserted.length + chain[i - 1].removed.length;
  const matching = [];
  for (let i = lengths.length - 1; i >= 0; i--) if (lengths[i] === text.length) matching.push(i);
  if (matching.includes(record.index)) matching.unshift(record.index);
  let position = anchor,
    value = record.anchor.text;
  const fits = (at, piece) => value.startsWith(piece, at);
  for (const target of matching) {
    while (position < target) {
      const patch = chain[position++];
      if (!fits(patch.from, patch.removed)) return null;
      value = applyPatch(value, patch);
    }
    while (position > target) {
      const patch = chain[--position];
      if (!fits(patch.from, patch.inserted)) return null;
      value = revertPatch(value, patch);
    }
    if (value === text) return { chain, index: target };
  }
  return null;
}
export function restoreHistory(document, record) {
  const found = locateHistory(record, document);
  if (!found) return false;
  applyLocated(document, found);
  return true;
}
function applyLocated(document, { chain, index }) {
  document.setHistory(chain.slice(0, index), chain.slice(index).reverse());
}
export function indexedHistoryStore(indexedDB) {
  let database;
  const open = () =>
    (database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('bedrock-ui-document-history', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('documents');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  const transaction = async (mode, run) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('documents', mode),
        request = run(tx.objectStore('documents'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error('History transaction aborted'));
    });
  };
  return {
    get: key => transaction('readonly', store => store.get(key)),
    put: (key, value) => transaction('readwrite', store => store.put(value, key)),
    delete: key => transaction('readwrite', store => store.delete(key)),
  };
}
export class DocumentHistory {
  constructor(store, { error = () => {}, restored = () => {} } = {}) {
    this.store = store;
    this.error = error;
    this.restored = restored;
    this.pending = new Set();
    this.attached = new WeakSet();
    this.attaching = new Map();
    // O que o armazenamento tem de cada caminho. Também serve de memória dentro da sessão.
    this.journals = new Map();
    this.queue = Promise.resolve();
  }
  attach(document) {
    if (!document.path || document.training || this.attached.has(document)) return Promise.resolve(false);
    this.attached.add(document);
    const loading = this.load(document).finally(() => this.attaching.delete(document));
    this.attaching.set(document, loading);
    return loading;
  }
  async load(document) {
    const revision = document.revision,
      initialText = document.text;
    try {
      const record = await this.read(document.path),
        found = record ? locateHistory(record, { path: document.path, text: initialText }) : null,
        journal = this.journals.get(document.path);
      if (found && journal) journal.chain = found.chain;
      if (document.revision !== revision) {
        if (found && document.undoStack.length)
          document.setHistory(
            [...found.chain.slice(0, found.index), ...document.undoStack],
            document.redoStack,
          );
        this.schedule(document);
        return false;
      }
      document.historyConflict = !!record && !found;
      if (document.historyConflict)
        await this.store.put(document.path + '::branch::' + record.updated, record);
      if (found) {
        applyLocated(document, found);
        this.restored(document);
      }
      return !!found;
    } catch (error) {
      this.error(error);
      return false;
    }
  }
  // Devolve o registro completo do caminho, juntando as linhas do que está no armazenamento.
  async read(path) {
    const known = this.journals.get(path);
    if (known?.anchor)
      return {
        version: 2,
        path,
        changes: known.chain.map(encodeChange),
        index: known.index,
        anchor: { index: known.anchor.index, text: known.anchor.text },
        updated: known.updated,
      };
    const head = await this.store.get(path);
    if (!head?.rows) {
      this.journals.set(path, emptyJournal());
      return head;
    }
    const [anchor, ...rows] = await Promise.all([
      this.store.get(anchorKey(path, head.anchor?.id)),
      ...head.rows.map(row => this.store.get(rowKey(path, row.id))),
    ]);
    if (typeof anchor?.text !== 'string') return undefined;
    const changes = [],
      journal = { ...emptyJournal(), next: head.next, index: head.index, updated: head.updated };
    for (const [position, row] of rows.entries()) {
      const { id, count } = head.rows[position];
      if (!Array.isArray(row?.changes) || row.changes.length < count) return undefined;
      const part = row.changes.slice(0, count);
      changes.push(...part);
      journal.rows.push({
        id,
        count,
        bytes: part.reduce((sum, [, removed, inserted]) => sum + patchBytes({ removed, inserted }), 0),
      });
    }
    journal.anchor = { id: head.anchor.id, index: head.anchor.index, text: anchor.text };
    this.journals.set(path, journal);
    return {
      version: 2,
      path,
      changes,
      index: head.index,
      anchor: { index: head.anchor.index, text: anchor.text },
      updated: head.updated,
    };
  }
  schedule(document) {
    if (!document.path || document.training) return;
    this.pending.add(document);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), 700);
  }
  flush(document) {
    clearTimeout(this.timer);
    if (document?.path && !document.training) this.pending.add(document);
    const pending = [...this.pending];
    this.pending.clear();
    this.queue = this.queue
      .catch(() => {})
      .then(async () => {
        for (const target of pending) {
          await this.attaching.get(target);
          await this.write(target);
        }
      })
      .catch(error => this.error(error));
    return this.queue;
  }
  // Começa do zero um caminho cujo conteúdo no armazenamento não se conhece.
  async restart(path) {
    const old = await this.store.get?.(path),
      journal = { ...emptyJournal(), next: old?.next ?? 0 };
    if (old?.rows)
      journal.leftovers = [...old.rows.map(row => rowKey(path, row.id)), anchorKey(path, old.anchor?.id)];
    this.journals.set(path, journal);
    return journal;
  }
  async write(document) {
    const path = document.path,
      known = this.journals.get(path);
    if (!document.undoStack.length && !document.redoStack.length && !known?.anchor) return;
    const journal = known?.rows ? known : await this.restart(path);
    const chain = chainOf(document),
      index = document.undoStack.length,
      stored = journal.chain;
    let shared = 0;
    while (shared < chain.length && shared < stored.length && chain[shared] === stored[shared]) shared++;
    if (journal.anchor && shared === chain.length && shared === stored.length && journal.index === index)
      return;
    const writes = [],
      stale = journal.leftovers;
    journal.leftovers = [];
    // Linhas inteiras dentro da parte comum continuam; a partir da primeira que mudou, regrava.
    const kept = [];
    let start = 0;
    for (const row of journal.rows) {
      if (start + row.count <= shared) {
        kept.push(row);
        start += row.count;
      } else stale.push(rowKey(path, row.id));
    }
    // A última linha ainda pequena recebe o que veio depois. O começo dela não muda.
    const last = kept.at(-1);
    let cursor = start;
    const fill = row => {
      const first = cursor - row.count;
      while (cursor < chain.length && row.count < rowChanges && row.bytes < rowBytes) {
        row.bytes += patchBytes(chain[cursor++]);
        row.count++;
      }
      writes.push([rowKey(path, row.id), { changes: chain.slice(first, cursor).map(encodeChange) }]);
    };
    if (last && cursor < chain.length && last.count < rowChanges && last.bytes < rowBytes) fill(last);
    while (cursor < chain.length) {
      const row = { id: journal.next++, count: 0, bytes: 0 };
      kept.push(row);
      fill(row);
    }
    // Um estado só serve de âncora enquanto continuar na cadeia. Sem nada em comum, ou com o começo
    // cortado pelo limite de memória, a posição dela já não diz nada.
    if (
      !journal.anchor ||
      !shared ||
      journal.anchor.index > shared ||
      Math.abs(index - journal.anchor.index) > anchorDistance
    ) {
      if (journal.anchor) stale.push(anchorKey(path, journal.anchor.id));
      journal.anchor = { id: journal.next++, index, text: document.text };
      writes.push([anchorKey(path, journal.anchor.id), { text: document.text }]);
    }
    journal.rows = kept;
    journal.chain = chain;
    journal.index = index;
    journal.updated = Date.now();
    try {
      for (const [key, value] of writes) await this.store.put(key, value);
      // O cabeçalho vem depois das linhas: se a gravação parar antes, vale o histórico anterior.
      await this.store.put(path, {
        version: 2,
        path,
        rows: kept.map(({ id, count }) => ({ id, count })),
        index,
        anchor: { id: journal.anchor.id, index: journal.anchor.index },
        next: journal.next,
        updated: journal.updated,
      });
      for (const key of stale) await this.store.delete?.(key);
    } catch (error) {
      // O armazenamento ficou diferente do previsto: a próxima gravação refaz tudo.
      journal.rows = null;
      throw error;
    }
  }
}
