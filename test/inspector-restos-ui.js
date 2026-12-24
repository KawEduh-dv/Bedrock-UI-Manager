// Restos do Inspector e do desenho no app real (frente edicao, etapa 2):
// INS-023 a faixa Transformação não desce com o número de filhos; INS-025 reordenar pela lista
// de filhos mantém a seleção; INS-028 Esc fecha e tira do DOM o diálogo de origem; DES-29 a regra
// genérica de botão não perde para estados de componente; DES-30 Ctrl+clique sem pintura escolhe
// o contêiner como o clique simples (D16). INS-023 também cobre o valor sugerido
// ao adicionar propriedade e o seletor de cor.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-inspector-restos-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const tl = { anchor_from: 'top_left', anchor_to: 'top_left' };
const images = count =>
  Array.from({ length: count }, (_, i) => ({
    ['img' + i]: { type: 'image', texture: 'textures/ui/white', size: [20, 10] },
  }));
const source = {
  namespace: 'restos',
  card: { type: 'image', texture: 'textures/ui/white', size: [40, 20] },
  wrap: {
    type: 'panel',
    size: [40, 40],
    controls: [
      {
        lista2: {
          type: 'panel',
          size: [40, 40],
          controls: [{ m: { type: 'panel', size: [5, 5] } }, { n: { type: 'panel', size: [5, 5] } }],
        },
      },
    ],
  },
  main: {
    type: 'panel',
    size: [320, 180],
    controls: [
      {
        a: {
          type: 'image',
          texture: 'textures/ui/white',
          size: [40, 40],
          offset: [10, 10],
          color: [1, 1, 1, 0.5],
          ...tl,
        },
      },
      // Contêiner sem pintura: o clique simples o escolhe pela D16.
      { caixa: { type: 'panel', size: [120, 100], offset: [150, 20], ...tl } },
      { pilha2: { type: 'stack_panel', size: [30, 30], offset: [60, 130], ...tl, controls: images(2) } },
      { pilha12: { type: 'stack_panel', size: [30, 30], offset: [100, 130], ...tl, controls: images(12) } },
      {
        lista: {
          type: 'panel',
          size: [40, 40],
          offset: [10, 60],
          ...tl,
          controls: [
            { x: { type: 'panel', size: [5, 5] } },
            { y: { type: 'panel', size: [5, 5] } },
            { z: { type: 'panel', size: [5, 5] } },
          ],
        },
      },
      { 'c@restos.card': { offset: [60, 60], ...tl } },
      { 'w@restos.wrap': { offset: [270, 130], ...tl } },
      // Painel sem size: a prévia usa a medida padrão do tipo.
      { grupo: { type: 'panel', size: [30, 30], offset: [10, 140], ...tl, controls: [{ semtamanho: { type: 'panel' } }] } },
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
    t.addDocument({ name: 'restos.json', text });
    document.querySelector('#width').value = '320';
    document.querySelector('#height').value = '180';
    const zoom = document.querySelector('#zoom');
    zoom.value = '2';
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    t.render();
  }, original);
  const select = name =>
    p.evaluate(name => {
      const t = window.studioTest;
      t.selectItem(t.getScene().items.find(n => n.runtimeName === name));
      t.render();
    }, name);
  const selectedName = () => p.evaluate(() => window.studioTest.getSelectedControl()?.runtimeName ?? null);
  const client = name =>
    p.evaluate(name => {
      const t = window.studioTest,
        n = t.getScene().items.find(n => n.runtimeName === name);
      return t.getPreview().coordinates().toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
    }, name);
  const failures = [];
  const section = async (title, run) => {
    try {
      await run();
    } catch (error) {
      failures.push(title + ': ' + error.message.split('\n')[0]);
      await p.keyboard.up('Shift').catch(() => {});
      await p.keyboard.up('Control').catch(() => {});
      await p.keyboard.press('Escape').catch(() => {});
      await p.evaluate(text => {
        const t = window.studioTest;
        for (const d of document.querySelectorAll('dialog')) d.close?.();
        t.getDocument().setText(text);
        t.render();
      }, original);
      await p.waitForTimeout(300);
    }
  };

  await section('INS-023 Transformação no mesmo lugar com 2 e com 12 imagens filhas', async () => {
    const top = async name => {
      await select(name);
      await p.waitForTimeout(150);
      return p.evaluate(() => {
        const inspector = document.querySelector('#inspector'),
          group = [...inspector.querySelectorAll('details[data-inspector-group]')].find(
            d => d.dataset.inspectorGroup === 'Transformação',
          );
        if (!group) return null;
        return group.getBoundingClientRect().top - inspector.getBoundingClientRect().top + inspector.scrollTop;
      });
    };
    const two = await top('pilha2'),
      twelve = await top('pilha12');
    assert.ok(two !== null && twelve !== null, 'faixa Transformação ausente');
    assert.ok(Math.abs(twelve - two) <= 2, 'Transformação desce com os filhos: ' + two + ' -> ' + twelve);
  });

  await section('INS-025 reordenar pela lista de filhos mantém a seleção', async () => {
    await select('lista');
    await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
    const row = p.locator('#inspector .control-properties .tool-row').filter({ hasText: /^x · panel/ });
    await row.getByRole('button', { name: '↓', exact: true }).click();
    await p.waitForTimeout(250);
    const order = await p.evaluate(() =>
      window.studioTest
        .getDocument()
        .data.main.controls.find(e => e.lista)
        .lista.controls.map(e => Object.keys(e)[0]),
    );
    assert.deepEqual(order, ['y', 'x', 'z'], 'ordem gravada');
    assert.equal(await selectedName(), 'lista', 'seleção depois de reordenar');
    const rows = await p.evaluate(() =>
      [...document.querySelectorAll('#inspector .control-properties .tool-row')].map(
        r => r.firstElementChild?.textContent,
      ),
    );
    assert.deepEqual(rows.slice(0, 3), ['y · panel', 'x · panel', 'z · panel'], 'lista de filhos no Inspector');
  });

  await section('INS-025 reordenar filhos de controle herdado mantém a seleção', async () => {
    await select('lista2');
    await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
    const row = p.locator('#inspector .control-properties .tool-row').filter({ hasText: /^m · panel/ });
    await row.getByRole('button', { name: '↓', exact: true }).click();
    await p.waitForTimeout(300);
    assert.equal(await selectedName(), 'lista2', 'seleção depois de reordenar herdado');
  });

  await section('INS-023 Adicionar propriedade sugere a medida que a prévia usa', async () => {
    await select('semtamanho');
    await p.getByRole('button', { name: '+ Adicionar propriedade', exact: true }).first().click();
    const dialog = p.locator('dialog[aria-label="Adicionar propriedade"]');
    await dialog.waitFor({ timeout: 5000 });
    await dialog.locator('select[aria-label="Propriedade compatível"]').selectOption('size');
    const suggested = JSON.parse(await dialog.locator('textarea[aria-label="Valor da nova propriedade"]').inputValue());
    const spec = await p.evaluate(() => window.studioTest.getScene().items.find(n => n.runtimeName === 'semtamanho').sizeSpec);
    await p.keyboard.press('Escape');
    await p.evaluate(() => document.querySelector('dialog[aria-label="Adicionar propriedade"]')?.remove());
    assert.deepEqual(suggested, spec, 'size sugerido');
  });

  await section('INS-023 seletor de cor grava R, G e B e mantém o alfa', async () => {
    await select('a');
    await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
    const picker = p.locator('#inspector input[aria-label="Escolher cor"]');
    assert.equal(await picker.inputValue(), '#ffffff', 'cor inicial no seletor');
    await picker.evaluate(input => {
      input.value = '#ff0000';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForTimeout(200);
    const color = await p.evaluate(() => window.studioTest.getDocument().data.main.controls[0].a.color);
    assert.deepEqual(color, [1, 0, 0, 0.5], 'color gravado');
  });


  await section('INS-028 Esc tira do DOM o diálogo Origem do valor', async () => {
    await select('c');
    await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(d => (d.open = true)));
    await p.getByRole('button', { name: 'Ver origem de size', exact: true }).click();
    await p.locator('dialog.property-origin').waitFor({ timeout: 5000 });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    assert.equal(await p.locator('dialog.property-origin').count(), 0, 'diálogo continua no DOM');
  });

  await section('DES-29 botão pressionado comum segue a regra genérica do workspace', async () => {
    const looks = await p.evaluate(() => {
      const host = document.createElement('div'),
        plain = document.createElement('button'),
        pressed = document.createElement('button');
      pressed.setAttribute('aria-pressed', 'true');
      host.append(plain, pressed);
      document.body.append(host);
      const style = b => {
        const s = getComputedStyle(b);
        return [s.backgroundColor, s.borderTopColor, s.color].join(' ');
      };
      const result = {
        workspace: document.body.classList.contains('studio-workspace'),
        plain: style(plain),
        pressed: style(pressed),
      };
      host.remove();
      return result;
    });
    assert.equal(looks.workspace, true, 'body sem studio-workspace');
    assert.equal(looks.pressed, looks.plain, 'aria-pressed mudou o botão genérico');
  });

  await section('DES-30 Ctrl+clique sem pintura soma o contêiner', async () => {
    await select('a');
    const at = await client('caixa');
    await p.keyboard.down('Control');
    await p.mouse.click(at.x, at.y);
    await p.keyboard.up('Control');
    await p.waitForTimeout(200);
    const keys = await p.evaluate(() => {
      const t = window.studioTest;
      return t
        .getScene()
        .items.filter(n => t.multiSelection.has(n.key))
        .map(n => n.runtimeName)
        .sort();
    });
    assert.deepEqual(keys, ['a', 'caixa'], 'seleção depois do Ctrl+clique');
  });

  assert.deepEqual(errors, [], 'erros na página');
  if (failures.length) {
    for (const failure of failures) console.log('FAIL ' + failure);
    process.exitCode = 1;
  } else console.log('PASS restos do Inspector e do desenho (INS-023, INS-028, DES-29, DES-30).');
} finally {
  await close();
  await fs.rm(temp, { recursive: true, force: true });
}
