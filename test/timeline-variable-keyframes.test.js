import assert from 'node:assert/strict';
import test from 'node:test';
import { Registry } from '../src/model.js';
import { compileTimeline, timelineFromReference } from '../src/timeline.js';

const data = {
  namespace: 'm',
  var_anim: { anim_type: 'alpha', '$vf|default': 0.2, duration: 1, from: '$vf', to: 1 },
  sem_valor: { anim_type: 'alpha', duration: 1, from: '$desconhecida', to: 1 },
  cadeia: { anim_type: 'offset', '$x|default': 10, duration: 1, from: [0, 0], to: ['$x', 0], next: '@m.cadeia_b' },
  cadeia_b: { anim_type: 'offset', '$x|default': 10, duration: 1, from: ['$x', 0], to: [0, 0] },
};
const registry = new Registry();
registry.set([data]);

test('ANIM-20: from com variável mostra o valor avaliado e grava a expressão de volta', () => {
  const model = timelineFromReference('@m.var_anim', registry, data);
  assert.deepEqual(
    model.points.map(p => p.value),
    [0.2, 1],
  );
  const same = compileTimeline({ ...model, namespace: 'm', name: 'var_anim' }).definitions.var_anim;
  assert.equal(same.from, '$vf');
  assert.equal(same.to, 1);
  model.points[0].value = 0.5;
  assert.equal(compileTimeline({ ...model, namespace: 'm', name: 'var_anim' }).definitions.var_anim.from, 0.5);
});

test('ANIM-20: a variável do controle vale mais que o default da definição', () => {
  const model = timelineFromReference('@m.var_anim', registry, data, { $vf: 0.7 });
  assert.equal(model.points[0].value, 0.7);
});

test('ANIM-20: cadeia com variável entre segmentos preserva as duas pontas', () => {
  const model = timelineFromReference('@m.cadeia', registry, data);
  assert.deepEqual(model.points[1].value, [10, 0]);
  const compiled = compileTimeline({ ...model, namespace: 'm', name: 'cadeia' }, new Set(), ['cadeia', 'cadeia_b']);
  assert.deepEqual(compiled.definitions.cadeia.to, ['$x', 0]);
  assert.deepEqual(compiled.definitions.cadeia_b.from, ['$x', 0]);
});

test('ANIM-20: variável sem valor conhecido recusa com o motivo, em vez de abrir uma faixa quebrada', () => {
  assert.throws(() => timelineFromReference('@m.sem_valor', registry, data), /from usa "\$desconhecida".*editor avançado/);
});
