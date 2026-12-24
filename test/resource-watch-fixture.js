// Apoio dos testes de interface de texturas e vigilância de arquivos. Não é um teste.
import { _electron } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export const RED = [255, 0, 0],
  GREEN = [0, 255, 0],
  BLUE = [0, 0, 255],
  YELLOW = [255, 255, 0];

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = bytes => {
  let c = 0xffffffff;
  for (const byte of bytes) c = table[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (name, data) => {
  const tag = Buffer.from(name),
    size = Buffer.alloc(4),
    sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(Buffer.concat([tag, data])));
  return Buffer.concat([size, tag, data, sum]);
};
// PNG sólido; `color` também pode ser (x, y) => [r, g, b, a].
export function png(color, width = 16, height = 16) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = typeof color === 'function' ? color(x, y) : color;
      raw.set([c[0], c[1], c[2], c[3] ?? 255], y * (width * 4 + 1) + 1 + x * 4);
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
// TGA true-color sem compressão, origem no canto inferior esquerdo.
export function tga(color, width = 16, height = 16) {
  const head = Buffer.alloc(18);
  head[2] = 2;
  head.writeUInt16LE(width, 12);
  head.writeUInt16LE(height, 14);
  head[16] = 32;
  head[17] = 8;
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([color[2], color[1], color[0], color[3] ?? 255], i * 4);
  return Buffer.concat([head, data]);
}
export async function write(root, relative, bytes) {
  const file = path.join(root, relative);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, bytes);
  return file;
}
// Salvamento atômico como o de muitos editores: arquivo temporário e troca por rename.
export async function writeAtomic(file, bytes) {
  const temporary = file + '.tmp~';
  await fs.writeFile(temporary, bytes);
  await fs.rename(temporary, file);
}
export const image = (name, texture, x, y, extra = {}) => ({
  [name]: {
    type: 'image',
    texture,
    size: [32, 32],
    offset: [x, y],
    anchor_from: 'top_left',
    anchor_to: 'top_left',
    ...extra,
  },
});
export const manifest = name =>
  JSON.stringify({
    format_version: 2,
    header: {
      name,
      uuid: '11111111-1111-4111-8111-11111111' + Math.floor(1000 + Math.random() * 8999),
      version: [1, 0, 0],
      min_engine_version: [1, 20, 0],
    },
    modules: [{ type: 'resources', uuid: '21111111-1111-4111-8111-111111111111', version: [1, 0, 0] }],
  });
export const tempDir = tag => fs.mkdtemp(path.join(os.tmpdir(), 'bui-tex-' + tag + '-'));
// Cria um pack com manifest, catálogo de UI e os arquivos pedidos.
export async function createPack(root, name, documents, files = {}) {
  await write(root, 'manifest.json', manifest(name));
  await write(
    root,
    'ui/_ui_defs.json',
    JSON.stringify({ ui_defs: Object.keys(documents).map(file => 'ui/' + file) }),
  );
  for (const [file, data] of Object.entries(documents)) await write(root, 'ui/' + file, JSON.stringify(data));
  for (const [file, bytes] of Object.entries(files)) await write(root, file, bytes);
}
// `profile` reabre um perfil existente, que fica para quem o criou apagar.
export async function launch(tag, { profile: kept } = {}) {
  const profile = kept ?? (await tempDir('profile-' + tag)),
    env = { ...process.env, STUDIO_TEST: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({ args: ['.', '--user-data-dir=' + profile], env, timeout: 120000 }),
    p = await app.firstWindow(),
    errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 90000 });
  // requestAnimationFrame só avança com a janela visível.
  await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.showInactive();
    win.setSize(1500, 950);
    win.webContents.setBackgroundThrottling(false);
  });
  await p.evaluate(() => window.studioTest.settings.set('language', 'pt-BR'));
  return {
    app,
    p,
    profile,
    errors,
    close: async () => {
      await app
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(win => win.destroy()))
        .catch(() => {});
      await app.close().catch(() => {});
      if (!kept) await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
    },
  };
}
export async function chooseFolder(app, root) {
  await app.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [root] });
  }, root);
}
// Abre o pack pelo botão real; só o seletor nativo do sistema é substituído.
export async function openPack(session, root) {
  await chooseFolder(session.app, root);
  const real = await fs.realpath(root);
  await session.p.locator('#folder').click({ force: true });
  await session.p.waitForFunction(root => window.studioTest.assets.root === root, real, { timeout: 30000 });
  await sleep(250);
}
export async function expandExplorer(p) {
  for (let pass = 0; pass < 4; pass++) {
    const opened = await p.evaluate(() => {
      const closed = [...document.querySelectorAll('#files .addon-file-row.is-folder')].filter(
        row => row.getAttribute('aria-expanded') === 'false',
      );
      closed.forEach(row => row.click());
      return closed.length;
    });
    if (!opened) break;
    await sleep(120);
  }
}
export const explorerRows = async p => {
  await expandExplorer(p);
  return p.evaluate(() =>
    [...document.querySelectorAll('#files .addon-file-row.is-file')].map(row => row.textContent.trim()),
  );
};
// Clica na linha do Explorador como a pessoa faz.
export async function openFromExplorer(session, name) {
  const { p } = session;
  await expandExplorer(p);
  await p.locator('#files .addon-file-row.is-file').filter({ hasText: name }).first().click();
  await p.waitForFunction(name => window.studioTest.getDocument()?.name === name, name, { timeout: 20000 });
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
  await sleep(150);
}
export async function openTab(session, name) {
  const { p } = session;
  await p.locator('#tabs button', { hasText: name }).first().click();
  await p.waitForFunction(name => window.studioTest.getDocument()?.name === name, name);
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
}
// O que a pessoa vê: o pixel do canvas no centro do controle.
export const pixel = (p, name) =>
  p.evaluate(name => {
    const t = window.studioTest,
      preview = t.getPreview(),
      n = t
        .getScene()
        .items.find(
          item =>
            item.name === name ||
            item.runtimeName === name ||
            String(item.name).split('@')[0] === name ||
            String(item.name).split('.').at(-1) === name,
        );
    if (!n) return { error: 'sem controle ' + name };
    const m = preview.coordinates().drawing,
      x = Math.floor((n.x + n.w / 2) * m[0] + m[4]),
      y = Math.floor((n.y + n.h / 2) * m[3] + m[5]),
      data = preview.canvas.getContext('2d').getImageData(x, y, 1, 1).data;
    return { rgba: [...data], texture: n.value.texture };
  }, name);
// Clica no controle como a pessoa faz, no meio dele no canvas.
export async function clickControl(p, name) {
  const point = await p.evaluate(name => {
    const t = window.studioTest,
      n = t.getScene().items.find(item => item.name === name);
    return t
      .getPreview()
      .coordinates()
      .toClient({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
  }, name);
  await p.mouse.click(point.x, point.y);
  await sleep(250);
}
// O primeiro pixel do que um <img> mostra, relendo o src atual.
export const imagePixel = (p, selector) =>
  p.evaluate(async selector => {
    const element = document.querySelector(selector);
    if (!element?.src) return null;
    const image = new Image();
    image.src = element.src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return [...context.getImageData(0, 0, 1, 1).data];
  }, selector);
export const showsImage = (p, selector, color, ms) =>
  until(async () => near(await imagePixel(p, selector), color), ms);
// O primeiro pixel do rascunho aberto no editor interno.
export const draftPixel = p =>
  p.evaluate(() => {
    const { model } = window.studioTest.textureEditor;
    return { rgba: [...model.composite().slice(0, 4)], dirty: model.dirty, layers: model.layers.length };
  });
export const textureState = (p, reference) =>
  p.evaluate(reference => {
    const assets = window.studioTest.assets,
      image = assets.images.get(reference);
    return {
      path: assets.texturePath(reference) || null,
      status: assets.imageStatus.get(reference) || null,
      natural: image ? [image.naturalWidth, image.naturalHeight] : null,
    };
  }, reference);
export async function until(check, ms = 4000, step = 60) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await check();
    if (last) return last;
    await sleep(step);
  }
  return last;
}
export const near = (a, b, tolerance = 6) =>
  Array.isArray(a) && a.slice(0, 3).every((value, index) => Math.abs(value - b[index]) <= tolerance);
export const showsColor = (p, name, color, ms) =>
  until(async () => near((await pixel(p, name)).rgba, color), ms);
// Ladrilho preto e magenta que marca uma textura sem imagem.
export const isErrorTile = rgba => near(rgba, [5, 5, 5], 10) || near(rgba, [224, 0, 224], 10);
// Trava o arquivo com compartilhamento nenhum, como faz um editor durante a gravação.
export function lockFile(file, { holdMs, bytesFrom = null }) {
  const quoted = text => "'" + text.replaceAll("'", "''") + "'",
    writing = bytesFrom
      ? '$b=[IO.File]::ReadAllBytes(' +
        quoted(bytesFrom) +
        ');$f.SetLength(0);$f.Write($b,0,$b.Length);$f.Flush();'
      : '';
  const child = spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      '$f=[IO.File]::Open(' +
        quoted(file) +
        ",'Open','ReadWrite','None');" +
        writing +
        "Write-Output 'travado';Start-Sleep -Milliseconds " +
        holdMs +
        ';$f.Close()',
    ],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const locked = new Promise(resolve => child.stdout.once('data', resolve)),
    released = new Promise(resolve => child.on('exit', resolve));
  return { locked, released };
}
