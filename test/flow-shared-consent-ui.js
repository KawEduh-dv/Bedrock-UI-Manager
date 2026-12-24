// DES-26 (D31): reordenar filhos de um Grid e redimensionar um filho cujo espaço no stack
// muda junto, pelo canvas, perguntam antes de mudar todos os usos de uma definição. A definição
// `bloco`, com o grid `grade` e o stack `linha` dentro, está na referência protegida e aparece duas vezes no menu;
// a gravação vira override no pack.
//
//   node test/flow-shared-consent-ui.js
import assert from 'node:assert/strict';
import { openPartialPack, partial, vanilla } from './inherited-pack-fixture.js';

const white = size => ({ type: 'image', texture: 'textures/ui/white', size });
const reference = structuredClone(vanilla);
const corner = { anchor_from: 'top_left', anchor_to: 'top_left' };
reference.bloco = {
  type: 'panel',
  size: [200, 60],
  controls: [
    {
      grade: {
        type: 'grid',
        grid_dimensions: [4, 1],
        size: [96, 24],
        ...corner,
        controls: ['a', 'b', 'd'].map((name, index) => ({ [name]: { ...white([24, 24]), grid_position: [index, 0] } })),
      },
    },
    {
      linha: {
        type: 'stack_panel',
        orientation: 'horizontal',
        size: [120, 24],
        offset: [0, 30],
        ...corner,
        controls: [{ c: { type: 'panel', size: ['100%c', 24], controls: [{ img: white([20, 20]) }] } }],
      },
    },
  ],
};
reference.menu.controls.push({ 'b1@tela.bloco': { offset: [0, 40] } }, { 'b2@tela.bloco': { offset: [0, 70] } });

// O pack já tem uma operação na lista do grid: a ordem nova cabe nela e vale para os dois usos.
const pack = JSON.parse(partial.replace(/^\s*\/\/.*$/m, ''));
pack['bloco/grade'] = {
  modifications: [
    { array_name: 'controls', operation: 'insert_back', value: [{ e: { ...white([24, 24]), grid_position: [3, 0] } }] },
  ],
};
const session = await openPartialPack({ reference, pack: JSON.stringify(pack, null, 2) }),
  { p, errors, text, protectedClean } = session;
const first = name =>
  p.evaluate(name => {
    const t = window.studioTest,
      n = t.getScene().items.find(n => n.runtimeName === name && n.path.join('/').includes('b1@'));
    if (!n) throw Error('controle não encontrado: ' + name);
    const c = t.getPreview().coordinates();
    return {
      key: n.key,
      center: c.toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 }),
      right: c.toClient({ x: n.x + n.w, y: n.y + n.h / 2 }),
      end: c.toClient({ x: n.parent.x + n.parent.w - 2, y: n.y + n.h / 2 }),
    };
  }, name);
const question = p.getByRole('dialog', { name: 'Mudar todos os usos', exact: true });
const drag = async (from, to) => {
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  await p.keyboard.down('Control');
  await p.mouse.move(to.x, to.y, { steps: 8 });
  await p.mouse.up();
  await p.keyboard.up('Control');
  await p.waitForTimeout(300);
};
try {
  const original = await text();

  // Reordenar: entra na edição dos filhos do grid com duplo clique e arrasta a para a última célula.
  const reorder = async () => {
    const a = await first('a');
    await p.mouse.dblclick(a.center.x, a.center.y);
    await p.waitForTimeout(200);
    await drag(a.center, (await first('a')).end);
  };
  await reorder();
  await question.waitFor({ timeout: 5000 });
  assert.equal(await text(), original, 'nada é gravado enquanto a pergunta está aberta');
  await question.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await p.waitForTimeout(300);
  assert.equal(await p.locator('dialog[open]').count(), 0, 'cancelar não abre a prévia da operação');
  assert.equal(await text(), original, 'cancelar não grava nada');
  await protectedClean();

  await reorder();
  await question.waitFor({ timeout: 5000 });
  await question.getByRole('button', { name: 'Mudar todos os usos', exact: true }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Aplicar', exact: true }).click();
  await p.waitForTimeout(300);
  assert.notEqual(await text(), original, 'confirmar e aplicar grava a ordem nova');
  await protectedClean();
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(300);
  assert.equal(await text(), original, 'um Ctrl+Z desfaz a ordem');
  await p.keyboard.press('Escape');

  // Redimensionar img: o espaço de c no stack (100%c) muda junto e vai para o mesmo override.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'img' && n.path.join('/').includes('b1@')));
  });
  const img = await first('img');
  await drag(img.right, { x: img.right.x + 15, y: img.right.y });
  await question.waitFor({ timeout: 5000 });
  assert.equal(await text(), original, 'nada é gravado enquanto a pergunta está aberta');
  await question.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await p.waitForTimeout(300);
  assert.equal(await text(), original, 'cancelar não grava o tamanho');
  await protectedClean();

  assert.deepEqual(errors, []);
  console.log(
    'PASS Grid e Stack Panel de definição compartilhada: reordenar e redimensionar pelo canvas perguntam antes de mudar todos os usos; cancelar não grava; confirmar grava e desfaz em um passo.',
  );
} finally {
  await session.close();
}
