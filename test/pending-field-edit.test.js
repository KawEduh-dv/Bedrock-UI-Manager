import assert from 'node:assert/strict';
import test from 'node:test';
import { PendingFieldEdit, parseFieldJSON } from '../src/pending-field-edit.js';

// Campo mínimo com a mesma ordem de eventos do navegador: change antes de perder o foco.
function fixture({ commit = () => {}, tagName = 'INPUT', type = 'text', hasFocusEvents = true } = {}) {
  const page = { activeElement: null };
  const events = { changed: 0 };
  const tracker = new PendingFieldEdit({
    context: () => 'documento',
    changed: () => events.changed++,
  });
  const field = {
    tagName,
    type,
    value: '10',
    isConnected: true,
    ownerDocument: page,
    onchange: commit,
    fired: 0,
    blur() {
      page.activeElement = null;
      if (hasFocusEvents && this.value !== this.lastConfirmed) this.fire();
    },
    fire() {
      this.fired++;
      this.lastConfirmed = this.value;
      tracker.confirmStarted(this);
      this.onchange?.();
      tracker.confirmFinished(this);
    },
    dispatchEvent() {
      this.fire();
    },
  };
  const focus = () => {
    page.activeElement = field;
    field.lastConfirmed = field.value;
    tracker.focused(field);
  };
  const type_ = text => {
    field.value = text;
    tracker.edited(field);
  };
  return { tracker, field, focus, type: type_, events, page };
}

test('digitar deixa o campo pendente e devolver o valor limpa', () => {
  const { tracker, focus, type } = fixture();
  focus();
  assert.equal(tracker.pending, false);
  type('33');
  assert.equal(tracker.pending, true);
  assert.equal(tracker.context, 'documento');
  type('10');
  assert.equal(tracker.pending, false);
});

test('change do navegador confirma e avisa quem acompanha', () => {
  const { tracker, field, focus, type, events } = fixture();
  focus();
  type('33');
  const before = events.changed;
  field.fire();
  assert.equal(tracker.pending, false);
  assert.equal(events.changed, before + 1);
});

test('commit tira o foco e o navegador confirma uma única vez', () => {
  const commits = [],
    { tracker, field, focus, type } = fixture({ commit: () => commits.push(field.value) });
  focus();
  type('33');
  assert.equal(tracker.commit(), true);
  assert.deepEqual(commits, ['33']);
  assert.equal(field.fired, 1);
  assert.equal(tracker.pending, false);
});

test('sem foco na página a confirmação acontece do mesmo jeito', () => {
  const commits = [],
    { tracker, field, focus, type } = fixture({
      hasFocusEvents: false,
      commit: () => commits.push(field.value),
    });
  focus();
  type('33');
  assert.equal(tracker.commit(), true);
  assert.deepEqual(commits, ['33']);
});

test('valor recusado segue pendente e commit devolve false', () => {
  let tracker;
  const context = fixture({ commit: () => tracker.reject() });
  tracker = context.tracker;
  context.focus();
  context.type('abc');
  assert.equal(tracker.commit(), false);
  assert.equal(tracker.pending, true);
  // Redesenhar não repete o aviso nem a pergunta do dono do campo.
  context.page.activeElement = context.field;
  assert.equal(tracker.commit(), false);
  assert.equal(context.field.fired, 1);
  assert.equal(tracker.pending, true);
  // Quem pede para salvar tenta de novo e o dono do campo mostra o erro outra vez.
  assert.equal(tracker.commit({ explicit: true }), false);
  assert.equal(context.field.fired, 2);
  // A pessoa corrige e o campo confirma.
  context.field.onchange = () => {};
  context.type('12');
  assert.equal(tracker.commit(), true);
  assert.equal(tracker.pending, false);
});

test('digitar de novo depois de recusado volta a valer para o redesenho', () => {
  let tracker;
  const context = fixture({ commit: () => tracker.reject() });
  tracker = context.tracker;
  context.focus();
  context.type('abc');
  assert.equal(tracker.commit(), false);
  context.field.onchange = () => {};
  context.type('12');
  assert.equal(tracker.commit(), true);
  assert.equal(tracker.pending, false);
});

test('desistir do valor tira de pendente sem chamar o dono do campo', () => {
  let tracker;
  const context = fixture({ commit: () => tracker.reject() });
  tracker = context.tracker;
  context.focus();
  context.type('abc');
  assert.equal(tracker.commit(), false);
  const { fired } = context.field,
    { changed } = context.events;
  tracker.discard();
  assert.equal(tracker.pending, false);
  assert.equal(tracker.commit({ explicit: true }), true);
  assert.equal(context.field.fired, fired);
  assert.equal(context.events.changed, changed + 1);
  tracker.discard();
  assert.equal(context.events.changed, changed + 1, 'desistir sem nada pendente avisou à toa');
});

test('render no meio da confirmação não confirma de novo', () => {
  let tracker, nested;
  const context = fixture({
    commit: () => {
      nested = tracker.commit();
    },
  });
  tracker = context.tracker;
  context.focus();
  context.type('33');
  assert.equal(tracker.commit(), true);
  assert.equal(nested, true);
  assert.equal(context.field.fired, 1);
});

test('campo que saiu da tela não fica pendente', () => {
  const { tracker, field, focus, type } = fixture();
  focus();
  type('33');
  field.isConnected = false;
  assert.equal(tracker.pending, false);
  assert.equal(tracker.field, null);
  assert.equal(tracker.commit(), true);
  assert.equal(field.fired, 0);
});

test('só conta campo de texto que confirma em change', () => {
  const search = fixture({ commit: null });
  search.focus();
  search.type('offset');
  assert.equal(search.tracker.pending, false);
  const check = fixture({ type: 'checkbox' });
  check.focus();
  check.type('on');
  assert.equal(check.tracker.pending, false);
  const area = fixture({ tagName: 'TEXTAREA', type: 'textarea' });
  area.focus();
  area.type('novo');
  assert.equal(area.tracker.pending, true);
  const outside = fixture();
  outside.tracker.accepts = () => false;
  outside.focus();
  outside.type('33');
  assert.equal(outside.tracker.pending, false);
});

test('campo com botão Aplicar só aplica quando a pessoa pede para salvar', () => {
  const applied = [],
    { tracker, field, focus, type } = fixture({ tagName: 'TEXTAREA', type: 'textarea', commit: null });
  field.confirmEdit = () => applied.push(field.value);
  focus();
  type('novo');
  assert.equal(tracker.pending, true);
  // Perder o foco não confirma: o texto segue pendente.
  field.fire();
  assert.equal(tracker.pending, true);
  assert.equal(tracker.commit(), false);
  assert.deepEqual(applied, []);
  assert.equal(tracker.commit({ explicit: true }), true);
  assert.deepEqual(applied, ['novo']);
  assert.equal(tracker.pending, false);
});

test('campo com botão Aplicar pode recusar o valor', () => {
  const { tracker, field, focus, type } = fixture({ tagName: 'TEXTAREA', type: 'textarea', commit: null });
  field.confirmEdit = () => tracker.reject();
  focus();
  type('novo');
  assert.equal(tracker.commit({ explicit: true }), false);
  assert.equal(tracker.pending, true);
});

test('Aplicar do próprio campo tira o valor de pendente com o campo ainda na tela', () => {
  const applied = [],
    { tracker, field, focus, type } = fixture({ tagName: 'TEXTAREA', type: 'textarea', commit: null });
  field.confirmEdit = () => applied.push(field.value);
  focus();
  type('novo');
  assert.equal(tracker.confirm(field), true);
  assert.deepEqual(applied, ['novo']);
  assert.equal(tracker.pending, false);
  // Sem nada digitado, o botão aplica o que está no campo, como sempre fez.
  assert.equal(tracker.confirm(field), true);
  assert.deepEqual(applied, ['novo', 'novo']);
  // O texto aplicado virou a base: voltar ao de antes é uma edição nova.
  type('10');
  assert.equal(tracker.pending, true);
});

test('Aplicar recusado segue pendente', () => {
  const { tracker, field, focus, type } = fixture({ tagName: 'TEXTAREA', type: 'textarea', commit: null });
  field.confirmEdit = () => tracker.reject();
  focus();
  type('novo');
  assert.equal(tracker.confirm(field), false);
  assert.equal(tracker.pending, true);
});

test('erro ao aplicar segue pendente e chega a quem pediu', () => {
  const { tracker, field, focus, type } = fixture({ tagName: 'TEXTAREA', type: 'textarea', commit: null });
  field.confirmEdit = () => {
    throw Error('falhou');
  };
  focus();
  type('novo');
  assert.throws(() => tracker.commit({ explicit: true }), /falhou/);
  assert.equal(tracker.pending, true);
  assert.equal(tracker.confirming, null);
});

test('valor recusado segue comparado ao de antes quando o campo recupera o foco', () => {
  let tracker;
  const context = fixture({ commit: () => tracker.reject() });
  tracker = context.tracker;
  context.focus();
  context.type('abc');
  assert.equal(tracker.commit(), false);
  // Salvar devolve o foco ao campo: o valor recusado não pode virar a base.
  tracker.focused(context.field);
  context.type('abcd');
  context.type('abc');
  assert.equal(tracker.pending, true);
  context.type('10');
  assert.equal(tracker.pending, false);
});

test('valor confirmado vira a base do campo que continua na tela', () => {
  const { tracker, field, focus, type } = fixture();
  focus();
  type('33');
  field.fire();
  assert.equal(tracker.pending, false);
  type('10');
  assert.equal(tracker.pending, true);
  type('33');
  assert.equal(tracker.pending, false);
});

test('JSON inválido no campo vira mensagem em português', () => {
  assert.deepEqual(parseFieldJSON('[1, 2]'), [1, 2]);
  assert.throws(() => parseFieldJSON('{ alpha: '), /não é um JSON válido/);
});

test('arraste numérico sem foco conta até o change', () => {
  const { tracker, field, type } = fixture();
  type('11');
  assert.equal(tracker.pending, true);
  field.fire();
  assert.equal(tracker.pending, false);
});

// INS-020: Esc no campo desfaz a digitação e devolve a prévia ao documento.
test('Esc devolve o texto de antes do foco, avisa a prévia e deixa de contar como pendente', () => {
  const { tracker, field, focus, type } = fixture(),
    fired = [];
  focus();
  type('33');
  field.dispatchEvent = event => {
    fired.push(event.type);
    tracker.edited(field);
  };
  assert.equal(tracker.revert(field), true);
  assert.equal(field.value, '10');
  assert.deepEqual(fired, ['input']);
  assert.equal(tracker.pending, false);
  assert.equal(tracker.revert(field), false, 'Sem nada digitado, Esc segue para o resto do app');
});
