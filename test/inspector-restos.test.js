// Restos do Inspector (frente edicao, etapa 2): a prévia e a faixa Restrições de layout leem
// use_child_anchors pela mesma regra (INS-029), o painel de texturas reconhece variables
// escrito como objeto único (INS-031) e o valor sugerido ao adicionar propriedade (INS-023).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { layoutConstraints } from '../src/layout-constraints.js';
import { textureStateGroups, stateTextureChange } from '../src/texture-states.js';
import { suggestedPropertyValue } from '../src/property-suggestion.js';

test('use_child_anchors que não é true: prévia e faixa concordam que as âncoras não valem', () => {
  const stack = use => ({
    namespace: 'n',
    main: {
      type: 'stack_panel',
      orientation: 'vertical',
      size: [100, 100],
      use_child_anchors: use,
      controls: [{ filho: { type: 'panel', size: [20, 10], anchor_from: 'right', anchor_to: 'right' } }],
    },
  });
  for (const use of ['$sem_valor', 'false', 1]) {
    const data = stack(use),
      registry = new Registry();
    registry.set([data]);
    const scene = layout(data, 'main', registry, 300, 200, {}),
      root = scene.items.find(n => n.runtimeName === 'main'),
      child = scene.items.find(n => n.runtimeName === 'filho'),
      constraints = layoutConstraints(child);
    assert.equal(constraints.childAnchors, false, JSON.stringify(use));
    assert.deepEqual(constraints.managed, [true, true], JSON.stringify(use));
    assert.equal(child.x, root.x, 'a prévia não aplica a âncora com ' + JSON.stringify(use));
  }
  const data = stack(true),
    registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'main', registry, 300, 200, {}),
    root = scene.items.find(n => n.runtimeName === 'main'),
    child = scene.items.find(n => n.runtimeName === 'filho');
  assert.equal(layoutConstraints(child).childAnchors, true);
  assert.equal(child.x, root.x + 80, 'com true a âncora vale na horizontal');
});

test('variables como objeto único aparece no painel de texturas e grava sem virar lista', () => {
  const data = {
      namespace: 'x',
      conditional: {
        type: 'image',
        texture: '$skin',
        '$skin|default': 'textures/base',
        variables: { requires: '$compact', $skin: 'textures/small' },
      },
    },
    registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'conditional', registry, 480, 270, { $compact: true }),
    variants = textureStateGroups(scene, scene.items[0]).flatMap(group => group.rows.filter(row => row.variant));
  assert.equal(variants.length, 1);
  assert.equal(variants[0].resolved, 'textures/small');
  const change = stateTextureChange(variants[0], 'textures/changed');
  assert.deepEqual(change.properties.variables, { requires: '$compact', $skin: 'textures/changed' });
  assert.equal(data.conditional.variables.$skin, 'textures/small', 'o documento não muda antes de gravar');
});

test('Adicionar propriedade sugere o valor que o controle já usa', () => {
  const data = {
      namespace: 'n',
      main: { type: 'panel', size: [200, 100], controls: [{ caixa: { type: 'panel', alpha: 0.5 } }] },
    },
    registry = new Registry();
  registry.set([data]);
  const scene = layout(data, 'main', registry, 300, 200, {}),
    box = scene.items.find(n => n.runtimeName === 'caixa');
  assert.deepEqual(suggestedPropertyValue(box, 'size'), { value: box.sizeSpec, origin: 'current' });
  assert.notDeepEqual(suggestedPropertyValue(box, 'size').value, [100, 30]);
  assert.deepEqual(suggestedPropertyValue(box, 'alpha'), { value: 0.5, origin: 'current' });
  assert.deepEqual(suggestedPropertyValue(box, 'layer'), { value: 0, origin: 'documented' });
});
