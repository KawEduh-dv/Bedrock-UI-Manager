import test from 'node:test';
import assert from 'node:assert/strict';
import { Document, Registry } from '../src/model.js';
import { layout } from '../src/layout.js';
import { captureControls, cutControls, pasteControls } from '../src/control-transfer.js';
import { dropZone, moveDestination, planControlMove, relocatedValue } from '../src/tree-drag.js';

// Cena da auditoria (s20-hier.mjs e s32-misc.mjs): três imagens soltas e um grupo com um filho.
const img = (name, x, y, w, h, extra = {}) => ({
  [name]: {
    type: 'image',
    texture: 'textures/ui/Black',
    size: [w, h],
    offset: [x, y],
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    ...extra,
  },
});
const fixture = () => ({
  namespace: 'h',
  main: {
    type: 'panel',
    size: [480, 270],
    controls: [
      img('a', 20, 20, 80, 60),
      img('b', 60, 40, 80, 60),
      img('c', 100, 60, 80, 60),
      {
        grp: {
          type: 'panel',
          size: [140, 100],
          offset: [240, 120],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          controls: [img('d', 10, 10, 50, 40)],
        },
      },
    ],
  },
});
const open = data => new Document({ text: JSON.stringify(data, null, 2), name: 'h.json' });
const scene = document => {
  const registry = new Registry();
  registry.set([document.data]);
  return layout(document.data, 'main', registry, 480, 270);
};
const named = (s, name) => s.items.find(n => n.name === name);
const box = n => ({ x: n.x, y: n.y, w: n.w, h: n.h });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// O mesmo caminho do app: destino, geometria convertida e um único editMany.
function move(document, fromName, toName, zone) {
  const before = scene(document),
    node = named(before, fromName),
    destination = moveDestination(node.path, named(before, toName).path, zone),
    parent = before.items.find(n => same(n.path, destination.parent)),
    sameParent = same(destination.parent, node.path.slice(0, -3)),
    plan = planControlMove(
      document.data,
      node.path,
      destination,
      sameParent ? undefined : relocatedValue(node, parent),
    );
  document.editMany(plan.patches);
  return { before: box(node), plan, after: scene(document) };
}

test('arrastar para dentro de outro pai mantém x, y, largura e altura na cena', () => {
  const document = open(fixture()),
    { before, plan, after } = move(document, 'a', 'grp', 'inside'),
    moved = named(after, 'a');
  assert.deepEqual(plan.path, ['main', 'controls', 2, 'grp', 'controls', 1, 'a']);
  assert.equal(moved.parent.name, 'grp');
  assert.deepEqual(box(moved), before);
  assert.deepEqual(document.data.main.controls[2].grp.controls[1].a.offset, [-220, -100]);
  assert.deepEqual(
    document.data.main.controls.map(e => Object.keys(e)[0]),
    ['b', 'c', 'grp'],
  );
});

test('tirar um filho do grupo e soltar antes de um irmão do grupo mantém a posição', () => {
  const document = open(fixture()),
    { before, plan, after } = move(document, 'd', 'b', 'before');
  assert.deepEqual(plan.path, ['main', 'controls', 1, 'd']);
  assert.deepEqual(box(named(after, 'd')), before);
  assert.deepEqual(document.data.main.controls[1].d.offset, [250, 130]);
  assert.deepEqual(document.data.main.controls[4].grp.controls, []);
});

test('mesma lista: só a ordem muda e a geometria escrita fica igual', () => {
  const document = open(fixture()),
    { before, plan, after } = move(document, 'a', 'c', 'after');
  assert.deepEqual(plan.path, ['main', 'controls', 2, 'a']);
  assert.deepEqual(
    document.data.main.controls.map(e => Object.keys(e)[0]),
    ['b', 'c', 'a', 'grp'],
  );
  assert.deepEqual(document.data.main.controls[2].a.offset, [20, 20]);
  assert.deepEqual(box(named(after, 'a')), before);
  assert.equal(planControlMove(document.data, plan.path, { parent: ['main'], index: 3 }).changed, false);
});

test('tamanho em porcentagem vira pixels só no eixo em que o novo pai mede diferente', () => {
  const data = fixture();
  data.main.controls[0] = img('a', 20, 20, '50%', 60);
  const document = open(data),
    { before, after } = move(document, 'a', 'grp', 'inside');
  assert.deepEqual(document.data.main.controls[2].grp.controls[1].a.size, [240, 60]);
  assert.deepEqual(box(named(after, 'a')), before);
});

test('posição dinâmica recusa a troca de pai, e soltar no próprio descendente é recusado', () => {
  const data = fixture();
  data.main.controls[0] = img('a', '$x', 20, 80, 60, { $x: 20 });
  const s = scene(open(data));
  assert.throws(() => relocatedValue(named(s, 'a'), named(s, 'grp')), /variável/);
  assert.throws(
    () => moveDestination(named(s, 'grp').path, named(s, 'd').path, 'inside'),
    /dentro dele mesmo/,
  );
  assert.throws(() => moveDestination(['main'], named(s, 'a').path, 'before'), /raiz/);
});

test('zona de soltura: quartos de cima e de baixo, meio só em contêiner', () => {
  assert.equal(dropZone({ top: 100, height: 20 }, 102, true), 'before');
  assert.equal(dropZone({ top: 100, height: 20 }, 110, true), 'inside');
  assert.equal(dropZone({ top: 100, height: 20 }, 118, true), 'after');
  assert.equal(dropZone({ top: 100, height: 20 }, 109, false), 'before');
  assert.equal(dropZone({ top: 100, height: 20 }, 111, false), 'after');
});

// Ctrl+X em a (20,20) e Ctrl+V em grp devolvia a em outro lugar (s32-misc.mjs).
test('recortar e colar com Preservar aparência deixa o controle no mesmo lugar da tela', () => {
  const document = open(fixture()),
    registry = new Registry(),
    view = () => {
      registry.set([document.data]);
      return layout(document.data, 'main', registry, 480, 270);
    };
  const a = named(view(), 'a'),
    payload = captureControls(document, [a], registry);
  payload.cut = true;
  document.editMany(cutControls(document, [a]));
  const result = pasteControls(document, named(view(), 'grp'), payload, registry, { geometry: 'visual' });
  document.editMany(result.patches);
  const pasted = named(view(), 'a');
  assert.equal(pasted.parent.name, 'grp');
  assert.deepEqual([pasted.x, pasted.y, pasted.w, pasted.h], [20, 20, 80, 60]);
});

test('copiar e colar com Preservar aparência anda 10 px a partir do lugar do original', () => {
  const document = open(fixture()),
    registry = new Registry(),
    view = () => {
      registry.set([document.data]);
      return layout(document.data, 'main', registry, 480, 270);
    };
  const payload = captureControls(document, [named(view(), 'b')], registry),
    result = pasteControls(document, named(view(), 'grp'), payload, registry, { geometry: 'visual' });
  document.editMany(result.patches);
  const pasted = view().items.filter(n => n.runtimeName?.startsWith('b') || n.name.startsWith('b')).at(-1);
  assert.equal(pasted.parent.name, 'grp');
  assert.deepEqual([pasted.x, pasted.y], [70, 50]);
});
