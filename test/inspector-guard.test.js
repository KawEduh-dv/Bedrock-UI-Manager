import test from 'node:test';
import assert from 'node:assert/strict';
import { InspectorGuard } from '../src/inspector-guard.js';

function panel() {
  const field = { matches: selector => selector.includes('input[type=text]') };
  const button = { matches: () => false };
  const root = { contains: element => element === field || element === button };
  const state = { active: field, rebuilds: 0 };
  const guard = new InspectorGuard({
    root: () => root,
    active: () => state.active,
    rebuild: () => {
      if (!guard.holds()) state.rebuilds++;
    },
  });
  return { guard, state, field, button };
}

test('evento externo não reconstrói com alguém digitando', () => {
  const { guard, state } = panel();
  guard.external(() => assert.equal(guard.holds(), true));
  assert.equal(guard.stale, true);
  assert.equal(state.rebuilds, 0);
});

test('o que a pessoa pede reconstrói na hora, mesmo com o campo em foco', () => {
  const { guard } = panel();
  assert.equal(guard.holds(), false);
});

test('evento externo reconstrói normalmente fora de um campo de texto', () => {
  const { guard, state, button } = panel();
  state.active = button;
  guard.external(() => assert.equal(guard.holds(), false));
  state.active = { matches: () => true };
  guard.external(() => assert.equal(guard.holds(), false), 'campo fora do Inspector');
  state.active = null;
  guard.external(() => assert.equal(guard.holds(), false));
});

test('soltar o campo traz a reconstrução que ficou esperando, uma vez', () => {
  const { guard, state } = panel();
  guard.external(() => guard.holds());
  guard.flush();
  assert.equal(state.rebuilds, 0, 'o campo ainda está em foco');
  state.active = null;
  guard.flush();
  assert.equal(state.rebuilds, 1);
  guard.flush();
  assert.equal(state.rebuilds, 1);
});

test('ir para outro campo do Inspector segue esperando', () => {
  const { guard, state, field } = panel();
  guard.external(() => guard.holds());
  state.active = { ...field };
  state.active = field;
  guard.flush();
  assert.equal(state.rebuilds, 0);
});

test('uma reconstrução pedida pela pessoa cancela a pendente', () => {
  const { guard, state } = panel();
  guard.external(() => guard.holds());
  guard.holds();
  state.active = null;
  guard.flush();
  assert.equal(state.rebuilds, 0);
});

test('erro dentro do evento externo não deixa a guarda presa', () => {
  const { guard } = panel();
  assert.throws(() =>
    guard.external(() => {
      throw Error('falhou');
    }),
  );
  assert.equal(guard.holds(), false);
});
