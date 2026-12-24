import test from 'node:test';
import assert from 'node:assert/strict';
import { ownDefinitionFields } from '../src/inherited-definition.js';

// ANIM-38: gravar uma definição herdada (nome@base) não copia na filha os campos que vinham da base.
const base = { anim_type: 'alpha', duration: 1, from: 0, to: 1, easing: 'linear' };

test('ANIM-38: só o campo mudado vai para a filha', () => {
  assert.deepEqual(
    ownDefinitionFields({ anim_type: 'alpha', duration: 1, from: 0, to: 0.3, easing: 'linear' }, { to: 0.5 }, base),
    { to: 0.3 },
  );
});

test('ANIM-38: campo herdado que mudou passa a ser da filha', () => {
  assert.deepEqual(
    ownDefinitionFields({ anim_type: 'alpha', duration: 2, from: 0, to: 0.5, easing: 'in_quad' }, { to: 0.5 }, base),
    { to: 0.5, duration: 2, easing: 'in_quad' },
  );
});

test('ANIM-38: campo que a filha já escrevia continua, mesmo igual ao da base', () => {
  assert.deepEqual(
    ownDefinitionFields({ anim_type: 'alpha', duration: 1, from: 0, to: 1 }, { from: 0, to: 0.5 }, base),
    { from: 0, to: 1 },
  );
});

test('ANIM-38: vetores e objetos comparam pelo valor', () => {
  const offset = { anim_type: 'offset', from: [0, 0], to: [10, 5], duration: 1 };
  assert.deepEqual(ownDefinitionFields({ ...offset, to: [10, 5] }, {}, offset), {});
  assert.deepEqual(ownDefinitionFields({ ...offset, to: [10, 6] }, {}, offset), { to: [10, 6] });
});

test('ANIM-38: sem a base resolvida, grava a definição inteira', () => {
  const compiled = { anim_type: 'alpha', duration: 1, to: 0.3 };
  assert.equal(ownDefinitionFields(compiled, { to: 0.5 }, null), compiled);
});
