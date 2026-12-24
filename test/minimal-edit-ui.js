// Gravação mínima no app real: gestos de canvas, Hierarquia, teclado e Monaco sobre
// um JSON com comentários. Cada passo compara o texto salvo, não só o valor lido.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';
import { vanillaBase } from './environment.js';

const vanillaRoot = await vanillaBase();

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-minimal-edit-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env }),
  p = await app.firstWindow(),
  errors = [];
p.on('pageerror', error => errors.push(error.message));
await app.evaluate(({ BrowserWindow }) => {
  const window = BrowserWindow.getAllWindows()[0];
  window.show();
  window.webContents.setBackgroundThrottling(false);
});
await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });

const fixture = `{
  // Cabecalho do arquivo
  "namespace": "c",
  "main": {
    "type": "panel",
    "size": [ 480, 270 ],
    "controls": [
      // Bloco principal
      {
        "caixa": {
          "type": "panel",
          "size": [ 200, 120 ], // tamanho aprovado
          "offset": [ 20.0, 10.50 ],
          "anchor_from": "top_left",
          "anchor_to": "top_left",
          "controls": [
            // Imagem de fundo
            { "a": { "type": "image", "texture": "textures/ui/Black", "size": [ 100, 60 ], "color": [ 1.0, 0.50, 0.25 ] } }
          ]
        }
      },
      // Rodape
      { "b": { "type": "label", "text": "x", "size": [ 60, 20 ], "offset": [ 300, 100 ], "anchor_from": "top_left", "anchor_to": "top_left" } }
    ]
  }
}
`;
const comments = text => {
  const found = [];
  for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g))
    if (match[0][0] !== '"') found.push(match[0].trim());
  return found;
};
const text = () => p.evaluate(() => window.studioTest.getDocument().text),
  data = () => p.evaluate(() => window.studioTest.getDocument().data),
  toast = () => p.locator('#toast').textContent();
async function load(source, name = 'c.json') {
  await p.evaluate(
    ({ source, name }) => {
      const t = window.studioTest;
      t.addDocument({ name, text: source });
      const zoom = document.querySelector('#zoom');
      zoom.value = '1';
      zoom.dispatchEvent(new Event('change', { bubbles: true }));
      t.render();
      t.clearPreviewSelection();
      document.querySelector('#toast').textContent = '';
    },
    { source, name },
  );
  await p.waitForTimeout(200);
}
const select = name =>
  p.evaluate(name => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(node => node.runtimeName === name));
  }, name);
const node = name =>
  p.evaluate(name => {
    const n = window.studioTest.getScene().items.find(item => item.runtimeName === name);
    return n && { x: n.x, y: n.y, w: n.w, h: n.h };
  }, name);
const toClient = point => p.evaluate(point => window.studioTest.getPreview().coordinates().toClient(point), point);
async function dragScene(from, to, { steps = 8, middle } = {}) {
  const a = await toClient(from),
    b = await toClient(to);
  // D14: Ctrl desliga o encaixe durante o gesto (antes era Shift, que agora mantém a proporção).
  // Apertado depois do clique, para não mudar a seleção do pointerdown.
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.keyboard.down('Control');
  await p.mouse.move(b.x, b.y, { steps });
  await p.waitForTimeout(60);
  const seen = middle ? await middle() : null;
  await p.mouse.up();
  await p.keyboard.up('Control');
  await p.waitForTimeout(200);
  return seen;
}
const checkComments = async (title, expected = comments(fixture)) =>
  assert.deepEqual(comments(await text()).toSorted(), [...expected].toSorted(), title);
const dialogButton = name => p.locator('dialog[open]').getByRole('button', { name, exact: true });

try {
  // Desenhar na raiz: só o controle novo entra no arquivo.
  await load(fixture);
  await p.getByRole('button', { name: 'Desenhar painel', exact: true }).click();
  await dragScene({ x: 300, y: 180 }, { x: 360, y: 230 });
  await checkComments('desenhar');
  let after = await text();
  assert.equal((await data()).main.controls.length, 3);
  for (const literal of ['[ 20.0, 10.50 ]', '[ 1.0, 0.50, 0.25 ]', '[ 480, 270 ]'])
    assert(after.includes(literal), 'desenhar trocou ' + literal);
  await p.locator('#undo').click();
  await p.waitForTimeout(150);
  assert.equal(await text(), fixture);

  // Mover na horizontal grava só o eixo X.
  await load(fixture);
  await select('caixa');
  await dragScene({ x: 40, y: 30 }, { x: 60, y: 30 });
  after = await text();
  await checkComments('mover');
  assert.match(after, /"offset": \[ \d+(?:\.\d+)?, 10\.50 \]/);
  assert.notEqual((await data()).main.controls[0].caixa.offset[0], 20);
  assert.equal(after.replace(/"offset": \[ [\d.]+, 10\.50 \]/, '"offset": [ 20.0, 10.50 ]'), fixture);

  // Redimensionar não toca em offset nem no comentário da linha.
  await load(fixture);
  await select('caixa');
  let box = await node('caixa');
  await dragScene({ x: box.x + box.w, y: box.y + box.h }, { x: box.x + box.w + 12, y: box.y + box.h + 8 });
  after = await text();
  await checkComments('redimensionar');
  assert(after.includes('[ 20.0, 10.50 ]'));
  assert.match(after, /"size": \[ \d+(?:\.\d+)?, \d+(?:\.\d+)? \], \/\/ tamanho aprovado/);

  // Mover vários controles grava um patch de offset por alvo.
  await load(fixture);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'caixa'));
    t.selectWithModifiers(t.getScene().items.find(n => n.runtimeName === 'b'), { ctrlKey: true });
  });
  box = await node('b');
  await dragScene({ x: box.x + 10, y: box.y + 10 }, { x: box.x + 30, y: box.y + 10 });
  after = await text();
  await checkComments('mover vários');
  assert.notEqual((await data()).main.controls[1].b.offset[0], 300);
  assert(after.includes(', 10.50 ]'));
  assert(after.includes('[ 1.0, 0.50, 0.25 ]'));

  // Ctrl+D insere ao lado e copia os literais do original.
  await load(fixture);
  await select('b');
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+d');
  await p.waitForTimeout(200);
  await checkComments('duplicar');
  assert.equal((await data()).main.controls.length, 3);
  assert((await text()).includes('[ 20.0, 10.50 ]'));

  // Delete leva o que é do item e mantém o comentário do irmão.
  await load(fixture);
  await select('caixa');
  await p.locator('#canvas').focus();
  await p.keyboard.press('Delete');
  await p.waitForTimeout(200);
  await checkComments('excluir', ['// Cabecalho do arquivo', '// Rodape']);
  assert.deepEqual(Object.keys((await data()).main.controls[0]), ['b']);
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(200);
  assert.equal(await text(), fixture);

  // Mover depois no contêiner leva o trecho com o comentário colado.
  // O menu do canvas pede um controle pintado sob o ponteiro.
  await load(
    fixture.replace(
      '"type": "panel",\n          "size": [ 200',
      '"type": "image",\n          "texture": "textures/ui/Black",\n          "size": [ 200',
    ),
  );
  box = await node('caixa');
  const point = await toClient({ x: box.x + 20, y: box.y + 20 });
  await p.mouse.click(point.x, point.y, { button: 'right' });
  await p.waitForTimeout(220);
  const menu = p.locator('.canvas-context');
  await menu.locator('.canvas-submenu > button', { hasText: 'Editar' }).first().hover();
  await p.waitForTimeout(150);
  await menu.getByRole('menuitem', { name: 'Mover depois no contêiner', exact: true }).first().click();
  await p.waitForTimeout(220);
  after = await text();
  await checkComments('reordenar');
  assert.deepEqual((await data()).main.controls.map(entry => Object.keys(entry)[0]), ['b', 'caixa']);
  assert(after.indexOf('// Rodape') < after.indexOf('// Bloco principal'));
  assert(after.includes('[ 20.0, 10.50 ]') && after.includes('[ 1.0, 0.50, 0.25 ]'));

  // Agrupar e desagrupar levam o texto dos filhos.
  await load(fixture);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'caixa'));
    t.selectWithModifiers(t.getScene().items.find(n => n.runtimeName === 'b'), { ctrlKey: true });
    t.groupSelection();
  });
  await dialogButton('Aplicar').click();
  await p.waitForTimeout(250);
  await checkComments('agrupar');
  assert.deepEqual(Object.keys((await data()).main.controls[0]), ['grupo']);
  assert((await text()).includes('[ 1.0, 0.50, 0.25 ]'));
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.runtimeName === 'grupo'));
    t.ungroupSelection();
  });
  await dialogButton('Aplicar').click();
  await p.waitForTimeout(250);
  await checkComments('desagrupar');
  assert.deepEqual((await data()).main.controls.map(entry => Object.keys(entry)[0]), ['caixa', 'b']);

  // Colar acrescenta no fim sem regravar os irmãos.
  await load(fixture);
  await select('b');
  await p.evaluate(() => window.studioTest.copySelection());
  await select('main');
  await p.evaluate(() => window.studioTest.pasteSelection());
  await dialogButton('Colar controles').click();
  await p.waitForTimeout(350);
  await checkComments('colar');
  assert.equal((await data()).main.controls.length, 3);
  assert((await text()).includes('[ 20.0, 10.50 ]'));

  // Valores dinâmicos: o gesto explica e o arquivo não muda.
  const dynamic = (offset, size = [80, 40], extra = {}) =>
    JSON.stringify(
      {
        namespace: 'b',
        mv: { anim_type: 'offset', from: [10, 10], to: [100, 10], duration: 1, easing: 'linear' },
        sz: { anim_type: 'size', from: [80, 40], to: [120, 60], duration: 1 },
        main: {
          type: 'panel',
          size: [320, 180],
          controls: [
            {
              t: {
                type: 'image',
                texture: 'textures/ui/Black',
                color: [1, 0, 0],
                size,
                offset,
                anchor_from: 'top_left',
                anchor_to: 'top_left',
                ...extra,
              },
            },
          ],
        },
      },
      null,
      2,
    );
  const preview = () => p.evaluate(() => window.studioTest.activeDrag()?.last || null);
  async function moveLocked(source, wanted) {
    await load(source);
    await select('t');
    const start = await node('t'),
      middle = await dragScene(
        { x: start.x + 20, y: start.y + 15 },
        { x: start.x + 50, y: start.y + 15 },
        { middle: preview },
      );
    assert.equal(await text(), source, 'o arquivo mudou');
    assert.deepEqual(await node('t'), start, 'a prévia saltou ao soltar');
    if (middle) assert.equal(middle.x, start.x, 'a prévia moveu um eixo que não será gravado');
    assert.match(await toast(), wanted);
  }
  await moveLocked(dynamic('@b.mv'), /animação.*keyframes.*@b\.mv/);
  await moveLocked(dynamic(['$x', 10], [80, 40], { $x: 50 }), /variável.*\$x/);
  await moveLocked(dynamic(['(10 + 40)', 10]), /expressão/);
  await moveLocked(
    dynamic([10, 10], [80, 40], { bindings: [{ binding_name: '#pos', binding_name_override: '#offset' }] }),
    /dado do jogo.*#offset/,
  );

  // O eixo livre continua arrastável.
  const mixed = dynamic(['$x', 10], [80, 40], { $x: 50 });
  await load(mixed);
  await select('t');
  box = await node('t');
  await dragScene({ x: box.x + 20, y: box.y + 15 }, { x: box.x + 20, y: box.y + 35 });
  assert.equal((await data()).main.controls[0].t.offset[0], '$x');
  assert.notEqual((await data()).main.controls[0].t.offset[1], 10);

  // Alça: só o eixo mexido, e size com vínculo fica travado.
  const axes = dynamic([10, 10], ['$w', 40], { $w: 90 });
  await load(axes);
  await select('t');
  box = await node('t');
  await dragScene({ x: box.x + box.w, y: box.y + box.h / 2 }, { x: box.x + box.w + 30, y: box.y + box.h / 2 });
  assert.equal(await text(), axes);
  assert.match(await toast(), /tamanho vem de uma variável/);
  await dragScene({ x: box.x + box.w / 2, y: box.y + box.h }, { x: box.x + box.w / 2, y: box.y + box.h + 20 });
  assert.equal((await data()).main.controls[0].t.size[0], '$w');
  assert.notEqual((await data()).main.controls[0].t.size[1], 40);
  // Imagem não troca fill nem default do eixo que a pessoa não mexeu.
  for (const [size, other] of [[['50%', 'fill'], 'fill'], [['100% - 45px', 'default'], 'default']]) {
    await load(dynamic([0, 10], size));
    await select('t');
    box = await node('t');
    await dragScene({ x: box.x + box.w, y: box.y + box.h / 2 }, { x: box.x + box.w + 20, y: box.y + box.h / 2 });
    const written = (await data()).main.controls[0].t;
    assert.equal(written.size[1], other);
    assert.notEqual(written.size[0], size[0]);
    assert.deepEqual(written.offset, [0, 10]);
  }
  const bound = dynamic('@b.mv');
  await load(bound);
  await select('t');
  box = await node('t');
  await dragScene({ x: box.x + box.w, y: box.y + box.h / 2 }, { x: box.x + box.w + 30, y: box.y + box.h / 2 });
  assert.equal((await data()).main.controls[0].t.offset, '@b.mv');
  assert.notDeepEqual((await data()).main.controls[0].t.size, [80, 40]);

  // Campos do Inspector seguem a mesma regra.
  await load(dynamic('@b.mv'));
  await select('t');
  await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(item => (item.open = true)));
  assert.equal(await p.getByLabel('Posição X calculada', { exact: true }).first().isDisabled(), true);
  await load(dynamic(['$x', 10], ['fill', 'default'], { $x: 50 }));
  await select('t');
  await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(item => (item.open = true)));
  assert.equal(await p.getByLabel('Posição X calculada', { exact: true }).first().isDisabled(), true);
  assert.equal(await p.getByLabel('Posição Y calculada', { exact: true }).first().isDisabled(), false);
  const height = p.getByLabel('Altura calculada', { exact: true }).first();
  await height.fill('33');
  await height.press('Tab');
  // Grava direto, sem diálogo de confirmação (INS-014).
  await p.waitForTimeout(200);
  assert.deepEqual((await data()).main.controls[0].t.size, ['fill', 33]);

  // Desanexar da pilha: tamanho dinâmico continua dinâmico e o texto do controle vai junto.
  const pile = (child, extra = '') => `{
  // Topo
  "namespace": "f",
  "mv": { "anim_type": "offset", "from": [ 10, 10 ], "to": [ 100, 10 ], "duration": 1, "easing": "linear" },
  "main": {
    "type": "panel",
    "size": [ 300, 200 ],
    "controls": [
      // Pilha
      {
        "pilha": {
          "type": "stack_panel",
          "size": [ 200, 100 ],
          "anchor_from": "top_left",
          "anchor_to": "top_left",
          "controls": [
            // Primeiro
            { "a": { "type": "image", "texture": "textures/ui/Black", "size": [ 50, 20.0 ] } },
            // Segundo
            {
              "b": {
                "type": "image", // fundo
                "texture": "textures/ui/Black",
                "color": [ 1.0, 0.50, 0.25 ],${extra}
                ${child}
              }
            }
          ]
        }
      }
    ]
  }
}
`;
  async function detachFromPile(source) {
    await load(source);
    await select('b');
    await p.evaluate(() => document.querySelectorAll('#inspector details').forEach(item => (item.open = true)));
    await p.getByRole('button', { name: 'Desanexar preservando posição', exact: true }).first().click();
    await p.waitForTimeout(250);
  }
  const pileSize = pile('"$s": [ 60, 30 ],\n                "size": "$s"');
  await detachFromPile(pileSize);
  assert.deepEqual((await data()).main.controls.map(entry => Object.keys(entry)[0]), ['pilha', 'b']);
  assert.equal((await data()).main.controls[1].b.size, '$s');
  assert.deepEqual(comments(await text()).toSorted(), comments(pileSize).toSorted());
  assert((await text()).includes('[ 1.0, 0.50, 0.25 ]'));
  const pileOffset = pile('"size": [ 60, 30 ],\n                "offset": "@f.mv"');
  await detachFromPile(pileOffset);
  assert.equal(await text(), pileOffset);
  assert.match(await toast(), /animação.*@f\.mv/);

  // Colar com "Preservar aparência": a cópia fica com a geometria dinâmica escrita.
  await load(dynamic('@b.mv'));
  await select('t');
  await p.evaluate(() => window.studioTest.copySelection());
  await select('main');
  await p.evaluate(() => window.studioTest.pasteSelection());
  assert.match(await p.locator('dialog[open] pre').first().textContent(), /geometriaDinâmicaMantida[\s\S]*t: @b\.mv/);
  await dialogButton('Colar controles').click();
  await p.waitForTimeout(350);
  const pasted = (await data()).main.controls;
  assert.equal(pasted.length, 2);
  assert.equal(Object.values(pasted[1])[0].offset, '@b.mv');

  // Alinhar na definição compartilhada recusa antes de gravar, como nas instâncias.
  const shared = JSON.stringify(
    {
      namespace: 'b',
      base: { type: 'image', texture: 'textures/ui/Black', size: [40, 20], offset: ['$x', 10], $x: 5, anchor_from: 'top_left', anchor_to: 'top_left' },
      main: { type: 'panel', size: [320, 180], controls: [{ 'filho@b.base': {} }] },
    },
    null,
    2,
  );
  await load(shared);
  await p.evaluate(() => {
    const t = window.studioTest,
      item = t.getScene().items.find(n => n.runtimeName === 'filho');
    t.selectItem(item);
    t.selectEditingDefinition(item);
  });
  await p.locator('#smart-guides-settings').click();
  const panel = p.locator('.alignment-panel');
  await panel.waitFor();
  await panel.locator('[data-align-action=right]').click();
  await p.waitForTimeout(200);
  assert.equal(await text(), shared);
  assert.match(await panel.locator('[role=status]').textContent(), /variável.*\$x/);
  await panel.locator('[data-align-action=close]').click();

  // A instância sobrescreve offset, mas quem grava é a definição: a variável dela não vira número.
  const overridden = shared.replace('"filho@b.base": {}', '"filho@b.base": { "offset": [ 30, 30 ] }');
  await load(overridden);
  await p.evaluate(() => {
    const t = window.studioTest,
      item = t.getScene().items.find(n => n.runtimeName === 'filho');
    t.selectItem(item);
    t.selectEditingDefinition(item);
  });
  box = await node('filho');
  await dragScene({ x: box.x + 10, y: box.y + 10 }, { x: box.x + 40, y: box.y + 10 });
  assert.equal(await text(), overridden);
  assert.match(await toast(), /variável.*\$x/);
  await p.locator('#canvas').focus();
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(300);
  assert.equal(await text(), overridden);

  // Digitar no editor de código não padroniza as quebras de linha do resto do arquivo.
  async function typeIn(source, needle, typed, key) {
    await load(source, 'eol.json');
    await p.locator('#code').click();
    await p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 30000 });
    await p.waitForTimeout(400);
    await p.evaluate(needle => {
      const editor = window.studioTest.editor.workspace.editor,
        model = editor.getModel();
      editor.setPosition(model.getPositionAt(model.getValue().indexOf(needle) + needle.length));
      editor.focus();
    }, needle);
    if (key) await p.keyboard.press(key);
    else await p.keyboard.insertText(typed);
    await p.waitForTimeout(450);
    const result = await text();
    await p.locator('#visual').click();
    await p.waitForTimeout(150);
    return result;
  }
  const mixedBreaks = '{\r\n  "namespace": "t",\n  "main": {\r\n    "type": "panel" // c\n  }\r\n}\n';
  assert.equal(await typeIn(mixedBreaks, '"namespace": "t', 'x'), mixedBreaks.replace('"t"', '"tx"'));
  const bareBreaks = '{\r  "namespace": "t",\r  "main": { "type": "panel" }\r}\r';
  assert.equal(await typeIn(bareBreaks, '"namespace": "t', 'y'), bareBreaks.replace('"t"', '"ty"'));

  // Enter no fim da linha de um arquivo CRLF continua sendo CRLF.
  const windowsBreaks = '{\r\n  "namespace": "t",\r\n  "main": { "type": "panel" }\r\n}\r\n';
  const entered = await typeIn(windowsBreaks, '"namespace": "t",', '', 'Enter');
  assert.equal(entered.replace(/\r\n/g, '').includes('\r'), false, 'Enter gravou CR sozinho');
  assert.equal(entered.replace(/\r\n/g, '').includes('\n'), false, 'Enter gravou LF sozinho');
  assert.equal(entered.split('\r\n').length, windowsBreaks.split('\r\n').length + 1);

  // Arquivo real dos samples, com comentários em vários níveis.
  const samples = vanillaRoot ? path.join(vanillaRoot, 'ui/hud_screen.json') : '';
  if (existsSync(samples)) {
    const source = await fs.readFile(samples, 'utf8'),
      total = comments(source).length;
    await load(source, 'hud_screen.json');
    const chosen = await p.evaluate(() => {
      // Com a base vanilla achada, a raiz padrão é a tela, e o conteúdo chega por $screen_content,
      // que não é editável ali. root_panel declara os filhos no próprio arquivo.
      const root = document.querySelector('#root');
      root.value = 'root_panel';
      root.dispatchEvent(new Event('change', { bubbles: true }));
      const t = window.studioTest,
        item = t.getScene().items.find(n => n.editable && n.path.length > 2);
      t.selectItem(item);
      return item.runtimeName;
    });
    assert(chosen);
    await p.locator('#canvas').focus();
    await p.keyboard.press('Control+d');
    await p.waitForTimeout(350);
    assert(comments(await text()).length >= total, 'duplicar perdeu comentários do hud_screen');
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(350);
    assert.equal(await text(), source);
  } else console.log('Parte dos samples bloqueada pelo ambiente: defina STUDIO_SAMPLES.');

  assert.deepEqual(errors, []);
  console.log('PASS gravação mínima no app: desenhar, mover, redimensionar, duplicar, excluir, reordenar, agrupar, colar, valores dinâmicos e quebras de linha');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(window => window.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}
