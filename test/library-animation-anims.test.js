import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceExample } from '../src/reference-book-model.js';
import { animationKinds } from '../src/ui-constants.js';
import { animationProperty } from '../src/timeline.js';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

// BIB-29 e D18: a demonstração de animação da Biblioteca liga a animação nova por `anims`, como
// a wiki mostra, e deixa a propriedade com o valor base. Só `uv` fica na propriedade, como em animationAttachmentProperties.
test('demonstração de animação da Biblioteca liga por anims e mantém a propriedade base', () => {
  for (const type of animationKinds) {
    const data = referenceExample({ category: 'animation', name: type });
    if (!data) continue;
    const control = data.main.controls[0].example,
      reference = '@' + data.namespace + '.example_motion';
    const direct = Object.entries(control).filter(([, value]) => value === reference).map(([key]) => key);
    if (animationProperty(type) === 'uv') {
      assert.deepEqual(direct, ['uv'], type);
      continue;
    }
    assert.deepEqual(direct, [], type + ': referência escrita direto na propriedade');
    assert.deepEqual(control.anims, [reference], type);
  }
});

test('demonstração de offset por anims continua mexendo o controle na prévia', () => {
  const data = referenceExample({ category: 'animation', name: 'offset' }),
    registry = new Registry();
  registry.set([data]);
  const at = time =>
    layout(data, 'main', registry, 320, 180, {}, { playback: { enabled: true, time, event: 'screen.enter' } }).items.find(
      item => item.runtimeName === 'example',
    );
  assert.notEqual(at(0).x, at(0.9).x);
});
