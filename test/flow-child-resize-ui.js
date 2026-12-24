// Redimensionar filho de stack ou grid com o mouse não grava offset nem tira o filho do lugar
// ao soltar: a prévia durante o gesto é o que o motor mostra depois (INS-005).
//
//   node test/flow-child-resize-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import { documentState, launch, openFile, runCases, selectControl, uiFile } from './unsaved-work-helpers.js';

const scene = box => ({
  namespace: 'f',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      {
        box: {
          size: [200, 100],
          anchor_from: 'top_left',
          anchor_to: 'top_left',
          offset: [20, 20],
          ...box,
          controls: ['s1', 's2', 's3'].map(name => ({ [name]: { type: 'panel', size: [40, 20] } })),
        },
      },
    ],
  },
});
const geometry = (p, source) =>
  p.evaluate(
    ({ source }) => {
      const t = window.studioTest,
        items = source === 'preview' ? t.getPreview().items : t.getScene().items;
      return Object.fromEntries(
        items.filter(n => /^s\d$/.test(n.runtimeName)).map(n => [n.runtimeName, [n.x, n.y, n.w, n.h]]),
      );
    },
    { source },
  );
const child = async p =>
  JSON.parse((await documentState(p)).text).main.controls[0].box.controls[1].s2;
// Arrasta a alça do s2 e devolve a prévia logo antes de soltar.
async function resize(p, handle, dx, dy) {
  const from = await p.evaluate(handle => {
    const t = window.studioTest,
      n = t.getScene().items.find(item => item.runtimeName === 's2'),
      fx = handle.includes('w') ? 0 : handle.includes('e') ? 1 : 0.5,
      fy = handle.includes('n') ? 0 : handle.includes('s') ? 1 : 0.5;
    return t.getPreview().coordinates().toClient({ x: n.x + n.w * fx, y: n.y + n.h * fy });
  }, handle);
  const scale = await p.evaluate(() => {
    const c = window.studioTest.getPreview().coordinates();
    return c.toClient({ x: 100, y: 0 }).x - c.toClient({ x: 0, y: 0 }).x;
  });
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await p.mouse.move(from.x + (dx * scale * i) / 1000, from.y + (dy * scale * i) / 1000);
    await p.waitForTimeout(10);
  }
  await p.waitForTimeout(120);
  const during = await geometry(p, 'preview');
  await p.mouse.up();
  await p.waitForTimeout(300);
  return during;
}

const cases = {};
for (const [title, box, moves] of [
  [
    'stack horizontal',
    { type: 'stack_panel', orientation: 'horizontal' },
    [
      ['e', 20, 0],
      ['s', 0, 10],
      ['w', -20, 0],
    ],
  ],
  [
    'stack vertical',
    { type: 'stack_panel', orientation: 'vertical' },
    [
      ['e', 20, 0],
      ['s', 0, 10],
    ],
  ],
  [
    'grid',
    { type: 'grid', grid_dimensions: [3, 1] },
    [
      ['e', 20, 0],
      ['s', 0, 10],
    ],
  ],
])
  cases[title + ': alças ' + moves.map(m => m[0].toUpperCase()).join(', ') + ' sem offset novo'] = async () => {
    const file = await uiFile(title.replace(/\W+/g, '-') + '.json', scene(box)),
      { app, p } = await launch(title.replace(/\W+/g, '-'));
    await openFile(app, p, file);
    for (const [handle, dx, dy] of moves) {
      await selectControl(p, 's2');
      const before = (await geometry(p, 'scene')).s2,
        during = await resize(p, handle, dx, dy),
        after = await geometry(p, 'scene'),
        written = await child(p);
      assert.equal(written.offset, undefined, title + ' ' + handle + ': ' + JSON.stringify(written));
      assert.notDeepEqual(written.size, [40, 20], title + ' ' + handle + ': o tamanho não mudou');
      assert.deepEqual(after.s2.slice(0, 2), before.slice(0, 2), title + ' ' + handle + ': o filho saiu do lugar');
      assert.deepEqual(during.s2, after.s2, title + ' ' + handle + ': a prévia não é o resultado');
      await p.locator('#undo').click();
      await p.waitForTimeout(300);
    }
  };
await runCases(cases, 'redimensionar filho de stack e grid');
