// Rascunhos de recuperação do lado da janela: o que guardar, quando guardar e como devolver.
// A gravação em si fica com o processo principal (recovery-store.cjs) ou, no navegador,
// com o IndexedDB (browser-recovery.js). Quem pede é sempre o mesmo RecoveryWriter.
import { recoveryDocuments } from './unsaved-work.js';

const legacyDocuments = 'bedrock-ui-recovery',
  legacyLanguages = 'bedrock-lang-recovery',
  legacyPrefix = 'recuperado_';

// O nome de um rascunho é o do arquivo. A marca de recuperado é estado, nunca parte do nome.
export function plainDraftName(name) {
  let value = String(name ?? '');
  while (value.startsWith(legacyPrefix) && value.length > legacyPrefix.length)
    value = value.slice(legacyPrefix.length);
  return value;
}

const documentRow = (document, order) => ({
  id: (document.recoveryId ??= crypto.randomUUID()),
  version: [
    document.text,
    document.saved,
    document.path,
    document.name,
    document.recoveredPath,
    document.contextProject,
    document.formBundle,
  ],
  draft: () => ({
    kind: 'document',
    name: document.name,
    path: document.path ?? null,
    origin: document.recoveredPath ?? null,
    text: document.text,
    saved: document.saved,
    order,
    contextProject: document.contextProject ?? null,
    ...(document.formBundle ? { formBundle: document.formBundle } : {}),
  }),
});
const languageRow = language => ({
  id: (language.recoveryId ??= crypto.randomUUID()),
  version: [language.text, language.saved, language.path, language.linked],
  draft: () => ({
    kind: 'language',
    name: language.name,
    path: language.linked === false ? null : (language.path ?? null),
    origin: language.linked === false ? (language.path ?? null) : null,
    text: language.text,
    saved: language.saved,
    locale: language.locale,
  }),
});
const textureRow = entry => ({
  id: (entry.recoveryId ??= crypto.randomUUID()),
  version: [entry.model.revision, entry.reference, entry.outputPath],
  draft: () => ({
    kind: 'texture',
    name: entry.model.name,
    key: entry.key,
    reference: entry.reference,
    outputPath: entry.outputPath,
    project: entry.model.project({ binary: true }),
  }),
});
// Tudo o que unsavedWork diz que se perde e que tem conteúdo próprio para guardar.
export function recoveryRows(work, documents) {
  return [
    ...recoveryDocuments(work, documents).map(document => documentRow(document, documents.indexOf(document))),
    ...work.languages.map(languageRow),
    ...work.textures.map(textureRow),
  ];
}

const sameVersion = (a, b) => !!a && a.length === b.length && a.every((value, index) => value === b[index]);

// Guarda no disco o estado atual. A primeira edição depois de um intervalo sai na hora; as
// seguintes saem juntas a cada intervalo, sem depender de a pessoa parar de digitar. Enquanto
// uma gravação corre, as edições esperam e a próxima leva o estado mais novo.
export class RecoveryWriter {
  constructor({ store, rows, enabled = () => true, changed = () => {}, interval = 300 }) {
    this.store = store;
    this.rows = rows;
    this.enabled = enabled;
    this.changed = changed;
    this.interval = interval;
    this.delay = interval;
    this.written = new Map();
    this.state = { phase: enabled() ? 'empty' : 'off' };
    this.lastRun = -Infinity;
    this.timer = null;
    this.running = null;
    this.again = false;
    this.stopped = false;
  }
  setState(state) {
    const previous = this.state;
    this.state = state;
    if (previous.phase !== state.phase || previous.message !== state.message) this.changed(state, previous);
  }
  // Rascunho que já está no disco e passa a ser desta sessão, como o restaurado de uma queda.
  adopt(id) {
    this.written.set(id, null);
  }
  schedule() {
    if (this.stopped) return;
    if (!this.enabled() && !this.written.size) {
      this.setState({ phase: 'off' });
      return;
    }
    if (this.state.phase !== 'failed') this.setState({ phase: 'pending' });
    if (this.running || this.timer !== null) {
      this.again = true;
      return;
    }
    this.timer = setTimeout(
      () => {
        this.timer = null;
        this.start();
      },
      Math.max(0, this.lastRun + this.delay - performance.now()),
    );
  }
  start() {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.run().finally(() => {
      this.running = null;
      if (!this.again) return;
      this.again = false;
      this.schedule();
    });
    return this.running;
  }
  async run() {
    const started = performance.now();
    try {
      const on = this.enabled(),
        rows = on ? this.rows() : [],
        present = new Set(rows.map(row => row.id)),
        remove = [...this.written.keys()].filter(id => !present.has(id)),
        pending = rows.filter(row => !sameVersion(this.written.get(row.id), row.version));
      if (pending.length || remove.length) {
        await this.store.write({ drafts: pending.map(row => ({ id: row.id, ...row.draft() })), remove });
        for (const id of remove) this.written.delete(id);
        for (const row of pending) this.written.set(row.id, row.version);
      }
      this.setState({ phase: this.again ? 'pending' : !on ? 'off' : rows.length ? 'saved' : 'empty' });
    } catch (error) {
      this.setState({ phase: 'failed', message: error.message });
    } finally {
      this.lastRun = performance.now();
      // Rascunho grande grava menos vezes: o disco não fica ocupado o tempo todo.
      this.delay = Math.min(10000, Math.max(this.interval, (this.lastRun - started) * 3));
    }
  }
  cancelTimer() {
    clearTimeout(this.timer);
    this.timer = null;
  }
  async settled() {
    this.cancelTimer();
    this.again = false;
    while (this.running) await this.running;
  }
  // Volta só depois que o estado de agora estiver no disco.
  async flush() {
    if (this.stopped) return;
    await this.settled();
    await (this.running ?? this.start());
  }
  // Apaga o que esta sessão escreveu. Rascunho de outra sessão que a pessoa deixou para
  // decidir depois não é desta sessão e continua guardado.
  async clear() {
    await this.settled();
    const remove = [...this.written.keys()];
    this.written.clear();
    this.setState({ phase: this.enabled() ? 'empty' : 'off' });
    // Se a remoção falhar, o rascunho só volta a ser oferecido: não impede fechar.
    if (remove.length) await this.store.write({ drafts: [], remove }).catch(() => {});
  }
  // A janela vai fechar descartando: nada mais volta para o disco.
  stop() {
    this.stopped = true;
    return this.clear();
  }
}

export function unsavedStatus(state, typed = false) {
  if (state.phase === 'failed') return state.message;
  return (
    'Alterações não salvas' +
    (typed ? ' · prévia atualizada' : '') +
    (state.phase === 'saved' ? ' · rascunho guardado' : '')
  );
}

// Rascunhos do formato antigo. Só a leitura mora aqui: quem apaga as chaves é quem confirma
// que eles chegaram ao disco.
export function legacyDrafts(storage) {
  const keys = [],
    broken = [];
  const rows = key => {
    const stored = storage.getItem(key);
    if (stored === null || stored === undefined) return [];
    try {
      const value = JSON.parse(stored);
      if (!Array.isArray(value)) throw TypeError('Lista esperada.');
      keys.push(key);
      return value;
    } catch {
      broken.push(key);
      return [];
    }
  };
  const drafts = [];
  for (const [order, row] of rows(legacyDocuments).entries())
    if (typeof row?.text === 'string')
      drafts.push({
        kind: 'document',
        name: plainDraftName(row.name) || 'sem_titulo.json',
        text: row.text,
        saved: '',
        order,
        ...(row.formBundle ? { formBundle: row.formBundle } : {}),
      });
  for (const row of rows(legacyLanguages))
    if (typeof row?.text === 'string' && row.text !== row.saved)
      drafts.push({
        kind: 'language',
        name: String(row.path || row.locale + '.lang')
          .replaceAll('\\', '/')
          .split('/')
          .at(-1),
        origin: row.path ?? null,
        text: row.text,
        saved: typeof row.saved === 'string' ? row.saved : '',
        locale: row.locale,
      });
  return { drafts, keys, broken };
}

// Um projeto de formulário só reabre inteiro: aparece e volta como um item só.
export function draftGroups(drafts) {
  const groups = new Map();
  for (const draft of drafts) {
    const key = draft.formBundle || draft.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(draft);
  }
  return [...groups.values()];
}

// Como o rascunho volta como documento: ligado ao arquivo de origem ou, sem ele, com o
// caminho como sugestão ao salvar. Sem arquivo no disco, ele sempre conta como alterado.
export function draftDocument(draft) {
  const linked = !!draft.linked;
  return {
    value: {
      name: draft.name,
      text: draft.text,
      path: linked ? draft.path : null,
      readOnly: linked && !!draft.readOnly,
      identity: linked ? draft.identity : undefined,
      formBundle: draft.formBundle,
    },
    saved: linked ? (draft.saved ?? '') : '',
    recoveredPath: linked ? null : (draft.path ?? draft.origin ?? null),
  };
}
