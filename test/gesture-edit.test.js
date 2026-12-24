import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { dragRect, shiftedDimension } from '../src/drag.js';
import { localPropertiesPatch } from '../src/local-property.js';
import { flowResizeAllocation } from '../src/geometry.js';
import { positionPatch } from '../src/inspection.js';
import { alignedOffsets, assertAlignmentKeepsValues } from '../src/alignment-plan.js';
import { detachFlowPatch, flowContext } from '../src/flow-edit.js';
import { captureControls, pasteControls } from '../src/control-transfer.js';
import { reparentGeometry } from '../src/reparent-geometry.js';
import { prepareGroup, prepareUngroup } from '../src/operations.js';
import {
  allowsAutomaticRatio,
  axisKind,
  constrainGesture,
  gestureLockMessage,
  gestureLocks,
  gestureProperties,
  hasLocks,
  nodeAsDefinition,
  selectionLocks,
  sizeWithAxis,
} from '../src/gesture-edit.js';

const topLeft = { anchor_from: 'top_left', anchor_to: 'top_left' };
const animations = {
  mv: { anim_type: 'offset', from: [10, 10], to: [100, 10], duration: 1, easing: 'linear' },
  sz: { anim_type: 'size', from: [80, 40], to: [120, 60], duration: 1 },
};
const sceneOf = doc => {
  const registry = new Registry();
  registry.set([doc.data]);
  return layout(doc.data, 'main', registry, 320, 180);
};
const named = (scene, name) => scene.items.find(n => n.runtimeName === name);
// Mesmo caminho do canvas: retângulo do arraste, trava de eixo, propriedades e gravação.
function gesture(control, { dx = 0, dy = 0, handle = null } = {}) {
  const doc = new Document({
      name: 'g.json',
      text: JSON.stringify({ namespace: 'b', ...animations, main: { type: 'panel', size: [320, 180], controls: [{ t: control }] } }, null, 2),
    }),
    before = doc.text,
    item = named(sceneOf(doc), 't'),
    limited = constrainGesture(item, dragRect(item, dx, dy, handle), gestureLocks(item)),
    properties = gestureProperties(item, limited.rect, handle);
  if (Object.keys(properties).length) doc.editMany(localPropertiesPatch(doc, item, properties));
  const after = named(sceneOf(doc), 't');
  return { item, limited, properties, doc, before, after, raw: doc.data.main.controls[0].t };
}
const assertPreviewMatchesFile = ({ limited, after }) =>
  assert.deepEqual([after.x, after.y, after.w, after.h], [limited.rect.x, limited.rect.y, limited.rect.w, limited.rect.h]);

test('tipos de valor por eixo seguem as formas usadas nos samples', () => {
  for (const value of [10, -2.5]) assert.equal(axisKind(value), 'number');
  for (const value of ['10px', '50%', '100% - 2px', '100%c + 4px', '100%cm', '100%sm - 3px', '56.25%x', '173.91%y', '50%+1px', '50%y + 50% + 3px'])
    assert.equal(axisKind(value), 'relative', value);
  for (const value of ['default', 'fill']) assert.equal(axisKind(value), 'keyword');
  for (const value of ['$x', '#x', '@b.mv', '(10 + 40)', '100% + $x', null, {}, Infinity])
    assert.equal(axisKind(value), 'dynamic', String(value));
});

test('somar pixels aceita vários termos e mantém a unidade', () => {
  // Mesmo formato das setas: a forma com espaços continua com espaços (DES-33).
  assert.equal(shiftedDimension('100% - 15px - 30px', -20), '100% - 65px');
  assert.equal(shiftedDimension('100%c + 2px', 3), '100%c + 5px');
  assert.equal(shiftedDimension('100% - 5px', 5), '100%');
  assert.equal(shiftedDimension('10px', 5), '15px');
  assert.equal(shiftedDimension('10', 5), 15);
  assert.equal(shiftedDimension('50% + 3px', 7), '50% + 10px');
  assert.equal(shiftedDimension('50%+3px', 7), '50%+10px');
});

test('mover grava só o eixo com deslocamento', () => {
  const base = { type: 'panel', size: [60, 30], offset: [40, '10px'], ...topLeft },
    across = gesture(base, { dx: 10 });
  assert.deepEqual(across.raw.offset, [50, '10px']);
  assert.deepEqual(Object.keys(across.properties), ['offset']);
  assertPreviewMatchesFile(across);
  const down = gesture(base, { dy: 5 });
  assert.deepEqual(down.raw.offset, [40, '15px']);
  assertPreviewMatchesFile(down);
});

test('redimensionar sem mexer na posição não escreve offset', () => {
  const result = gesture({ type: 'panel', size: [60, 30], offset: [40, 40], ...topLeft }, { dx: 10, handle: 'e' });
  assert.deepEqual(result.properties, { size: [70, 30] });
  assertPreviewMatchesFile(result);
});

test('gesto que volta ao ponto de partida não grava nada', () => {
  const result = gesture({ type: 'panel', size: [60, 30], offset: [40, 40], ...topLeft });
  assert.deepEqual(result.properties, {});
  assert.equal(result.doc.text, result.before);
});

const lockedMoves = [
  ['variável no eixo X', { $x: 50, offset: ['$x', 10] }, { dx: 10 }, ['$x', 10]],
  ['expressão no eixo X', { offset: ['(10 + 40)', 10] }, { dx: 10 }, ['(10 + 40)', 10]],
  ['dado do jogo no eixo X', { offset: ['#x', 10] }, { dx: 10 }, ['#x', 10]],
  ['variável no eixo Y', { $y: 50, offset: [10, '$y'] }, { dy: 10 }, [10, '$y']],
  ['vetor inteiro em variável', { $off: [50, 10], offset: '$off' }, { dx: 10, dy: 10 }, '$off'],
  ['vínculo direto de animação', { offset: '@b.mv' }, { dx: 30, dy: 15 }, '@b.mv'],
];
for (const [title, values, drag, expected] of lockedMoves)
  test('mover bloqueia ' + title + ' sem trocar por número', () => {
    const result = gesture({ type: 'panel', size: [60, 30], ...topLeft, ...values }, drag);
    assert.deepEqual(result.raw.offset, expected);
    assert.equal(result.doc.text, result.before);
    assert(result.limited.blocked);
    assertPreviewMatchesFile(result);
  });

test('eixo livre segue arrastável quando o outro depende de variável', () => {
  const result = gesture({ type: 'panel', $x: 50, size: [60, 30], offset: ['$x', 10], ...topLeft }, { dx: 10, dy: 7 });
  assert.deepEqual(result.raw.offset, ['$x', 17]);
  assert.equal(result.limited.blocked.value, '$x');
  assertPreviewMatchesFile(result);
});

test('alça com offset dinâmico só escreve size quando a posição não muda', () => {
  const result = gesture({ type: 'image', texture: 'textures/ui/white_background', size: [80, 40], offset: '@b.mv', ...topLeft }, { dx: 30, handle: 'e' });
  assert.equal(result.raw.offset, '@b.mv');
  assert.deepEqual(result.raw.size, [110, 40]);
  assert.equal(result.limited.blocked, null);
  assertPreviewMatchesFile(result);
});

test('alça que precisaria mover um eixo dinâmico fica travada nesse eixo', () => {
  const left = gesture({ type: 'panel', size: [80, 40], offset: ['$x', 10], $x: 20, ...topLeft }, { dx: -10, handle: 'w' });
  assert.deepEqual(left.raw.size, [80, 40]);
  assert.deepEqual(left.raw.offset, ['$x', 10]);
  assert.equal(left.limited.blocked.property, 'offset');
  const centered = gesture({ type: 'panel', size: [80, 40], offset: ['$x', 10], $x: 20 }, { dx: 10, handle: 'e' });
  assert.equal(centered.doc.text, centered.before);
  assertPreviewMatchesFile(centered);
});

const lockedSizes = [
  ['vínculo de animação', { size: '@b.sz' }, { dx: 30, handle: 'e' }, '@b.sz'],
  ['variável no vetor', { $s: [90, 40], size: '$s' }, { dx: 30, dy: 10, handle: 'se' }, '$s'],
  ['variável no eixo mexido', { $w: 90, size: ['$w', 40] }, { dx: 30, handle: 'e' }, ['$w', 40]],
  ['expressão no eixo mexido', { size: ['(10 * 2)', 40] }, { dx: 30, handle: 'e' }, ['(10 * 2)', 40]],
];
for (const [title, values, drag, expected] of lockedSizes)
  test('redimensionar bloqueia ' + title, () => {
    const result = gesture({ type: 'panel', offset: [10, 10], ...topLeft, ...values }, drag);
    assert.deepEqual(result.raw.size, expected);
    assert.equal(result.doc.text, result.before);
    assert.equal(result.limited.blocked.property, 'size');
    assertPreviewMatchesFile(result);
  });

const freeSizes = [
  ['fill no outro eixo', { size: ['50%', 'fill'] }, { dx: 20, handle: 'e' }, ['50% + 20px', 'fill']],
  ['default no outro eixo', { size: ['100% - 15px - 30px', 'default'] }, { dx: -20, handle: 'e' }, ['100% - 65px', 'default']],
  ['variável no outro eixo', { $w: 90, size: ['$w', 40] }, { dy: 20, handle: 's' }, ['$w', 60]],
  ['expressão no outro eixo', { size: [30, '(10 * 2)'] }, { dx: 5, handle: 'e' }, [35, '(10 * 2)']],
  ['fill no eixo mexido vira pixels', { size: ['fill', 'default'] }, { dy: 0, dx: -20, handle: 'e' }, [300, 'default']],
];
for (const [title, values, drag, expected] of freeSizes)
  test('redimensionar preserva ' + title, () => {
    const result = gesture({ type: 'panel', offset: [0, 10], ...topLeft, ...values }, drag);
    assert.deepEqual(result.raw.size, expected);
    assert.deepEqual(Object.keys(result.properties), ['size']);
    assertPreviewMatchesFile(result);
  });

test('size ausente usa o padrão do tipo no eixo que não mudou', () => {
  const panel = gesture({ type: 'panel', offset: [0, 0], ...topLeft }, { dx: -20, handle: 'e' });
  assert.deepEqual(panel.raw.size, ['100% - 20px', '100%']);
  assertPreviewMatchesFile(panel);
});

test('offset ausente nasce com o deslocamento feito', () => {
  const result = gesture({ type: 'panel', size: [60, 30], ...topLeft }, { dx: 10 });
  assert.deepEqual(result.raw.offset, [10, 0]);
});

test('offset herdado dinâmico trava a instância, sem criar literal por cima', () => {
  const doc = new Document({
      text: JSON.stringify({
        namespace: 'h',
        base: { type: 'panel', size: [10, 10], offset: '$pos', '$pos|default': [5, 5] },
        main: { type: 'panel', size: [100, 100], controls: [{ 'filho@h.base': {} }] },
      }),
    }),
    item = named(sceneOf(doc), 'filho');
  assert.deepEqual(gestureLocks(item).offset, ['$pos', '$pos']);
  assert.throws(() => gestureProperties(item, { ...item, x: item.x + 5 }), /variável/);
});

test('seleção múltipla trava o eixo de qualquer alvo', () => {
  const locks = selectionLocks([{ raw: { offset: [1, 2] } }, { raw: { offset: ['$x', 2] } }, { raw: { offset: [1, '#y'] } }]);
  assert.deepEqual(locks.offset, ['$x', '#y']);
  assert.equal(hasLocks(locks), true);
  assert.equal(hasLocks(selectionLocks([{ raw: { offset: [1, 2] } }])), false);
  const limited = constrainGesture({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 7, w: 10, h: 10 }, { offset: ['$x', null], size: [null, null] });
  assert.deepEqual(limited.rect, { x: 0, y: 7, w: 10, h: 10 });
});

test('explicação diz de onde o valor vem e o que fazer', () => {
  assert.match(gestureLockMessage('offset', '@b.mv'), /^A posição vem de uma animação .* keyframes .* · @b\.mv$/);
  assert.match(gestureLockMessage('offset', '$x'), /variável .* · \$x$/);
  assert.match(gestureLockMessage('size', '#largura'), /^O tamanho vem de um dado do jogo/);
  assert.match(gestureLockMessage('size', '(1 + 2)'), /expressão/);
});

test('Posição X usa o valor escrito no arquivo, não o valor animado', () => {
  const doc = new Document({ text: JSON.stringify({ namespace: 'b', ...animations, main: { type: 'panel', size: [320, 180], controls: [{ t: { type: 'panel', size: [80, 40], offset: '@b.mv', ...topLeft } }] } }) }),
    item = named(sceneOf(doc), 't');
  assert.throws(() => positionPatch(item, {}, 0, 200), /animação/);
  assert.deepEqual(positionPatch({ x: 20, y: 30, raw: { offset: ['$x', 5] }, value: { offset: [20, 5] } }, {}, 1, 40).offset, ['$x', 15]);
  assert.throws(() => positionPatch({ x: 20, y: 30, raw: { offset: ['$x', 5] }, value: { offset: [20, 5] } }, {}, 0, 40), /variável/);
});

test('campo de largura muda um eixo e mantém o outro como foi escrito', () => {
  const node = { raw: { size: ['50%', '$h'] }, value: { size: [100, 40] } };
  assert.deepEqual(sizeWithAxis(node, 0, 120), [120, '$h']);
  assert.throws(() => sizeWithAxis(node, 1, 120), /variável/);
});

test('reserva de espaço no stack mantém o eixo cruzado escrito no arquivo', () => {
  const data = {
      namespace: 'flow',
      $h: 20,
      root: {
        type: 'stack_panel',
        orientation: 'horizontal',
        size: [200, 100],
        controls: [{ content: { type: 'panel', $w: 80, size: ['100%c', '$w'], controls: [{ image: { type: 'image', size: [30, 20] } }] } }],
      },
    },
    registry = new Registry();
  registry.set([data]);
  const image = named(layout(data, 'root', registry, 200, 100), 'image');
  assert.deepEqual(flowResizeAllocation(image).size, [30, '$w']);
});

test('alinhar pede confirmação quando mudaria um eixo dinâmico', () => {
  const node = { x: 10, y: 10, w: 20, h: 20, raw: { offset: ['$x', 0] }, value: { offset: [10, 0] }, parent: { x: 0, y: 0, w: 100, h: 100 } },
    other = { ...node, x: 40, raw: { offset: [40, 0] }, value: { offset: [40, 0] } },
    rows = alignedOffsets([node, other], { action: 'right' });
  assert.equal(rows.find(row => row.node === node).replacesExpression, true);
  const vertical = alignedOffsets([{ ...node, y: 30 }, other], { action: 'top' });
  assert.deepEqual(vertical[0].values.offset, ['$x', -20]);
  assert.equal(vertical[0].replacesExpression, false);
});

test('agrupar e desagrupar recusam valor dinâmico com explicação', () => {
  const doc = new Document({
      text: JSON.stringify({ namespace: 'g', main: { type: 'panel', controls: [{ a: { type: 'panel', offset: ['$x', 0], $x: 1 } }, { b: { type: 'panel', controls: [{ c: { size: '$s' } }] } }] } }),
    }),
    parent = { value: { type: 'panel' }, x: 0, y: 0, w: 100, h: 100 },
    a = { name: 'a', parent, path: ['main', 'controls', 0, 'a'], x: 0, y: 0, w: 1, h: 1, raw: doc.data.main.controls[0].a },
    b = { name: 'b', parent, path: ['main', 'controls', 1, 'b'], x: 0, y: 0, w: 1, h: 1, raw: doc.data.main.controls[1].b };
  assert.throws(() => prepareGroup(doc, [a, b]), /número fixo.*a: \$x/);
  const kid = { name: 'c', path: [...b.path, 'controls', 0, 'c'], raw: { size: '$s' }, x: 0, y: 0, w: 1, h: 1 };
  assert.throws(() => prepareUngroup(doc, { ...b, kids: [kid] }), /número fixo.*c: \$s/);
});

test('alinhar recusa com explicação antes de gravar, em qualquer modo de edição', () => {
  const node = { x: 10, y: 10, w: 20, h: 20, raw: { offset: ['$x', 0] }, value: { offset: [10, 0] }, parent: { x: 0, y: 0, w: 100, h: 100 } },
    other = { ...node, x: 40, raw: { offset: [40, 0] }, value: { offset: [40, 0] } };
  assert.throws(() => assertAlignmentKeepsValues(alignedOffsets([node, other], { action: 'right' })), /variável.*\$x/);
  const whole = { ...node, raw: { offset: '@b.mv' }, value: { offset: [10, 0] } };
  assert.throws(() => assertAlignmentKeepsValues(alignedOffsets([whole, other], { action: 'right' })), /animação.*@b\.mv/);
  assert.doesNotThrow(() => assertAlignmentKeepsValues(alignedOffsets([{ ...node, y: 30 }, other], { action: 'top' })));
});

const stackDocument = child =>
  new Document({
    name: 'pilha.json',
    text: JSON.stringify({
      namespace: 'b',
      ...animations,
      main: {
        type: 'panel',
        size: [320, 180],
        controls: [
          {
            pilha: {
              type: 'stack_panel',
              orientation: 'vertical',
              size: [200, 100],
              anchor_from: 'top_left',
              anchor_to: 'top_left',
              controls: [{ a: { type: 'panel', size: [50, 20] } }, { t: { type: 'panel', ...child } }],
            },
          },
        ],
      },
    }),
  });
const detached = doc => Object.values(doc.data.main.controls.at(-1))[0];
function detach(child) {
  const doc = stackDocument(child),
    item = named(sceneOf(doc), 't');
  doc.editMany(detachFlowPatch(doc, flowContext(item), item).patches);
  return { doc, item, value: detached(doc), scene: sceneOf(doc) };
}

for (const [title, child, expected] of [
  ['vetor em variável', { $s: [60, 30], size: '$s' }, '$s'],
  ['um eixo em variável', { $w: 60, size: ['$w', 30] }, ['$w', 30]],
  ['eixo em expressão', { size: ['(30 * 2)', 30] }, ['(30 * 2)', 30]],
])
  test('desanexar mantém tamanho dinâmico: ' + title, () => {
    const result = detach(child);
    assert.deepEqual(result.value.size, expected);
    const after = named(result.scene, 't');
    assert.deepEqual([after.x, after.y, after.w, after.h], [result.item.x, result.item.y, result.item.w, result.item.h]);
  });

test('desanexar converte só o eixo fixo do tamanho', () => {
  const mixed = detach({ $w: 60, size: ['$w', '50%'] }).value.size;
  assert.equal(mixed[0], '$w');
  assert.notEqual(mixed[1], '$h');
  assert.deepEqual(detach({ size: [60, 30] }).value.size, [60, 30]);
});

for (const [title, child, wanted] of [
  ['animação', { size: [60, 30], offset: '@b.mv' }, /animação.*@b\.mv/],
  ['variável', { $x: 5, size: [60, 30], offset: ['$x', 0] }, /variável.*\$x/],
  ['expressão', { size: [60, 30], offset: [0, '(1 + 2)'] }, /expressão/],
])
  test('desanexar recusa posição dinâmica sem mexer no arquivo: ' + title, () => {
    const doc = stackDocument(child),
      before = doc.text,
      item = named(sceneOf(doc), 't');
    assert.throws(() => detachFlowPatch(doc, flowContext(item), item), wanted);
    assert.equal(doc.text, before);
  });

test('troca de pai usa o tamanho herdado como foi escrito', () => {
  const parent = { x: 0, y: 0, w: 320, h: 180, value: { type: 'panel' }, kids: [] },
    node = { raw: { size: '$s' }, value: { size: [60, 30] }, x: 0, y: 0, w: 60, h: 30, parent };
  assert.equal(reparentGeometry(node, parent).size, '$s');
});

function paste(values, parentType = 'panel', options) {
  const { $nome = 't', ...own } = values,
    doc = new Document({
      name: 'c.json',
      text: JSON.stringify({
        namespace: 'b',
        ...animations,
        base: { type: 'panel', size: '$tam', '$tam|default': [40, 20] },
        main: {
          type: parentType,
          size: [320, 180],
          controls: [{ [$nome]: { ...($nome === 't' ? { type: 'panel' } : {}), ...own } }],
        },
      }),
    }),
    registry = new Registry();
  registry.set([doc.data]);
  const scene = layout(doc.data, 'main', registry, 320, 180),
    payload = captureControls(doc, [scene.items.find(n => n.depth === 1)], registry),
    result = pasteControls(doc, scene.items.find(n => n.depth === 0), payload, registry, options);
  doc.editMany(result.patches);
  return { result, value: Object.values(doc.data.main.controls.at(-1))[0], doc };
}

test('colar preservando a aparência mantém a geometria dinâmica declarada', () => {
  for (const [values, property, expected] of [
    [{ size: [60, 30], offset: '@b.mv' }, 'offset', '@b.mv'],
    [{ $s: [60, 30], size: '$s' }, 'size', '$s'],
    [{ $x: 5, size: [60, 30], offset: ['$x', 4] }, 'offset', ['$x', 4]],
  ]) {
    const { result, value } = paste(values);
    assert.deepEqual(value[property], expected);
    assert.equal(value.anchor_from, undefined, 'o controle mudou de âncora sem poder mudar de posição');
    assert.equal(result.keptGeometry.length, 1);
    assert.match(result.keptGeometry[0], /^t: /);
  }
});

test('colar mantém a geometria dinâmica herdada, sem escrever número por cima', () => {
  const { value, result } = paste({ $nome: 'filho@b.base' });
  assert.equal(value.size, undefined);
  assert.equal(value.offset, undefined);
  assert.deepEqual(result.keptGeometry, ['filho: $tam']);
});

test('colar com geometria fixa continua convertendo para pixels locais', () => {
  const { value, result } = paste({ size: ['50%', 30], offset: [4, 4] });
  assert.deepEqual(value.size, [160, 30]);
  assert.equal(value.anchor_from, 'top_left');
  assert.deepEqual(result.keptGeometry, []);
});

test('colar em stack panel não troca posição dinâmica por zero', () => {
  assert.equal(paste({ size: [60, 30], offset: '@b.mv' }, 'stack_panel').value.offset, '@b.mv');
  assert.deepEqual(paste({ size: [60, 30], offset: [4, 4] }, 'stack_panel').value.offset, [0, 0]);
});

const bound = target => ({ bindings: [{ binding_name: '#origem', binding_name_override: target }] });

test('binding que escreve em #offset trava a posição e a prévia fica igual ao arquivo', () => {
  const result = gesture({ type: 'panel', size: [60, 30], offset: [10, 10], ...topLeft, ...bound('#offset') }, { dx: 20 });
  assert.equal(result.doc.text, result.before);
  assert.deepEqual(result.limited.blocked, { property: 'offset', value: '#offset' });
  assert.match(gestureLockMessage('offset', '#offset'), /dado do jogo/);
  assertPreviewMatchesFile(result);
});

test('binding que escreve em #size trava só o tamanho', () => {
  const control = { type: 'panel', size: [60, 30], offset: [10, 10], ...topLeft, ...bound('#size') },
    resized = gesture(control, { dx: 20, handle: 'e' }),
    moved = gesture(control, { dx: 20 });
  assert.equal(resized.doc.text, resized.before);
  assert.deepEqual(resized.limited.blocked, { property: 'size', value: '#size' });
  assert.deepEqual(moved.raw.offset, [30, 10]);
});

test('alvo do binding segue a mesma regra do motor', () => {
  const target = bindings => gestureLocks({ raw: { offset: [1, 2] }, value: { offset: [1, 2], bindings } }).offset;
  assert.deepEqual(target([{ binding_name: '#offset' }]), ['#offset', '#offset']);
  assert.deepEqual(target([{ binding_name: '#x', target_property_name: '#offset' }]), ['#offset', '#offset']);
  assert.deepEqual(target([{ binding_name: '#offset', binding_name_override: '#outro' }]), [null, null]);
  assert.deepEqual(target([{ binding_name: '#x', binding_name_override: '#visible' }]), [null, null]);
});

test('modo definição: o gesto parte do que está escrito na definição, não da instância', () => {
  const node = { x: 30, y: 30, w: 40, h: 20, raw: { offset: [30, 30], size: [40, 20] }, value: { offset: [30, 30], anchor_to: 'top_left' } },
    moved = { ...node, x: 40 };
  const dynamic = nodeAsDefinition(node, { offset: ['$x', 10] });
  assert.deepEqual(gestureLocks(dynamic).offset, ['$x', null]);
  assert.equal(constrainGesture(dynamic, moved, gestureLocks(dynamic)).blocked.value, '$x');
  assert.throws(() => gestureProperties(dynamic, moved), /variável/);
  assert.deepEqual(gestureProperties(nodeAsDefinition(node, { offset: [5, 10] }), moved).offset, [15, 10]);
  assert.deepEqual(gestureLocks(nodeAsDefinition(node, { size: '$s' })).size, ['$s', '$s']);
  assert.deepEqual(gestureProperties(nodeAsDefinition(node, { type: 'panel' }), moved).offset, [40, 30]);
  assert.equal(nodeAsDefinition(node, undefined), node);
});

test('trava automática de proporção só vale com os dois eixos em pixels fixos', () => {
  const allowed = size => {
    const node = { raw: { size }, value: {} };
    return allowsAutomaticRatio(node, gestureLocks(node));
  };
  assert.equal(allowed([40, 20]), true);
  assert.equal(allowed(['40px', 20]), true);
  for (const size of [['50%', 'fill'], ['100% - 45px', 'default'], [40, '100%c'], ['$w', 20], '$tam', undefined])
    assert.equal(allowed(size), false, JSON.stringify(size));
  const offset = { raw: { size: [40, 20], offset: '$pos' }, value: {} };
  assert.equal(allowsAutomaticRatio(offset, gestureLocks(offset)), false);
  assert.equal(allowsAutomaticRatio({ raw: {}, value: {}, sizeSpec: [40, 20] }, gestureLocks({ raw: {} })), true);
});
