import assert from 'node:assert/strict';
import test from 'node:test';
import {
  documentUnsaved,
  recoveryDocuments,
  unsavedSummary,
  unsavedTitle,
  unsavedWork,
  unsavedWorkSync,
} from '../src/unsaved-work.js';

const document = (name, values = {}) => ({ name, dirty: false, ...values });
const draft = name => ({ model: { name } });

test('sem nada alterado não há trabalho a perder', () => {
  const work = unsavedWork({ documents: [document('a.json')], languages: [{ name: 'pt_BR.lang', dirty: false }] });
  assert.equal(work.any, false);
  assert.deepEqual(work.documents, []);
  assert.deepEqual(work.languages, []);
});

test('cada fonte sozinha conta como trabalho a perder', () => {
  const sources = {
    documents: [document('a.json', { dirty: true })],
    languages: [{ name: 'pt_BR.lang', dirty: true }],
    textures: [draft('Nova textura')],
    nudge: true,
    inspector: true,
  };
  for (const [key, value] of Object.entries(sources))
    assert.equal(unsavedWork({ [key]: value }).any, true, key + ' deveria contar');
});

test('exercício da Central de Aprendizado é descartável, exemplo não', () => {
  const training = document('treino.json', { dirty: true, training: true }),
    example = document('exemplo.json', { dirty: true });
  assert.equal(documentUnsaved(training), false);
  assert.equal(documentUnsaved(example), true);
  assert.deepEqual(unsavedWork({ documents: [training, example] }).documents, [example]);
});

test('projeto de formulário vai inteiro para a recuperação', () => {
  const changed = document('server_form.json', { dirty: true, formBundle: 'a' }),
    sibling = document('menu.json', { formBundle: 'a' }),
    other = document('outro.json', { formBundle: 'b' }),
    alone = document('solto.json'),
    training = document('treino.json', { dirty: true, training: true, formBundle: 'c' }),
    trainingSibling = document('treino2.json', { formBundle: 'c' });
  const all = [changed, sibling, other, alone, training, trainingSibling];
  assert.deepEqual(recoveryDocuments(unsavedWork({ documents: all }), all), [changed, sibling]);
});

test('resumo diz o que está em jogo e usa a tradução', () => {
  const work = unsavedWork({
    documents: [document('a.json', { dirty: true }), document('b.json', { dirty: true })],
    languages: [{ name: 'pt_BR.lang', dirty: true }],
    textures: [draft('Nova textura')],
    inspector: true,
  });
  assert.deepEqual(unsavedSummary(work).split('\n'), [
    'Arquivos: a.json, b.json',
    'Traduções: pt_BR.lang',
    'Texturas: Nova textura',
    'Inspector: há um valor digitado que ainda não foi aplicado.',
  ]);
  assert.match(unsavedSummary(work, text => text.toUpperCase()), /^ARQUIVOS: a\.json, b\.json/);
  assert.equal(unsavedSummary(unsavedWork()), '');
});

test('título mostra o ponto só com trabalho a perder', () => {
  const active = document('tela.json', { dirty: true }),
    other = document('outro.json', { dirty: true }),
    clean = document('limpo.json');
  assert.equal(unsavedTitle(unsavedWork({ documents: [clean] }), clean), 'Bedrock UI Manager');
  assert.equal(
    unsavedTitle(unsavedWork({ documents: [other, active] }), active),
    '● tela.json — Bedrock UI Manager',
  );
  assert.equal(
    unsavedTitle(unsavedWork({ documents: [clean, other] }), clean),
    '● outro.json — Bedrock UI Manager',
  );
  assert.equal(
    unsavedTitle(unsavedWork({ documents: [clean], textures: [draft('Nova textura')] }), clean),
    '● Nova textura — Bedrock UI Manager',
  );
  assert.equal(unsavedTitle(unsavedWork({ inspector: true }), clean), '● limpo.json — Bedrock UI Manager');
  assert.equal(unsavedTitle(unsavedWork({ inspector: true }), undefined), '● Bedrock UI Manager');
});

test('sincronização repassa só o que mudou', () => {
  const state = { documents: [document('a.json')], inspector: false },
    calls = { publish: [], tabs: 0, title: [] },
    sync = unsavedWorkSync({
      read: () => unsavedWork(state),
      active: () => state.documents[0],
      publish: value => calls.publish.push(value),
      tabs: () => calls.tabs++,
      title: text => calls.title.push(text),
    });
  assert.equal(sync().any, false);
  sync();
  assert.deepEqual(calls.publish, [false]);
  assert.equal(calls.tabs, 1);
  assert.equal(calls.title.length, 1);
  state.documents[0].dirty = true;
  assert.equal(sync().any, true);
  sync();
  assert.deepEqual(calls.publish, [false, true]);
  assert.equal(calls.tabs, 2);
  assert.deepEqual(calls.title.at(-1), '● a.json — Bedrock UI Manager');
  // O campo pendente não desenha ponto na aba: só o documento desenha.
  state.documents[0].dirty = false;
  state.inspector = true;
  sync();
  assert.deepEqual(calls.publish, [false, true]);
  assert.equal(calls.tabs, 3);
  state.inspector = false;
  sync();
  assert.deepEqual(calls.publish, [false, true, false]);
  assert.equal(calls.tabs, 3);
});
