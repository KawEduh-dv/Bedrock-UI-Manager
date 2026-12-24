// FID-01: a textura derivada sai igual ao que a prévia desenha. Sem modo escolhido no editor, a
// imagem segue a regra nativa: proporcional e centralizada, ou esticada com fill ou keep_ratio
// false. Cada controle passa pelo fluxo real: clique no canvas, painel Transformações, Aplicar e
// confirmação do caminho. O PNG gravado no pack é comparado, ponto a ponto, com o canvas.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  GREEN,
  RED,
  clickControl,
  createPack,
  image,
  launch,
  near,
  openFromExplorer,
  openPack,
  png,
  sleep,
  tempDir,
  until,
} from './resource-watch-fixture.js';

// Canto marcado: esticar, centralizar e cobrir deixam esse canto em lugares diferentes.
const marked = (x, y) => (x < 8 && y < 8 ? GREEN : RED);
const wide = { size: [160, 40] };
const controls = {
  padrao: { ...wide },
  esticada: { ...wide, fill: true },
  livre: { ...wide, keep_ratio: false },
  alta: { size: [40, 120] },
  escolhida: { ...wide },
  cobrir: { ...wide },
  ladrilhada: { size: [96, 32], tiled: true },
  sem_uv: { size: [40, 40], uv: [], uv_size: [] },
};
const offsets = {
  padrao: [4, 4],
  esticada: [4, 48],
  livre: [4, 92],
  alta: [176, 4],
  escolhida: [4, 136],
  cobrir: [4, 180],
  ladrilhada: [176, 136],
  sem_uv: [228, 4],
};
const root = await tempDir('derivar');
await createPack(
  root,
  'derivar',
  {
    'main.json': {
      namespace: 'derivar',
      main: {
        type: 'panel',
        size: [320, 240],
        controls: Object.entries(controls).map(([name, extra]) =>
          image(name, 'textures/ui/marcada', ...offsets[name], extra),
        ),
      },
    },
  },
  { 'textures/ui/marcada.png': png(marked, 32, 32) },
);

const session = await launch('derivar'),
  { p } = session;
// O que o canvas mostra numa grade de pontos do controle: 'r', 'g' ou '.', para o que não é imagem.
const previewGrid = async (name, columns, rows) => {
  // A moldura de seleção é desenhada no mesmo canvas, então a leitura é feita no modo limpo.
  const clean = checked =>
    p.evaluate(checked => {
      const box = document.getElementById('clean');
      box.checked = checked;
      box.dispatchEvent(new Event('change'));
    }, checked);
  await clean(true);
  await sleep(200);
  const grid = await readGrid(name, columns, rows);
  await clean(false);
  await sleep(100);
  return grid;
};
const readGrid = (name, columns, rows) =>
  p.evaluate(
    ([name, columns, rows]) => {
      const t = window.studioTest,
        preview = t.getPreview(),
        n = t.getScene().items.find(item => item.name === name),
        m = preview.coordinates().drawing,
        context = preview.canvas.getContext('2d'),
        grid = [];
      for (let row = 0; row < rows; row++) {
        let line = '';
        for (let column = 0; column < columns; column++) {
          const x = n.x + ((column + 0.5) / columns) * n.w,
            y = n.y + ((row + 0.5) / rows) * n.h,
            [r, g, b] = context.getImageData(Math.floor(x * m[0] + m[4]), Math.floor(y * m[3] + m[5]), 1, 1).data;
          line += r > 200 && g < 60 && b < 60 ? 'r' : g > 200 && r < 60 && b < 60 ? 'g' : '.';
        }
        grid.push(line);
      }
      return grid;
    },
    [name, columns, rows],
  );
// O mesmo, lido do arquivo gravado, onde o que não é imagem é transparente.
const fileGrid = (bytes, columns, rows) =>
  p.evaluate(
    async ([base64, columns, rows]) => {
      const bitmap = new Image();
      bitmap.src = 'data:image/png;base64,' + base64;
      await bitmap.decode();
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.naturalWidth;
      canvas.height = bitmap.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const grid = [];
      for (let row = 0; row < rows; row++) {
        let line = '';
        for (let column = 0; column < columns; column++) {
          const x = Math.floor(((column + 0.5) / columns) * canvas.width),
            y = Math.floor(((row + 0.5) / rows) * canvas.height),
            [r, g, , a] = context.getImageData(x, y, 1, 1).data;
          line += a < 8 ? '.' : g > 200 ? 'g' : r > 200 ? 'r' : '?';
        }
        grid.push(line);
      }
      return { grid, width: canvas.width, height: canvas.height };
    },
    [bytes.toString('base64'), columns, rows],
  );
const documentTexture = name =>
  p.evaluate(name => {
    const row = window.studioTest
      .getDocument()
      .data.main.controls.find(control => Object.keys(control)[0] === name);
    return row[name].texture;
  }, name);
const painted = (name, x, y) =>
  p.evaluate(
    ([name, x, y]) => {
      const t = window.studioTest,
        n = t.getScene().items.find(item => item.name === name);
      return t.getPreview().painted(n, { x: n.x + x * n.w, y: n.y + y * n.h });
    },
    [name, x, y],
  );
async function openTransformations(name) {
  await clickControl(p, name);
  const summary = p.locator('summary', { hasText: 'Transformações · imagem' }).first();
  await summary.waitFor({ timeout: 8000 });
  await summary.scrollIntoViewIfNeeded();
  if (!(await summary.evaluate(node => node.parentElement.open))) await summary.click();
}
async function derive(name) {
  await p.getByRole('button', { name: 'Aplicar à textura e ao JSON' }).first().click();
  const dialog = p.locator('dialog.texture-editor-save-path');
  await dialog.waitFor({ timeout: 8000 });
  await dialog.locator('input').fill('textures/ui/derivada_' + name + '.png');
  await dialog.locator('button[aria-label="Confirmar caminho e salvar"]').click();
  await until(async () => (await documentTexture(name)) === 'textures/ui/derivada_' + name, 8000);
  assert.equal(await documentTexture(name), 'textures/ui/derivada_' + name, name + ': o JSON não mudou');
  return fs.readFile(path.join(root, 'textures', 'ui', 'derivada_' + name + '.png'));
}

try {
  await openPack(session, root);
  await openFromExplorer(session, 'main.json');
  assert.ok(await until(async () => near((await previewPixel('padrao')), RED), 6000), 'a imagem não apareceu');

  // Sem escolha no editor, o desenho e o clique seguem a regra nativa.
  assert.equal(await painted('padrao', 0.5, 0.5), true, 'centro da imagem proporcional');
  assert.equal(await painted('padrao', 0.1, 0.5), false, 'margem transparente da imagem proporcional');
  assert.equal(await painted('esticada', 0.1, 0.5), true, 'fill: toda a caixa é imagem');
  assert.equal(await painted('livre', 0.1, 0.5), true, 'keep_ratio false: toda a caixa é imagem');

  // Modelos nativos usam uv vazio: a imagem aparece, então o clique tem de achá-la.
  assert.equal(await painted('sem_uv', 0.5, 0.5), true, 'uv vazio: o centro da imagem pode ser clicado');

  const expected = {
    // 32x32 em 160x40: 40x40 centralizado, com o canto verde em 10x10.
    padrao: { size: [160, 40], columns: 16, rows: 8, left: 6, right: 10 },
    esticada: { size: [160, 40], columns: 16, rows: 8, left: 0, right: 16 },
    livre: { size: [160, 40], columns: 16, rows: 8, left: 0, right: 16 },
    alta: { size: [40, 120], columns: 8, rows: 24, top: 8, bottom: 16 },
    // Ladrilho de 32 px em 96: três repetições, com o canto verde em cada uma.
    ladrilhada: { size: [96, 32], columns: 12, rows: 4, left: 0, right: 12 },
    sem_uv: { size: [40, 40], columns: 8, rows: 8, left: 0, right: 8 },
  };
  for (const [name, rule] of Object.entries(expected)) {
    const before = await previewGrid(name, rule.columns, rule.rows);
    await openTransformations(name);
    const file = await fileGrid(await derive(name), rule.columns, rule.rows);
    assert.deepEqual([file.width, file.height], rule.size, name + ': tamanho do PNG');
    assert.deepEqual(file.grid, before, name + ': o PNG não é o que a prévia desenhava');
    const filled = file.grid.map(line => line.replace(/\.+$/, '').search(/[rg]/));
    if (rule.left !== undefined) {
      assert.equal(Math.min(...filled.filter(x => x >= 0)), rule.left, name + ': início da imagem no PNG');
      assert.equal(file.grid[0].replace(/\.+$/, '').length, rule.right, name + ': fim da imagem no PNG');
    } else {
      assert.equal(file.grid.findIndex(line => /[rg]/.test(line)), rule.top, name + ': topo da imagem no PNG');
      assert.equal(file.grid.findLastIndex(line => /[rg]/.test(line)) + 1, rule.bottom, name + ': base da imagem no PNG');
    }
    await sleep(300);
    assert.deepEqual(
      await previewGrid(name, rule.columns, rule.rows),
      before,
      name + ': a prévia mudou depois de aplicar',
    );
  }

  // A escolha feita no painel vale nos três pontos, como antes.
  for (const [name, mode] of [
    ['escolhida', 'stretch'],
    ['cobrir', 'cover'],
  ]) {
    await openTransformations(name);
    await p.getByRole('combobox', { name: 'Dimensionamento da imagem' }).first().selectOption(mode);
    await sleep(200);
    const before = await previewGrid(name, 16, 8);
    await openTransformations(name);
    const file = await fileGrid(await derive(name), 16, 8);
    assert.deepEqual(file.grid, before, name + ': o PNG não é o que a prévia desenhava');
    assert.equal(/\./.test(before.join('')), false, name + ': o modo escolhido preenche a caixa');
  }
  assert.deepEqual(session.errors, [], 'erro de página durante a derivação');
  console.log('ok: a textura derivada sai igual à prévia em cada modo de imagem');
} finally {
  await session.close();
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}

async function previewPixel(name) {
  return p.evaluate(name => {
    const t = window.studioTest,
      preview = t.getPreview(),
      n = t.getScene().items.find(item => item.name === name),
      m = preview.coordinates().drawing,
      x = Math.floor((n.x + n.w / 2) * m[0] + m[4]),
      y = Math.floor((n.y + n.h / 2) * m[3] + m[5]);
    return [...preview.canvas.getContext('2d').getImageData(x, y, 1, 1).data];
  }, name);
}
