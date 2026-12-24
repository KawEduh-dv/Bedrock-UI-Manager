// Recuperação na versão de navegador: sem userData, os rascunhos ficam no IndexedDB e
// respondem aos mesmos pedidos do processo principal. Os arquivos escolhidos só valem na
// sessão em que foram abertos, então o caminho volta apenas como sugestão.
const databaseName = 'bedrock-ui-recovery',
  table = 'drafts';

export function indexedRecoveryStore(indexedDB) {
  let database;
  const open = () =>
    (database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(table);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  const transaction = async (mode, run) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, mode),
        request = run(tx.objectStore(table));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error('Recovery transaction aborted'));
    });
  };
  return {
    all: () => transaction('readonly', store => store.getAll()),
    get: key => transaction('readonly', store => store.get(key)),
    put: (key, value) => transaction('readwrite', store => store.put(value, key)),
    delete: key => transaction('readwrite', store => store.delete(key)),
  };
}

// Mesmo conteúdo, mesmo id: migrar duas vezes não duplica o rascunho.
function contentId(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return 'legacy-' + (hash >>> 0).toString(36) + '-' + text.length.toString(36);
}

export function browserRecovery(store) {
  const put = draft => store.put(draft.id, { ...draft, version: 1, time: new Date().toISOString() });
  const failure = () => Error('Rascunho não guardado: o navegador recusou a gravação. Salve seus arquivos.');
  const actions = {
    async write({ drafts = [], remove = [] }) {
      try {
        for (const draft of drafts) await put(draft);
        for (const id of remove) await store.delete(id);
      } catch {
        throw failure();
      }
      return true;
    },
    async remove({ ids = [] }) {
      for (const id of ids) await store.delete(id);
      return true;
    },
    async import({ drafts = [] }) {
      for (const draft of drafts) await put({ ...draft, id: contentId(JSON.stringify(draft)), path: null });
      return true;
    },
    async list() {
      const rows = await store.all();
      rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.time.localeCompare(b.time));
      return {
        drafts: rows.map(({ id, kind, name, path, origin, time, order, formBundle, locale }) => ({
          id,
          kind,
          name,
          path: null,
          origin: path ?? origin ?? null,
          time,
          order,
          formBundle,
          locale,
          disk: 'none',
        })),
        damaged: 0,
      };
    },
    async restore({ id }) {
      const draft = await store.get(id);
      if (!draft) throw Error('Rascunho não encontrado.');
      return {
        ...draft,
        path: null,
        origin: draft.path ?? draft.origin ?? null,
        disk: 'none',
        linked: false,
        readOnly: false,
      };
    },
  };
  return ({ action, ...request } = {}) => {
    if (!Object.hasOwn(actions, action)) throw Error('Pedido de recuperação inválido.');
    return actions[action](request);
  };
}
