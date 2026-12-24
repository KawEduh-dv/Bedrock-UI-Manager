// Rascunhos em userData/recovery: um arquivo por rascunho, trocado de uma vez só. Uma
// queda no meio da escrita deixa a versão anterior inteira, e cada arquivo guarda o
// caminho de origem, o nome, o texto e a hora para o rascunho voltar ao lugar certo.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const kinds = new Set(['document', 'language', 'texture']),
  validId = /^[\w-]{1,100}$/,
  busyWaits = [20, 40, 80, 160, 320, 640];

// Pixels vão em base64 para o rascunho continuar sendo um único arquivo.
function encode(draft) {
  return JSON.stringify(draft, function (key, value) {
    const raw = this[key];
    return ArrayBuffer.isView(raw)
      ? { $bytes: Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength).toString('base64') }
      : value;
  });
}
function decode(text) {
  return JSON.parse(text, (_key, value) =>
    typeof value?.$bytes === 'string' ? new Uint8Array(Buffer.from(value.$bytes, 'base64')) : value,
  );
}
// O Windows recusa por um instante enquanto antivírus ou indexador seguram o arquivo.
async function whileBusy(work) {
  for (const wait of busyWaits)
    try {
      return await work();
    } catch (error) {
      if (error.code !== 'EPERM' && error.code !== 'EBUSY') throw error;
      await new Promise(resolve => setTimeout(resolve, wait));
    }
  return work();
}
async function replaceFile(file, text) {
  const temporary = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    const handle = await fs.open(temporary, 'wx');
    try {
      await handle.writeFile(text);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await whileBusy(() => fs.rename(temporary, file));
  } finally {
    await fs.rm(temporary, { force: true, maxRetries: 3 }).catch(() => {});
  }
}
function plainFailure(error) {
  const reason =
    error.code === 'ENOSPC'
      ? 'o disco está cheio'
      : ['EACCES', 'EPERM', 'EROFS'].includes(error.code)
        ? 'sem permissão para gravar na pasta de rascunhos'
        : 'não foi possível gravar na pasta de rascunhos';
  return Object.assign(Error('Rascunho não guardado: ' + reason + '. Salve seus arquivos.'), {
    code: error.code,
  });
}
const validDraft = (draft, id) =>
  draft?.id === id &&
  kinds.has(draft.kind) &&
  typeof draft.time === 'string' &&
  (draft.kind === 'texture' ? !!draft.project : typeof draft.text === 'string');

class RecoveryStore {
  constructor(root) {
    this.root = root;
    this.damagedFolder = path.join(root, 'damaged');
    this.lines = new Map();
  }
  file(id) {
    if (typeof id !== 'string' || !validId.test(id)) throw Error('Rascunho inválido.');
    return path.join(this.root, id + '.json');
  }
  // Pedidos do mesmo rascunho em fila: a remoção nunca passa na frente da gravação.
  async inLine(id, work) {
    const previous = this.lines.get(id) || Promise.resolve(),
      task = previous.catch(() => {}).then(work);
    this.lines.set(id, task);
    try {
      return await task;
    } finally {
      if (this.lines.get(id) === task) this.lines.delete(id);
    }
  }
  write(draft) {
    const file = this.file(draft?.id);
    if (!kinds.has(draft.kind)) throw Error('Rascunho inválido.');
    return this.inLine(draft.id, async () => {
      const time = new Date().toISOString();
      try {
        await fs.mkdir(this.root, { recursive: true });
        await replaceFile(file, encode({ ...draft, version: 1, time }));
      } catch (error) {
        throw plainFailure(error);
      }
      return time;
    });
  }
  remove(id) {
    const file = this.file(id);
    return this.inLine(id, () => fs.rm(file, { force: true, maxRetries: 3 }));
  }
  async read(id) {
    const draft = decode(await whileBusy(() => fs.readFile(this.file(id), 'utf8')));
    if (!validDraft(draft, id)) throw SyntaxError('Rascunho danificado.');
    return draft;
  }
  // O arquivo danificado sai da lista, mas não é apagado: pode ter conserto manual.
  async setAside(name) {
    await fs.mkdir(this.damagedFolder, { recursive: true });
    await fs.rename(path.join(this.root, name), path.join(this.damagedFolder, name));
  }
  async names() {
    try {
      return await fs.readdir(this.root);
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw Error('a pasta de rascunhos não pôde ser aberta.');
    }
  }
  async list() {
    const drafts = [],
      damaged = [];
    for (const name of await this.names()) {
      if (!name.endsWith('.json')) continue;
      try {
        drafts.push(await this.read(name.slice(0, -'.json'.length)));
      } catch (error) {
        if (!(error instanceof SyntaxError)) continue;
        await this.setAside(name).catch(() => {});
        damaged.push(name);
      }
    }
    drafts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.time.localeCompare(b.time));
    return { drafts, damaged };
  }
  // Sobra de escrita interrompida: o rascunho inteiro continua no arquivo final. Roda ao
  // abrir o app, que não pode deixar de abrir por causa da pasta de rascunhos.
  async sweep() {
    const names = await this.names().catch(() => []);
    for (const name of names)
      if (name.endsWith('.tmp')) await fs.rm(path.join(this.root, name), { force: true }).catch(() => {});
  }
}

// Pedidos do renderer. O acesso a arquivos segue a regra do resto do app: um caminho só
// fica ligado ao rascunho se foi autorizado na sessão que o escreveu.
class RecoveryService {
  constructor({ store, allowed, project, inspect, link, readOnly, folder }) {
    this.store = store;
    this.allowed = allowed;
    this.project = project;
    this.inspect = inspect;
    this.link = link;
    this.readOnly = readOnly;
    this.folder = folder;
  }
  handle({ action, ...request } = {}) {
    if (!['write', 'list', 'restore', 'remove', 'import'].includes(action))
      throw Error('Pedido de recuperação inválido.');
    return this[action](request);
  }
  trusted(draft) {
    const linked = !!draft.path && this.allowed(draft.path);
    return {
      ...draft,
      path: linked ? draft.path : null,
      origin: draft.origin ?? (linked ? null : (draft.path ?? null)),
      contextProject: this.project(draft.contextProject) ? draft.contextProject : null,
    };
  }
  async write({ drafts = [], remove = [] }) {
    for (const draft of drafts) await this.store.write(this.trusted(draft));
    for (const id of remove) await this.store.remove(id);
    return true;
  }
  async remove({ ids = [] }) {
    for (const id of ids) await this.store.remove(id);
    return true;
  }
  // Rascunhos antigos vêm do navegador do app, sem autorização de arquivo: o caminho
  // fica só como sugestão. O id sai do conteúdo para migrar duas vezes não duplicar.
  async import({ drafts = [] }) {
    for (const draft of drafts) {
      const id =
        'legacy-' + crypto.createHash('sha256').update(JSON.stringify(draft)).digest('hex').slice(0, 32);
      await this.store.write({ ...draft, id, path: null });
    }
    return true;
  }
  async disk(draft) {
    if (!draft.path) return { state: 'none' };
    let identity;
    try {
      identity = await this.inspect(draft.path);
    } catch {
      return { state: 'missing' };
    }
    const state =
      identity.text === draft.text ? 'identical' : identity.text === draft.saved ? 'same' : 'changed';
    return { state, identity };
  }
  async list() {
    const { drafts, damaged } = await this.store.list(),
      rows = [];
    for (const draft of drafts) {
      const { state } = await this.disk(draft);
      // O disco já tem esse texto: a queda veio depois de salvar e não há nada a oferecer.
      if (state === 'identical' && !draft.formBundle) {
        await this.store.remove(draft.id).catch(() => {});
        continue;
      }
      const { id, kind, name, path: file, origin, time, order, formBundle, locale } = draft;
      rows.push({ id, kind, name, path: file, origin, time, order, formBundle, locale, disk: state });
    }
    return { drafts: rows, damaged: damaged.length, damagedFolder: this.store.damagedFolder };
  }
  // link: false quando outra aba alterada já está nesse arquivo: o caminho fica só como sugestão.
  async restore({ id, link = true }) {
    const draft = await this.store.read(id),
      { state, identity } = await this.disk(draft),
      linked = !!identity && link;
    if (linked) this.link(draft.path, draft.saved ?? identity.text);
    return {
      ...draft,
      disk: state,
      linked,
      identity,
      readOnly: linked && this.readOnly(draft.path),
      projectFolder: draft.contextProject ? await this.folder(draft.contextProject).catch(() => null) : null,
    };
  }
}
module.exports = { RecoveryStore, RecoveryService };
