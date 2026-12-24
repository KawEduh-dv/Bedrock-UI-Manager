// O Chromium separa localStorage e IndexedDB por origem. Ao trocar file:// pelo endereço próprio, o que a
// pessoa já tinha (preferências, painéis, rascunhos, histórico de desfazer) ficaria para trás, então esses
// dados são copiados uma vez. O que existe no endereço novo nunca é sobrescrito, e o original fica onde
// está: se algo falhar, a cópia recomeça na abertura seguinte.
//
// A leitura depende da fuse grantFileProtocolExtraPrivileges ligada: sem ela, página em file:// não tem
// localStorage e nem abre de dentro do app.asar. Desligar a fuse só depois de tirar este módulo.
const fs = require('node:fs/promises');
const path = require('node:path');

const marker = 'renderer-storage-origin.json';
// Mesmos nomes de src/document-history.js.
const history = { database: 'bedrock-ui-document-history', store: 'documents' };
const batchSize = 8 * 1024 * 1024;

// As funções abaixo rodam dentro da página, por isso não usam nada de fora.
function pageReadLocal() {
  return Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]));
}
function pageWriteLocal(values) {
  for (const [key, value] of Object.entries(values))
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
}
async function pageReadHistory({ database, store }, after, limit) {
  if (!(await indexedDB.databases()).some(row => row.name === database)) return { rows: [], done: true };
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(database);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    if (!db.objectStoreNames.contains(store)) return { rows: [], done: true };
    return await new Promise((resolve, reject) => {
      const rows = [],
        request = db
          .transaction(store)
          .objectStore(store)
          .openCursor(after === null ? undefined : IDBKeyRange.lowerBound(after, true));
      let size = 0;
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return resolve({ rows, done: true });
        rows.push([cursor.key, cursor.value]);
        size += JSON.stringify(cursor.value).length;
        if (size >= limit) return resolve({ rows, done: false });
        cursor.continue();
      };
    });
  } finally {
    db.close();
  }
}
async function pageWriteHistory({ database, store }, rows) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(store, 'readwrite'),
        target = transaction.objectStore(store);
      // Sempre um Error: executeJavaScript trata promessa rejeitada com null como sucesso, e no evento error
      // transaction.error ainda é null. A falha passaria, e a cópia ficaria marcada como pronta.
      const fail = event =>
        reject(Error(event?.target?.error?.message || transaction.error?.message || 'Gravação cancelada.'));
      transaction.oncomplete = () => resolve();
      transaction.onerror = fail;
      transaction.onabort = fail;
      for (const [key, value] of rows)
        target.add(value, key).onerror = event => {
          // Chave que já existe no endereço novo é mais recente: fica como está. Outro erro é falha de verdade.
          if (event.target.error?.name !== 'ConstraintError') return;
          event.preventDefault();
          event.stopPropagation();
        };
    });
  } finally {
    db.close();
  }
}
const call = (fn, ...args) => `(${fn})(${args.map(value => JSON.stringify(value)).join(',')})`;

// Perfil novo não tem o que copiar, e abrir o aplicativo pela primeira vez não paga por isso.
async function hasOldStorage(userData) {
  const folders = [
    path.join('Local Storage', 'leveldb'),
    path.join('IndexedDB', 'file__0.indexeddb.leveldb'),
  ];
  for (const folder of folders) {
    const entries = await fs.readdir(path.join(userData, folder)).catch(() => []);
    if (entries.length) return true;
  }
  return false;
}

async function migrateRendererStorage({ contents, session, userData, oldPage, newPage }) {
  const file = path.join(userData, marker);
  if (await fs.stat(file).catch(() => null)) return false;
  const finish = () => fs.writeFile(file, JSON.stringify({ from: 'file://' }) + '\n');
  if (!(await hasOldStorage(userData))) {
    await finish();
    return false;
  }
  await contents.loadURL(oldPage);
  const local = await contents.executeJavaScript(call(pageReadLocal)),
    batches = [];
  for (let after = null, done = false; !done; ) {
    const batch = await contents.executeJavaScript(call(pageReadHistory, history, after, batchSize));
    if (batch.rows.length) batches.push(batch.rows);
    after = batch.rows.at(-1)?.[0] ?? null;
    done = batch.done;
  }
  await contents.loadURL(newPage);
  await contents.executeJavaScript(call(pageWriteLocal, local));
  for (const rows of batches) await contents.executeJavaScript(call(pageWriteHistory, history, rows));
  session.flushStorageData();
  await finish();
  return true;
}

module.exports = { hasOldStorage, marker, migrateRendererStorage, pageWriteHistory };
