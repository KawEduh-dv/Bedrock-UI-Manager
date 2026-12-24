import test from 'node:test';
import assert from 'node:assert/strict';
import { dimension, layout, projectAnimationProperties } from '../src/layout.js';
import { Registry } from '../src/model.js';

// FID-04: size e offset são somas de termos, cada um com a própria base:
// % do pai, %c/%cm do conteúdo, %s/%sm dos irmãos, %x/%y do próprio elemento, px.
function reference(text, bases) {
  const t = text.replaceAll(' ', ''),
    re = /([+-]?)(\d*\.?\d+)(%cm|%sm|%c|%s|%x|%y|%|px)?/y;
  let sum = 0,
    i = 0;
  while (i < t.length) {
    re.lastIndex = i;
    const m = re.exec(t);
    if (!m) return 'erro';
    i = re.lastIndex;
    const n = (m[1] === '-' ? -1 : 1) * Number(m[2]),
      u = m[3] || 'px';
    sum += u === 'px' ? n : (n * bases[u]) / 100;
  }
  return sum;
}

// Formas reais dos samples (dims.mjs da auditoria), inclusive as que divergiam.
const forms = [
  '100%c - 50%y + 24px',
  '100% - 4%',
  '62px + 8px',
  '35% + 100%c + 8px',
  '24px + 3%x',
  '100% - 56.25%x + 1.4375px',
  '100%y - 3px',
  '-30%x',
  '-100%c - 2px',
  '-100%y + 3px',
  '-50%y - 50% - 3px',
  '50%x + 50% + 3px',
  '-50%x - 50% - 3px',
  '50%x',
  '-222px + 1px',
  '22%-50%x',
  '-28%+50%x',
  '-60%y',
  '-100%x + 12px',
  '100%-21px',
  '50%+2px',
  '100%cm + 5px',
  '100%sm - 2px',
  '100%s',
  '100%c - 16px + 2px',
  '10',
  '-4px',
  '0.5%',
];

test('cada termo usa a própria base', () => {
  const bases = { '%': 1000, '%c': 200, '%cm': 150, '%s': 90, '%sm': 70, '%x': 300, '%y': 400 },
    own = { c: 200, cm: 150, s: 90, sm: 70, x: 300, y: 400 };
  for (const form of forms)
    assert.ok(
      Math.abs(dimension(form, 1000, -9999, 0, 0, own) - reference(form, bases)) < 1e-9,
      `${form}: ${dimension(form, 1000, -9999, 0, 0, own)} != ${reference(form, bases)}`,
    );
  assert.equal(dimension('fill', 300), 300);
  assert.equal(dimension('default', 300, 7), 7);
  assert.equal(dimension('abc', 300, 7), 7);
  assert.equal(dimension('10px 5px', 300, 7), 7);
});

const scene = (offset, size = [20, 10]) => {
  const data = {
    namespace: 'fid04',
    main: {
      type: 'panel',
      size: [200, 40],
      controls: [
        {
          leaf: {
            type: 'image',
            size,
            anchor_from: 'top_left',
            anchor_to: 'top_left',
            offset,
          },
        },
      ],
    },
  };
  return layout(data, 'main', new Registry([data]), 200, 40, {}, { retainStates: true });
};
const leafOf = s => s.items.find(n => n.runtimeName === 'leaf');

test('offset com %x, %y e soma de termos usa o tamanho do próprio elemento', () => {
  let leaf = leafOf(scene(['50%x', '100%y']));
  assert.equal(leaf.x, 10);
  assert.equal(leaf.y, 10);
  leaf = leafOf(scene(['50%x + 50%', '10px + 5px']));
  assert.equal(leaf.x, 110);
  assert.equal(leaf.y, 15);
  assert.deepEqual(leaf.ownOffset, { x: 110, y: 15 });
});

test('size com vários termos mistura base do pai e do próprio elemento', () => {
  const leaf = leafOf(scene([0, 0], ['50% - 10px', '24px + 10%x']));
  assert.equal(leaf.w, 90);
  assert.equal(leaf.h, 33);
});

test('animação de offset projeta %x com a largura do próprio elemento', () => {
  const source = scene([0, 0]),
    leaf = leafOf(source),
    next = projectAnimationProperties(source, new Map([[leaf.key, { offset: ['50%x', '-100%y'] }]])),
    moved = next.items.find(n => n.runtimeName === 'leaf');
  assert.equal(moved.x, 10);
  assert.equal(moved.y, -10);
});
