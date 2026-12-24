import assert from 'node:assert/strict';
import test from 'node:test';
import { browserRecovery } from '../src/browser-recovery.js';
import { PixelDocument } from '../src/pixel-document.js';
import {
  RecoveryWriter,
  draftDocument,
  draftGroups,
  legacyDrafts,
  plainDraftName,
  recoveryRows,
  unsavedStatus,
} from '../src/recovery.js';
import { unsavedWork } from '../src/unsaved-work.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Espera a condição em vez de um tempo fixo: com a máquina cheia, "N ms bastam" deixa de valer (BLD-24).
async function until(check, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await sleep(5);
  }
  return check();
}
function memoryStore({ wait = 0 } = {}) {
  return {
    drafts: new Map(),
    calls: [],
    failure: null,
    async write({ drafts = [], remove = [] }) {
      this.calls.push({ ids: drafts.map(draft => draft.id), texts: drafts.map(draft => draft.text), remove });
      if (wait) await sleep(wait);
      if (this.failure) throw Error(this.failure);
      for (const draft of drafts) this.drafts.set(draft.id, draft);
      for (const id of remove) this.drafts.delete(id);
    },
  };
}
const document = (name, text = 'novo', saved = 'base', extra = {}) => ({
  name,
  text,
  saved,
  path: null,
  get dirty() {
    return this.text !== this.saved;
  },
  ...extra,
});
function setup({ wait, interval = 30, enabled = () => true } = {}) {
  const store = memoryStore({ wait }),
    documents = [],
    states = [];
  const writer = new RecoveryWriter({
    store,
    enabled,
    interval,
    rows: () => recoveryRows(unsavedWork({ documents }), documents),
    changed: state => states.push(state.phase),
  });
  return { store, documents, states, writer };
}
const edit = (target, writer, text) => {
  target.text = text;
  writer.schedule();
};

test('recuperar duas vezes não repete o prefixo', () => {
  assert.equal(plainDraftName('recuperado_tela.json'), 'tela.json');
  assert.equal(plainDraftName(plainDraftName('recuperado_recuperado_recuperado_tela.json')), 'tela.json');
  assert.equal(plainDraftName('tela.json'), 'tela.json');
  assert.equal(plainDraftName('recuperado_'), 'recuperado_');
  assert.equal(plainDraftName(undefined), '');
});

test('a primeira edição depois de um intervalo vai para o disco sem esperar', async () => {
  const { store, documents, writer } = setup({ interval: 5000 });
  documents.push(document('a.json', 'base'));
  edit(documents[0], writer, 'um');
  await sleep(40);
  assert.deepEqual(store.calls[0].texts, ['um']);
});

test('digitação contínua não adia o rascunho e edições seguidas saem juntas', async () => {
  const { store, documents, writer } = setup({ interval: 40 });
  documents.push(document('a.json', 'base'));
  for (let key = 1; key <= 30; key++) {
    edit(documents[0], writer, 'tecla ' + key);
    await sleep(5);
  }
  const during = store.calls.length;
  assert(during >= 2, 'só gravou ' + during + ' vez durante a digitação');
  assert(during < 30, 'gravou a cada tecla');
  await writer.flush();
  assert.equal(store.drafts.values().next().value.text, 'tecla 30');
});

test('edição durante a gravação entra na gravação seguinte', async () => {
  const { store, documents, writer } = setup({ wait: 30, interval: 10 });
  documents.push(document('a.json', 'base'));
  edit(documents[0], writer, 'antes');
  await sleep(15);
  assert.equal(store.calls.length, 1);
  edit(documents[0], writer, 'durante');
  await until(() => store.calls.length >= 2 && writer.state.phase === 'saved');
  assert.deepEqual(
    store.calls.map(call => call.texts[0]),
    ['antes', 'durante'],
  );
});

test('flush só volta com o estado de agora no disco', async () => {
  const { store, documents, writer } = setup({ wait: 20 });
  documents.push(document('a.json', 'base'));
  edit(documents[0], writer, 'um');
  await sleep(5);
  documents[0].text = 'dois';
  await Promise.all([writer.flush(), writer.flush()]);
  assert.equal(store.drafts.values().next().value.text, 'dois');
  assert.equal(writer.state.phase, 'saved');
});

test('o estado só diz guardado depois do disco confirmar', async () => {
  const { documents, states, writer } = setup({ wait: 20 });
  documents.push(document('a.json', 'base'));
  edit(documents[0], writer, 'um');
  assert.equal(writer.state.phase, 'pending');
  await sleep(10);
  assert.equal(writer.state.phase, 'pending', 'disse guardado com a gravação em andamento');
  await sleep(40);
  assert.deepEqual(states, ['pending', 'saved']);
  edit(documents[0], writer, 'dois');
  assert.equal(writer.state.phase, 'pending', 'seguiu dizendo guardado com edição nova');
});

test('só grava o que mudou e apaga o que deixou de ser trabalho', async () => {
  const { store, documents, writer } = setup();
  documents.push(document('a.json'), document('b.json'));
  await writer.flush();
  await writer.flush();
  assert.equal(store.calls.length, 1);
  const [first, second] = documents;
  documents.splice(1, 1);
  first.text = 'outro';
  await writer.flush();
  assert.deepEqual(store.calls[1].ids, [first.recoveryId]);
  assert.deepEqual(store.calls[1].remove, [second.recoveryId]);
  first.saved = first.text;
  await writer.flush();
  assert.equal(store.drafts.size, 0);
  assert.equal(writer.state.phase, 'empty');
});

test('mudança de base sem mudança de texto também regrava: senão acusaria conflito falso', async () => {
  const { store, documents, writer } = setup();
  documents.push(document('a.json', 'dois', 'zero'));
  await writer.flush();
  documents[0].saved = 'um';
  await writer.flush();
  assert.equal(store.drafts.values().next().value.saved, 'um');
});

test('limpar apaga só o que esta sessão escreveu', async () => {
  const { store, documents, writer } = setup();
  store.drafts.set('de-outra-sessao', { id: 'de-outra-sessao' });
  documents.push(document('a.json'));
  await writer.flush();
  await writer.clear();
  assert.deepEqual([...store.drafts.keys()], ['de-outra-sessao']);
});

test('limpar espera a gravação em andamento e não deixa rascunho para trás', async () => {
  const { store, documents, writer } = setup({ wait: 25 });
  documents.push(document('a.json'));
  writer.schedule();
  await sleep(10);
  await writer.clear();
  assert.equal(store.drafts.size, 0);
});

test('falha ao limpar não impede fechar', async () => {
  const { store, documents, writer } = setup();
  documents.push(document('a.json'));
  await writer.flush();
  store.failure = 'sem acesso';
  await writer.clear();
});

test('falha fica visível até uma gravação dar certo', async () => {
  const { store, documents, states, writer } = setup();
  documents.push(document('a.json'));
  store.failure = 'Rascunho não guardado: o disco está cheio. Salve seus arquivos.';
  await writer.flush();
  assert.deepEqual(writer.state, { phase: 'failed', message: store.failure });
  edit(documents[0], writer, 'de novo');
  assert.equal(writer.state.phase, 'failed', 'a falha sumiu antes de gravar');
  await sleep(50);
  assert.equal(writer.state.phase, 'failed');
  store.failure = null;
  edit(documents[0], writer, 'agora vai');
  await sleep(60);
  assert.equal(writer.state.phase, 'saved');
  assert.deepEqual(states.at(-1), 'saved');
  assert.equal(store.drafts.values().next().value.text, 'agora vai');
});

test('desligada não grava, e desligar apaga o que a sessão tinha guardado', async () => {
  let on = false;
  const { store, documents, writer } = setup({ enabled: () => on });
  assert.equal(writer.state.phase, 'off');
  documents.push(document('a.json'));
  writer.schedule();
  await sleep(50);
  assert.equal(store.calls.length, 0);
  assert.equal(writer.state.phase, 'off');
  on = true;
  writer.schedule();
  await sleep(50);
  assert.equal(store.drafts.size, 1);
  assert.equal(writer.state.phase, 'saved');
  on = false;
  writer.schedule();
  await sleep(60);
  assert.equal(store.drafts.size, 0);
  assert.equal(writer.state.phase, 'off');
});

test('depois de descartar e fechar, nada mais volta para o disco', async () => {
  const { store, documents, writer } = setup();
  documents.push(document('a.json'));
  await writer.flush();
  await writer.stop();
  edit(documents[0], writer, 'tarde demais');
  await writer.flush();
  await sleep(50);
  assert.equal(store.drafts.size, 0);
});

test('rascunho restaurado passa a ser desta sessão e sai quando for salvo', async () => {
  const { store, documents, writer } = setup();
  store.drafts.set('antigo', { id: 'antigo', text: 'rascunho' });
  documents.push(document('a.json', 'rascunho', 'base', { recoveryId: 'antigo' }));
  writer.adopt('antigo');
  await writer.flush();
  assert.deepEqual([...store.drafts.keys()], ['antigo']);
  documents[0].saved = documents[0].text;
  await writer.flush();
  assert.equal(store.drafts.size, 0);
});

test('rascunho grande grava menos vezes', async () => {
  const { documents, writer } = setup({ wait: 60, interval: 10 });
  documents.push(document('a.json'));
  await writer.flush();
  assert(writer.delay >= 150, 'intervalo ficou em ' + writer.delay);
});

test('o rascunho guarda caminho, base, projeto e conjunto do documento', () => {
  const target = document('tela.json', 'novo', 'base', {
      path: 'C:\\pack\\ui\\tela.json',
      contextProject: 'C:\\pack',
    }),
    sibling = document('irmao.json', 'igual', 'igual', { formBundle: 'f' }),
    changed = document('bundle.json', 'novo', 'base', { formBundle: 'f' }),
    exercise = document('treino.json', 'novo', 'base', { training: true }),
    documents = [target, sibling, changed, exercise],
    rows = recoveryRows(unsavedWork({ documents }), documents);
  assert.deepEqual(
    rows.map(row => row.draft().name),
    ['tela.json', 'irmao.json', 'bundle.json'],
  );
  const { kind, path, text, saved, contextProject, order } = rows[0].draft();
  assert.deepEqual(
    { kind, path, text, saved, contextProject, order },
    {
      kind: 'document',
      path: 'C:\\pack\\ui\\tela.json',
      text: 'novo',
      saved: 'base',
      contextProject: 'C:\\pack',
      order: 0,
    },
  );
  assert.equal(rows[1].draft().formBundle, 'f');
  assert.equal(rows[0].id, target.recoveryId);
  assert.equal(
    recoveryRows(unsavedWork({ documents }), documents)[0].id,
    rows[0].id,
    'o id mudou entre duas gravações',
  );
});

test('o rascunho de tradução e o de textura entram na mesma gravação', () => {
  const language = {
      name: 'pt_BR.lang',
      path: 'C:\\a.lang',
      text: 'a=b',
      saved: '',
      locale: 'pt_BR',
      dirty: true,
    },
    unlinked = { ...language, path: 'C:\\b.lang', linked: false },
    model = new PixelDocument(2, 2, { name: 'Nova textura' }),
    entry = { key: 'new:a', reference: 'textures/ui/x', outputPath: 'textures/ui/y', model };
  model.begin();
  model.paint(1, 1, 0xff0000ff);
  model.commit();
  const rows = recoveryRows(unsavedWork({ languages: [language, unlinked], textures: [entry] }), []);
  assert.deepEqual(
    rows.map(row => row.draft().kind),
    ['language', 'language', 'texture'],
  );
  assert.equal(rows[0].draft().path, 'C:\\a.lang');
  assert.deepEqual([rows[1].draft().path, rows[1].draft().origin], [null, 'C:\\b.lang']);
  const draft = rows[2].draft(),
    restored = PixelDocument.fromProject(draft.project);
  assert.deepEqual(
    [draft.key, draft.reference, draft.outputPath],
    ['new:a', 'textures/ui/x', 'textures/ui/y'],
  );
  assert.deepEqual([...restored.layer.pixels], [...model.layer.pixels]);
});

test('a cópia dos pixels sai na hora da gravação: pintar depois não mexe no que foi enviado', () => {
  const model = new PixelDocument(4, 4, { name: 'x' }),
    [row] = recoveryRows(unsavedWork({ textures: [{ key: 'k', model }] }), []),
    draft = row.draft();
  model.begin();
  model.paint(2, 2, 0x00ff00ff);
  model.commit();
  assert.equal(PixelDocument.fromProject(draft.project).layer.pixels[2 * 4 + 2], 0);
});

test('status só cita o rascunho guardado e a falha fala por si', () => {
  assert.equal(unsavedStatus({ phase: 'off' }), 'Alterações não salvas');
  assert.equal(unsavedStatus({ phase: 'pending' }), 'Alterações não salvas');
  assert.equal(unsavedStatus({ phase: 'empty' }), 'Alterações não salvas');
  assert.equal(unsavedStatus({ phase: 'saved' }), 'Alterações não salvas · rascunho guardado');
  assert.equal(unsavedStatus({ phase: 'pending' }, true), 'Alterações não salvas · prévia atualizada');
  assert.equal(
    unsavedStatus({ phase: 'saved' }, true),
    'Alterações não salvas · prévia atualizada · rascunho guardado',
  );
  assert.equal(unsavedStatus({ phase: 'failed', message: 'Sem espaço.' }), 'Sem espaço.');
});

const storage = rows => ({ getItem: key => rows[key] ?? null });

test('lê os rascunhos antigos de documentos e traduções', () => {
  const { drafts, keys, broken } = legacyDrafts(
    storage({
      'bedrock-ui-recovery': JSON.stringify([
        { name: 'recuperado_recuperado_tela.json', text: 'a' },
        { name: 'form.json', text: 'b', formBundle: 'f' },
        { name: 'sem_texto.json' },
        null,
      ]),
      'bedrock-lang-recovery': JSON.stringify([
        { path: 'C:\\pack\\texts\\pt_BR.lang', text: 'a=b', saved: 'a=c', locale: 'pt_BR', readOnly: true },
        { path: 'C:\\igual.lang', text: 'x', saved: 'x', locale: 'en_US' },
      ]),
    }),
  );
  assert.deepEqual(keys, ['bedrock-ui-recovery', 'bedrock-lang-recovery']);
  assert.deepEqual(broken, []);
  assert.deepEqual(drafts, [
    { kind: 'document', name: 'tela.json', text: 'a', saved: '', order: 0 },
    { kind: 'document', name: 'form.json', text: 'b', saved: '', order: 1, formBundle: 'f' },
    {
      kind: 'language',
      name: 'pt_BR.lang',
      origin: 'C:\\pack\\texts\\pt_BR.lang',
      text: 'a=b',
      saved: 'a=c',
      locale: 'pt_BR',
    },
  ]);
});

test('rascunho antigo ilegível não é apagado', () => {
  const { drafts, keys, broken } = legacyDrafts(
    storage({ 'bedrock-ui-recovery': '[{"name"', 'bedrock-lang-recovery': '{"lista":false}' }),
  );
  assert.deepEqual(drafts, []);
  assert.deepEqual(keys, []);
  assert.deepEqual(broken, ['bedrock-ui-recovery', 'bedrock-lang-recovery']);
  assert.deepEqual(legacyDrafts(storage({})), { drafts: [], keys: [], broken: [] });
});

test('projeto de formulário aparece como um item só', () => {
  const groups = draftGroups([
    { id: 'a' },
    { id: 'b', formBundle: 'f' },
    { id: 'c' },
    { id: 'd', formBundle: 'f' },
  ]);
  assert.deepEqual(
    groups.map(group => group.map(draft => draft.id)),
    [['a'], ['b', 'd'], ['c']],
  );
});

test('o rascunho volta ligado ao arquivo enquanto ele existir', () => {
  const draft = {
    name: 'tela.json',
    text: 'novo',
    saved: 'base',
    path: 'C:\\tela.json',
    linked: true,
    readOnly: true,
    identity: { sha256: 'x' },
    formBundle: 'f',
  };
  assert.deepEqual(draftDocument(draft), {
    value: {
      name: 'tela.json',
      text: 'novo',
      path: 'C:\\tela.json',
      readOnly: true,
      identity: { sha256: 'x' },
      formBundle: 'f',
    },
    saved: 'base',
    recoveredPath: null,
  });
});

test('sem ligação com o arquivo, o caminho vira sugestão e o rascunho conta como alterado', () => {
  const draft = { name: 'tela.json', text: 'novo', saved: 'novo', path: 'C:\\tela.json', linked: false },
    busy = draftDocument(draft);
  assert.deepEqual([busy.value.path, busy.recoveredPath, busy.saved], [null, 'C:\\tela.json', '']);
  const gone = draftDocument({ ...draft, path: null, origin: 'C:\\sumiu.json' });
  assert.deepEqual([gone.value.path, gone.recoveredPath, gone.saved], [null, 'C:\\sumiu.json', '']);
  const none = draftDocument({ name: 'x.json', text: 'novo', path: null, origin: null, linked: false });
  assert.deepEqual([none.value.path, none.recoveredPath], [null, null]);
});

function indexedMemory() {
  const rows = new Map();
  return {
    rows,
    all: async () => [...rows.values()],
    get: async key => rows.get(key),
    put: async (key, value) => void rows.set(key, value),
    delete: async key => void rows.delete(key),
  };
}

test('no navegador os rascunhos respondem aos mesmos pedidos, sem ligar arquivo', async () => {
  const store = indexedMemory(),
    recovery = browserRecovery(store);
  await recovery({
    action: 'write',
    drafts: [
      {
        id: 'a',
        kind: 'document',
        name: 'a.json',
        path: 'browser://1/a.json',
        text: 'x',
        saved: 'y',
        order: 1,
      },
      {
        id: 'b',
        kind: 'document',
        name: 'b.json',
        path: null,
        origin: null,
        text: 'x',
        saved: 'y',
        order: 0,
      },
    ],
  });
  const { drafts } = await recovery({ action: 'list' });
  assert.deepEqual(
    drafts.map(row => [row.id, row.path, row.origin, row.disk]),
    [
      ['b', null, null, 'none'],
      ['a', null, 'browser://1/a.json', 'none'],
    ],
  );
  const restored = await recovery({ action: 'restore', id: 'a' });
  assert.deepEqual(
    [restored.path, restored.origin, restored.linked, restored.text],
    [null, 'browser://1/a.json', false, 'x'],
  );
  await recovery({ action: 'remove', ids: ['a'] });
  await recovery({ action: 'write', remove: ['b'] });
  assert.equal(store.rows.size, 0);
  await assert.rejects(recovery({ action: 'restore', id: 'a' }), /Rascunho não encontrado/);
  assert.throws(() => recovery({ action: 'constructor' }), /Pedido de recuperação inválido/);
});

test('no navegador, migrar duas vezes não duplica e a falha explica o que fazer', async () => {
  const store = indexedMemory(),
    recovery = browserRecovery(store),
    drafts = [{ kind: 'document', name: 'a.json', text: 'x', saved: '' }];
  await recovery({ action: 'import', drafts });
  await recovery({ action: 'import', drafts });
  assert.equal(store.rows.size, 1);
  store.put = async () => {
    throw Error('QuotaExceededError');
  };
  await assert.rejects(recovery({ action: 'write', drafts: [{ id: 'b' }] }), {
    message: 'Rascunho não guardado: o navegador recusou a gravação. Salve seus arquivos.',
  });
});
