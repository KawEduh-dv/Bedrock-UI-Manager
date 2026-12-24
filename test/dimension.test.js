import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseDimension, evaluateDimension, shiftDimension } from '../src/dimension.js';
import { Registry, parseUI } from '../src/model.js';
import { layout } from '../src/layout.js';
import { vanillaBase, skipUnlessVanillaBase } from './environment.js';

const place = (child, extra = []) => {
  const data = {
      namespace: 'd',
      main: {
        type: 'panel',
        size: [200, 100],
        controls: [{ t: { type: 'panel', anchor_from: 'top_left', anchor_to: 'top_left', ...child } }, ...extra],
      },
    },
    registry = new Registry();
  registry.set([data]);
  return layout(data, 'main', registry, 200, 100).items.find(n => n.runtimeName === 't' || n.name === 't');
};

test('offset com %x e %y usa o tamanho do próprio controle e soma termos mistos (INS-011)', () => {
  const rows = [
    [['50%x', '-100%y - 1px'], [40, -41]],
    [['22%-50%x', 0], [4, 0]],
    [['50%x + 50% + 3px', '-50%y - 50% + 3px'], [143, -67]],
    [['-222px + 1px', '24px + 3%x'], [-221, 26.4]],
  ];
  for (const [offset, [x, y]] of rows) {
    const node = place({ size: [80, 40], offset });
    assert.deepEqual([node.x, node.y], [x, y], JSON.stringify(offset));
  }
});

test('size com termos mistos calcula cada termo na sua base (INS-011)', () => {
  assert.equal(place({ size: ['100% - 56.25%y + 1.5px', 40] }).w, 179);
  assert.equal(place({ size: ['24px + 3%y', 40] }).w, 25.2);
  const content = place({
    size: ['100%c - 50%y + 24px', 40],
    controls: [{ k: { type: 'panel', size: [30, 10] } }],
  });
  assert.equal(content.w, 34);
});

test('parseDimension lê as formas dos samples e recusa texto que não é medida', () => {
  for (const text of [
    '100%',
    '100% - 4px',
    '100%-2px',
    '100%cm + 22px + 8px',
    '100%sm + 2px',
    '56.25%x',
    '177.78%y',
    '100% - 15px - 30px - 15px',
    '35% + 100%c + 8px',
    '100% + 2 px',
    ' 100%',
    '-10%',
    '.5',
    'fill',
  ])
    assert.ok(parseDimension(text), text);
  for (const text of ['abc', '', 'Infinity', '100%%', '10 20', '1e3', '0x10', '100c%', 'fill%', 'default', '$x', '#y', '(1 + 2)', '10px px'])
    assert.equal(parseDimension(text), null, text);
  assert.equal(evaluateDimension(parseDimension('100% - 56.25%x + 1.4375px'), { parent: 200, x: 80 }), 156.4375);
});

test('shiftDimension soma pixels sem tocar nos percentuais (D17)', () => {
  assert.equal(shiftDimension(10, 2), 12);
  assert.equal(shiftDimension('10px', -3), '7px');
  assert.equal(shiftDimension('50%', 1), '50% + 1px');
  assert.equal(shiftDimension('100% - 4px', 2), '100% - 2px');
  assert.equal(shiftDimension('100%-4px', 4), '100%');
  assert.equal(shiftDimension('50%x + 50% + 3px', -5), '50%x + 50% - 2px');
  assert.equal(shiftDimension('$size', 1), null);
});

const noVanilla = await skipUnlessVanillaBase();
test('todas as medidas de size e offset dos samples têm leitura, salvo formas não comprovadas', { skip: noVanilla }, async () => {
  const folder = path.join(await vanillaBase(), 'ui'),
    unknown = new Set();
  const visit = value => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object')
      for (const [key, item] of Object.entries(value)) {
        if (['size', 'offset', 'min_size', 'max_size'].includes(key) && Array.isArray(item))
          for (const axis of item)
            if (typeof axis === 'string' && !/^[$#@(]/.test(axis) && axis !== 'default' && !parseDimension(axis))
              unknown.add(axis);
        visit(item);
      }
  };
  for (const name of (await fs.readdir(folder)).filter(n => n.endsWith('.json')))
    visit(parseUI(await fs.readFile(path.join(folder, name), 'utf8')).data);
  assert.deepEqual([...unknown].sort(), ['100%, 100%', '100c%', '50c%', '70c%', 'default-4px', 'fill%'].filter(x => unknown.has(x)).sort());
});
