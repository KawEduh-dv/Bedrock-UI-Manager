// UX-36: a base vanilla existe mas não pode ser lida (aqui, pasta grande demais para a varredura).
// O exemplo de boas-vindas deve virar o que não depende do jogo, e o aviso deve dizer que a base
// foi achada mas não lida, oferecendo escolher outra pasta.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-welcome-unreadable-')));
const documents = path.join(temp, 'Documentos'),
  home = path.join(temp, 'casa');
await fs.mkdir(documents, { recursive: true });
await fs.mkdir(home, { recursive: true });

// Base sintética (D65) com mais arquivos que o limite da varredura (40000): findResourcePack a
// encontra, mas a leitura da pasta falha.
async function unreadableBase() {
  const pack = path.join(temp, 'base', 'resource_pack'),
    ui = path.join(pack, 'ui'),
    filler = path.join(pack, 'textures', 'muitos');
  await fs.mkdir(ui, { recursive: true });
  await fs.mkdir(filler, { recursive: true });
  const files = ['ui_common', 'hud_screen', 'inventory_screen', 'start_screen'].map(name => `ui/${name}.json`);
  await fs.writeFile(path.join(ui, '_ui_defs.json'), JSON.stringify({ ui_defs: files }));
  await Promise.all(
    files.map((file, i) =>
      fs.writeFile(path.join(pack, file), JSON.stringify({ namespace: 'base_' + i, main: { type: 'panel' } })),
    ),
  );
  for (let i = 0; i < 40001; i += 500)
    await Promise.all(
      Array.from({ length: Math.min(500, 40001 - i) }, (_, k) => fs.writeFile(path.join(filler, `f${i + k}.json`), '{}')),
    );
  return path.join(temp, 'base');
}
const env = { ...process.env, STUDIO_TEST: '1', STUDIO_TEST_DOCUMENTS: documents, USERPROFILE: home, HOME: home };
for (const name of ['ELECTRON_RUN_AS_NODE', 'OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) delete env[name];
try {
  env.STUDIO_SAMPLES = await unreadableBase();
  const app = await _electron.launch({
    args: ['test/redirected-documents-main.cjs', '--user-data-dir=' + path.join(temp, 'perfil')],
    env,
    timeout: 120000,
  });
  try {
    const p = await app.firstWindow(),
      errors = [];
    p.on('pageerror', error => errors.push(error.message));
    await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    const result = await p.evaluate(() => {
      const t = window.studioTest,
        document = t.getDocument();
      return {
        name: document.name,
        text: document.text,
        dirty: document.dirty,
        undo: document.undoStack.length,
        files: t.assets.files.length,
        notice: window.document.querySelector('#vanilla-base-notice h2')?.textContent || '',
        choose: !!window.document.querySelector('#vanilla-base-notice button.primary'),
      };
    });
    assert.equal(result.files, 0, 'a base grande demais foi lida');
    assert.equal(result.name, 'bem_vindo.json');
    assert.doesNotMatch(result.text, /textures\//, 'boas-vindas com base ilegível usa textura do jogo');
    assert.doesNotMatch(result.text, /"[^"]+@[^"]+"/, 'boas-vindas com base ilegível usa referência do jogo');
    assert.equal(result.dirty, false);
    assert.equal(result.undo, 0);
    assert.match(result.notice, /não pôde ser lida/, 'aviso: ' + result.notice);
    assert.ok(result.choose, 'o aviso não oferece escolher outra pasta');
    assert.deepEqual(errors, []);
    console.log('welcome-unreadable-base-ui ok');
  } finally {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
    await app.close().catch(() => {});
  }
} finally {
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
