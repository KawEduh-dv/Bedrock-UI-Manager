// DES-06, DES-07, DES-08 e DES-09 no app real: Shift mantém a proporção e não separa a
// legenda do botão (D14), Alt serve ao gesto antes de virar prévia (D13), a ferramenta
// armada aparece na barra e os comandos agem em toda a seleção em grupo.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-modifiers-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const tl = { anchor_from: 'top_left', anchor_to: 'top_left' };
const source = {
  namespace: 'mod',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { caixa: { type: 'panel', size: [120, 80], offset: [20, 20], ...tl } },
      {
        botao: {
          type: 'button',
          size: [100, 30],
          offset: [180, 20],
          ...tl,
          controls: [{ legenda: { type: 'label', text: 'OK OK OK', size: ['100%', '100%'] } }],
        },
      },
      { a: { type: 'label', text: 'AAAA', size: [40, 20], offset: [20, 130], ...tl } },
      { b: { type: 'label', text: 'BBBB', size: [40, 20], offset: [90, 130], ...tl } },
    ],
  },
};
const { firstWindow, show, close } = await launchTestApp({ temp, env });
try {
  const p = await firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await show();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  const original = JSON.stringify(source, null, 2);
  await p.evaluate(text => {
    const t = window.studioTest;
    t.addDocument({ name: 'mod.json', text });
    document.querySelector('#width').value = '320';
    document.querySelector('#height').value = '180';
    const zoom = document.querySelector('#zoom');
    zoom.value = '2';
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    t.render();
  }, original);
  const client = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const t = window.studioTest,
          root = t.getScene().items.find(n => n.depth === 0);
        return t.getPreview().coordinates().toClient({ x: root.x + x, y: root.y + y });
      },
      [x, y],
    );
  const center = name =>
    p.evaluate(name => {
      const t = window.studioTest,
        n = t.getScene().items.find(n => n.runtimeName === name),
        root = t.getScene().items.find(n => n.depth === 0);
      return [n.x - root.x + n.w / 2, n.y - root.y + n.h / 2];
    }, name);
  const value = name => p.evaluate(() => window.studioTest.getDocument().data.main.controls).then(list => {
    for (const entry of list) if (Object.keys(entry)[0].split('@')[0] === name) return Object.values(entry)[0];
    return undefined;
  });
  const text = () => p.evaluate(() => window.studioTest.getDocument().text);
  const select = name =>
    p.evaluate(name => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === name));
      t.render();
    }, name);
  const selectedName = () => p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName ?? null);
  const inGame = () => p.evaluate(() => window.studioTest.getInGame());
  const undo = async () => {
    await p.locator('#canvas').focus();
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(250);
  };
  // Cada seção roda mesmo se a anterior falhar, com o documento de volta ao original,
  // para o relatório dizer exatamente o que falhou.
  const failures = [];
  let at, to, point;
  const section = async (title, run) => {
    try {
      await run();
    } catch (error) {
      failures.push(title + ': ' + error.message.split('\n')[0]);
      await p.keyboard.up('Alt').catch(() => {});
      await p.keyboard.up('Shift').catch(() => {});
      await p.keyboard.up('Control').catch(() => {});
      await p.mouse.up().catch(() => {});
      await p.keyboard.press('Escape').catch(() => {});
      await p.evaluate(async text => {
        const t = window.studioTest;
        if (t.getInGame()) document.querySelector('#in-game')?.click();
        t.getDocument().setText(text);
        t.render();
      }, original);
      await p.waitForTimeout(300);
    }
  };
  const clickEmpty = async () => {
    const empty = await client(300, 170);
    await p.mouse.click(empty.x, empty.y);
  };

  await section('DES-06 Shift na alça', async () => {
  // DES-06: Shift na alça SE mantém 3:2 (Ctrl desliga as guias).
  await select('caixa');
  at = await client(140, 100);
  await p.mouse.move(at.x, at.y);
  await p.mouse.down();
  await p.keyboard.down('Shift');
  await p.keyboard.down('Control');
  to = await client(170, 105);
  await p.mouse.move(to.x, to.y, { steps: 5 });
  await p.mouse.up();
  await p.keyboard.up('Control');
  await p.keyboard.up('Shift');
  await p.waitForTimeout(200);
  assert.deepEqual((await value('caixa')).size, [150, 100], 'Shift manteve a proporção 3:2');
  await undo();
  assert.equal(await text(), original);

  });
  await section('DES-06 Shift na legenda', async () => {
  // DES-06: Shift+arrastar na legenda move o botão inteiro.
  await clickEmpty();
  const caption = await center('legenda');
  at = await client(...caption);
  await p.keyboard.down('Shift');
  await p.mouse.move(at.x, at.y);
  await p.mouse.down();
  to = await client(caption[0] + 10, caption[1] + 10);
  await p.mouse.move(to.x, to.y, { steps: 5 });
  await p.mouse.up();
  await p.keyboard.up('Shift');
  await p.waitForTimeout(200);
  const botao = await value('botao');
  assert.deepEqual(botao.offset, [190, 30], 'o botão inteiro se moveu');
  assert.equal(botao.controls[0].legenda.offset, undefined, 'a legenda não saiu do lugar dentro do botão');
  await undo();
  assert.equal(await text(), original);

  });
  await section('DES-07 Alt antes da alça', async () => {
  // DES-07: Alt antes de apertar a alça redimensiona pelos dois lados e não entra na prévia.
  await select('caixa');
  at = await client(140, 60);
  await p.mouse.move(at.x, at.y);
  await p.keyboard.down('Alt');
  await p.waitForTimeout(450);
  assert.equal(await inGame(), false, 'Alt sobre a seleção não abre a prévia');
  await p.mouse.down();
  to = await client(150, 60);
  await p.mouse.move(to.x, to.y, { steps: 5 });
  await p.mouse.up();
  await p.keyboard.up('Alt');
  await p.waitForTimeout(200);
  let caixa = await value('caixa');
  assert.deepEqual([caixa.size[0], caixa.offset[0]], [140, 10], 'Alt cresceu os dois lados');
  await undo();
  assert.equal(await text(), original);

  });
  await section('DES-07 Alt+clique', async () => {
  // DES-07: Alt+clique rápido fora da seleção seleciona, sem prévia.
  await clickEmpty();
  point = await client(...(await center('a')));
  await p.mouse.move(point.x, point.y);
  await p.keyboard.down('Alt');
  await p.mouse.click(point.x, point.y);
  await p.waitForTimeout(450);
  assert.equal(await inGame(), false, 'o clique desarmou a prévia');
  assert.notEqual(await selectedName(), null, 'Alt+clique selecionou');
  await p.keyboard.up('Alt');

  });
  await section('DES-07 Alt no desenho', async () => {
  // DES-07: Alt no meio do desenho não cancela o gesto.
  await p.getByRole('button', { name: 'Desenhar painel', exact: true }).click();
  at = await client(200, 100);
  await p.mouse.move(at.x, at.y);
  await p.mouse.down();
  to = await client(240, 120);
  await p.mouse.move(to.x, to.y, { steps: 3 });
  await p.keyboard.down('Alt');
  await p.waitForTimeout(450);
  assert.equal(await inGame(), false, 'Alt durante o desenho não abre a prévia');
  to = await client(260, 140);
  await p.mouse.move(to.x, to.y, { steps: 3 });
  await p.mouse.up();
  await p.keyboard.up('Alt');
  await p.waitForTimeout(200);
  assert.ok(await value('panel'), 'o painel desenhado foi criado');
  await undo();
  assert.equal(await text(), original);

  });
  await section('DES-07 Alt sozinho', async () => {
  // DES-07: Alt segurado sozinho, fora da seleção, ainda abre a prévia temporária.
  await clickEmpty();
  await p.mouse.move(point.x, point.y);
  await p.keyboard.down('Alt');
  await p.waitForFunction(() => window.studioTest.getInGame(), null, { timeout: 3000 });
  await p.keyboard.up('Alt');
  await p.waitForFunction(() => !window.studioTest.getInGame(), null, { timeout: 3000 });

  });
  await section('DES-08 ferramenta armada', async () => {
  // DES-08: a ferramenta armada se distingue das outras na barra.
  await p.getByRole('button', { name: 'Desenhar imagem', exact: true }).click();
  const looks = await p.evaluate(() => {
    const style = name => {
      const s = getComputedStyle(document.querySelector('[data-draw-control="' + name + '"]'));
      return [s.backgroundColor, s.borderTopColor, s.color].join(' ');
    };
    return { pressed: style('image'), other: style('label') };
  });
  assert.notEqual(looks.pressed, looks.other, 'botão pressionado igual aos outros');
  await p.keyboard.press('Escape');

  });
  // DES-09: com a e b selecionados, setas, camada, duplicar e excluir agem nos dois.
  const both = () =>
    p.evaluate(() => {
      const t = window.studioTest,
        items = t.getScene().items,
        a = items.find(n => n.runtimeName === 'a'),
        b = items.find(n => n.runtimeName === 'b');
      t.selectItem(a);
      t.multiSelection.clear();
      t.multiSelection.add(a.key);
      t.multiSelection.add(b.key);
      t.render();
    });
  await section('DES-09 setas', async () => {
  await both();
  await p.locator('#canvas').focus();
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(500);
  assert.deepEqual([(await value('a')).offset, (await value('b')).offset], [[21, 130], [91, 130]], 'a seta moveu os dois');
  await undo();
  assert.equal(await text(), original, 'um Ctrl+Z desfaz as setas dos dois');

  });
  await section('DES-09 camada', async () => {
  await both();
  await p.evaluate(() => document.getElementById('up').click());
  await p.waitForTimeout(200);
  assert.deepEqual([(await value('a')).layer, (await value('b')).layer], [1, 1], 'a camada mudou nos dois');
  await undo();
  assert.equal(await text(), original);

  });
  await section('DES-09 Ctrl+D', async () => {
  await both();
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+d');
  await p.waitForTimeout(250);
  assert.ok((await value('a_copy')) && (await value('b_copy')), 'Ctrl+D duplicou os dois');
  assert.deepEqual(
    (await p.evaluate(() => [...window.studioTest.multiSelection].map(key => JSON.parse(key).at(-1)))).sort(),
    ['a_copy', 'b_copy'],
    'as cópias ficam selecionadas',
  );
  await undo();
  assert.equal(await text(), original, 'um Ctrl+Z desfaz a duplicação dos dois');

  });
  await section('DES-09 Delete', async () => {
  await both();
  await p.locator('#canvas').focus();
  await p.keyboard.press('Delete');
  await p.waitForTimeout(250);
  assert.equal((await value('a')) ?? (await value('b')), undefined, 'Delete removeu os dois');
  assert.ok(await value('caixa'), 'o resto fica');
  await undo();
  assert.equal(await text(), original, 'um Ctrl+Z traz os dois de volta');

  });
  assert.deepEqual(failures, [], failures.join(' | '));
  assert.deepEqual(errors, []);
  console.log(
    'PASS Shift mantém 3:2 e move o botão pela legenda; Alt antes da alça redimensiona pelo centro, Alt+clique seleciona, Alt no desenho não cancela e Alt sozinho abre a prévia; ferramenta armada visível; setas, camada, Ctrl+D e Delete agem nos dois selecionados com um Ctrl+Z.',
  );
} finally {
  await close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
