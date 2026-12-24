// DES-10 a DES-16 no app real: a árvore e o cabeçalho acompanham a seleção, clique sem
// arraste não cria controle invisível, o botão do meio move a câmera com a ferramenta
// armada, o desenho respeita JSON, In Game e troca de aba, controle pequeno se move pelo
// centro, os botões da viewport não cobrem alças e as setas movem o controle desenhado.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-draw-gestures-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const tl = { anchor_from: 'top_left', anchor_to: 'top_left' };
const source = {
  namespace: 'gest',
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      { caixa: { type: 'panel', size: [120, 80], offset: [20, 20], ...tl } },
      { a: { type: 'label', text: 'AAAA', size: [40, 20], offset: [20, 130], ...tl } },
      { b: { type: 'label', text: 'BBBB', size: [40, 20], offset: [90, 130], ...tl } },
      { mini: { type: 'panel', size: [6, 6], offset: [200, 120], ...tl } },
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
  const setZoom = zoom =>
    p.evaluate(zoom => {
      const input = document.querySelector('#zoom');
      input.value = String(zoom);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      window.studioTest.render();
    }, zoom);
  await p.evaluate(text => {
    const t = window.studioTest;
    t.addDocument({ name: 'gest.json', text });
    document.querySelector('#width').value = '320';
    document.querySelector('#height').value = '180';
    t.render();
  }, original);
  await setZoom(2);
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
  const controls = () => p.evaluate(() => window.studioTest.getDocument().data.main.controls);
  const value = name =>
    controls().then(list => {
      for (const entry of list)
        if (Object.keys(entry)[0].split('@')[0] === name) return Object.values(entry)[0];
      return undefined;
    });
  const text = () => p.evaluate(() => window.studioTest.getDocument().text);
  const select = name =>
    p.evaluate(name => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === name));
      t.render();
    }, name);
  const status = () => p.locator('#status').textContent();
  const pressed = type => p.locator('[data-draw-control="' + type + '"]').getAttribute('aria-pressed');
  const undo = async () => {
    await p.locator('#canvas').focus();
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(250);
  };
  const clickEmpty = async () => {
    const empty = await client(300, 170);
    await p.mouse.click(empty.x, empty.y);
  };
  const failures = [];
  const section = async (title, run) => {
    try {
      await run();
    } catch (error) {
      failures.push(title + ': ' + error.message.split('\n')[0]);
      await p.mouse.up().catch(() => {});
      await p.mouse.up({ button: 'middle' }).catch(() => {});
      await p.keyboard.press('Escape').catch(() => {});
      await p.evaluate(async text => {
        const t = window.studioTest;
        if (t.getInGame()) document.querySelector('#in-game')?.click();
        document.querySelector('#visual')?.click();
        t.getDocument().setText(text);
        t.render();
      }, original);
      await setZoom(2);
      await p.waitForTimeout(300);
    }
  };

  await section('DES-10 árvore e cabeçalho', async () => {
    await p.locator('#tree .select-node', { hasText: /^caixa$/ }).click();
    assert.equal(await p.locator('#tree .node-row.active .select-node').textContent(), 'caixa');
    const at = await client(...(await center('b')));
    await p.mouse.click(at.x, at.y);
    await p.waitForTimeout(150);
    assert.equal(
      await p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName),
      'b',
      'o clique no canvas selecionou b',
    );
    assert.equal(
      await p.locator('#tree .node-row.active .select-node').textContent(),
      'b',
      'a árvore acompanha a seleção feita no canvas',
    );
    assert.equal(await p.locator('#selection-type').textContent(), 'label');
    await p.locator('#canvas').focus();
    await p.keyboard.press('Delete');
    await p.waitForTimeout(250);
    assert.equal(await value('b'), undefined, 'Delete removeu b');
    assert.equal(
      await p.locator('#selection-type').textContent(),
      '',
      'sem seleção, o cabeçalho não mostra o tipo do controle apagado',
    );
    await undo();
    assert.equal(await text(), original);
  });

  await section('DES-11 clique sem arraste', async () => {
    await clickEmpty();
    const before = (await controls()).length;
    await p.locator('[data-draw-control="panel"]').click();
    const at = await client(250, 40);
    await p.mouse.click(at.x, at.y);
    await p.waitForTimeout(150);
    assert.equal((await controls()).length, before, 'clique simples não cria controle');
    assert.equal(await pressed('panel'), 'true', 'a ferramenta continua armada depois do clique');
    assert.match(await status(), /largura e altura/, 'o status explica que é preciso arrastar');
    // Arraste de 1 px do documento (2 px de tela a 200%).
    const to = await client(251, 41);
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.mouse.move(to.x, to.y, { steps: 2 });
    await p.mouse.up();
    await p.waitForTimeout(150);
    assert.equal((await controls()).length, before, 'arraste de 1 px não cria controle 1x1');
    assert.equal(await pressed('panel'), 'true');
    await p.keyboard.press('Escape');
    assert.equal(await pressed('panel'), 'false');
    assert.doesNotMatch(await status(), /pai: |largura e altura/, 'Esc tira a mensagem da ferramenta');
    assert.equal(await text(), original);
  });

  await section('DES-12 botão do meio', async () => {
    await clickEmpty();
    await p.locator('[data-draw-control="panel"]').click();
    const box = () => p.evaluate(() => document.querySelector('#canvas').getBoundingClientRect().left);
    const left = await box(),
      at = await client(250, 40);
    await p.mouse.move(at.x, at.y);
    await p.mouse.down({ button: 'middle' });
    await p.mouse.move(at.x + 40, at.y + 10, { steps: 4 });
    await p.mouse.up({ button: 'middle' });
    await p.waitForTimeout(150);
    assert.ok(Math.abs((await box()) - left - 40) <= 2, 'a câmera andou com o botão do meio');
    assert.equal(await pressed('panel'), 'true', 'a ferramenta segue armada');
    await p.keyboard.press('Escape');
    assert.equal(await text(), original);
    await p.locator('#fit').click();
    await setZoom(2);
  });

  await section('DES-14 controle pequeno', async () => {
    await select('mini');
    const [cx, cy] = await center('mini'),
      at = await client(cx, cy),
      to = await client(cx + 10, cy + 6);
    await p.mouse.move(at.x, at.y);
    assert.equal(
      await p.evaluate(() => document.querySelector('#canvas').style.cursor),
      'default',
      'o centro do controle pequeno não mostra cursor de redimensionar',
    );
    await p.mouse.down();
    await p.keyboard.down('Control');
    await p.mouse.move(to.x, to.y, { steps: 5 });
    await p.mouse.up();
    await p.keyboard.up('Control');
    await p.waitForTimeout(200);
    const mini = await value('mini');
    assert.deepEqual(mini.size, [6, 6], 'o tamanho não mudou');
    assert.deepEqual(mini.offset, [210, 126], 'o controle se moveu');
    await undo();
    assert.equal(await text(), original);
  });

  await section('DES-15 alças na borda', async () => {
    await setZoom(1);
    await select('main');
    await p.waitForTimeout(150);
    for (const [x, y, name] of [
      [319.5, 90, 'E'],
      [160, 179.5, 'S'],
      [319.5, 179.5, 'SE'],
    ]) {
      const at = await client(x, y);
      assert.equal(
        await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [at.x, at.y]),
        'canvas',
        'a alça ' + name + ' da raiz fica livre para o mouse',
      );
    }
    const at = await client(319.5, 90),
      to = await client(299.5, 90);
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.keyboard.down('Control');
    await p.mouse.move(to.x, to.y, { steps: 5 });
    await p.mouse.up();
    await p.keyboard.up('Control');
    await p.waitForTimeout(200);
    assert.equal(await p.locator('#width').inputValue(), '320', 'a viewport não mudou');
    assert.equal(
      await p.evaluate(() => window.studioTest.getDocument().data.main.size[0]),
      300,
      'a alça E redimensionou a raiz',
    );
    await undo();
    assert.equal(await text(), original);
    await setZoom(2);
  });

  await section('DES-16 setas depois de desenhar', async () => {
    await clickEmpty();
    const before = (await controls()).length;
    await p.locator('[data-draw-control="panel"]').click();
    const at = await client(230, 30),
      to = await client(290, 70);
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.keyboard.down('Control');
    await p.mouse.move(to.x, to.y, { steps: 5 });
    await p.mouse.up();
    await p.keyboard.up('Control');
    await p.waitForTimeout(250);
    const list = await controls();
    assert.equal(list.length, before + 1, 'o painel foi desenhado');
    const drawn = Object.values(list.at(-1))[0];
    assert.deepEqual(drawn.offset, [230, 30]);
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(600);
    const moved = Object.values((await controls()).at(-1))[0];
    assert.deepEqual(moved.offset, [232, 31], 'as setas movem o controle desenhado');
    await p.evaluate(text => {
      const t = window.studioTest;
      t.getDocument().setText(text);
      t.render();
    }, original);
  });

  await section('DES-13 JSON, In Game e troca de aba', async () => {
    await clickEmpty();
    await p.locator('#code').click();
    assert.equal(
      await p.locator('[data-draw-control="panel"]').isDisabled(),
      true,
      'em JSON a ferramenta fica desabilitada',
    );
    await p.locator('#visual').click();
    assert.equal(await p.locator('[data-draw-control="panel"]').isDisabled(), false);
    await p.locator('#in-game').click();
    await p.waitForFunction(() => window.studioTest.getInGame());
    await p.waitForTimeout(200);
    assert.equal(
      await p.locator('[data-draw-control="panel"]').isDisabled(),
      true,
      'em In Game a ferramenta fica desabilitada',
    );
    await p.locator('#in-game').click();
    await p.waitForFunction(() => !window.studioTest.getInGame());
    await p.waitForTimeout(200);
    assert.equal(await p.locator('[data-draw-control="panel"]').isDisabled(), false);
    await p.locator('[data-draw-control="panel"]').click();
    assert.equal(await pressed('panel'), 'true');
    await p.evaluate(() => {
      const t = window.studioTest;
      t.addDocument({
        name: 'outra.json',
        text: JSON.stringify({ namespace: 'outra', tela: { type: 'panel', size: [100, 100] } }),
      });
      t.render();
    });
    await p.waitForTimeout(200);
    assert.equal(await pressed('panel'), 'false', 'trocar de aba desarma a ferramenta');
    assert.doesNotMatch(await status(), /pai: main/, 'o status não fica com o pai da aba anterior');
  });

  assert.deepEqual(failures, [], failures.join(' | '));
  assert.deepEqual(errors, []);
  console.log(
    'PASS árvore e cabeçalho acompanham a seleção; clique sem arraste e arraste de 1 px não criam controle; botão do meio move a câmera com a ferramenta armada; controle pequeno se move pelo centro; botões da viewport não cobrem alças; setas movem o controle desenhado; JSON, In Game e troca de aba desarmam o desenho',
  );
} finally {
  await close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
