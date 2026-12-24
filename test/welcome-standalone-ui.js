// UX-18: sem a base vanilla, o documento de boas-vindas não usa textura nem referência do jogo e
// abre sem avisos. Com a base, continua o exemplo com a moldura e o botão do jogo.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bui-welcome-')));
const documents = path.join(temp, 'Documentos'),
  home = path.join(temp, 'casa');
await fs.mkdir(documents, { recursive: true });
await fs.mkdir(home, { recursive: true });

// Base sintética mínima (D65): o teste não depende dos samples da máquina.
async function fixture() {
  const pack = path.join(temp, 'base', 'resource_pack'),
    ui = path.join(pack, 'ui');
  await fs.mkdir(ui, { recursive: true });
  const files = ['ui_common', 'hud_screen', 'inventory_screen', 'start_screen'].map(name => `ui/${name}.json`);
  await fs.writeFile(path.join(ui, '_ui_defs.json'), JSON.stringify({ ui_defs: files }));
  await Promise.all(
    files.map((file, i) =>
      fs.writeFile(path.join(pack, file), JSON.stringify({ namespace: 'base_' + i, main: { type: 'panel' } })),
    ),
  );
  return path.join(temp, 'base');
}
const environment = extra => {
  const env = { ...process.env, STUDIO_TEST: '1', STUDIO_TEST_DOCUMENTS: documents, USERPROFILE: home, HOME: home, ...extra };
  for (const name of ['ELECTRON_RUN_AS_NODE', 'OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) delete env[name];
  if (!extra?.STUDIO_SAMPLES) delete env.STUDIO_SAMPLES;
  return env;
};
async function welcome(env, profile) {
  const app = await _electron.launch({
    args: ['test/redirected-documents-main.cjs', '--user-data-dir=' + path.join(temp, profile)],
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
        issues: t.diagnosticCache
          .get(document, t.registry, t.assets)
          .filter(issue => issue.severity !== 'info')
          .map(issue => issue.severity + ': ' + issue.message),
        warnings: (t.getScene()?.warnings || []).map(w => w.message || String(w)),
      };
    });
    return { ...result, errors };
  } finally {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
    await app.close().catch(() => {});
  }
}
try {
  const missing = await welcome(environment(), 'sem-base');
  assert.equal(missing.files, 0, 'o teste precisava rodar sem base');
  assert.equal(missing.name, 'bem_vindo.json');
  assert.doesNotMatch(missing.text, /textures\//, 'boas-vindas sem base usa textura do jogo');
  assert.doesNotMatch(missing.text, /"[^"]+@[^"]+"/, 'boas-vindas sem base usa referência do jogo');
  assert.deepEqual(missing.issues, [], 'boas-vindas sem base abre com avisos');
  assert.deepEqual(missing.warnings, [], 'boas-vindas sem base abre com avisos da prévia');
  assert.equal(missing.dirty, false, 'trocar o exemplo não pode contar como alteração');
  assert.equal(missing.undo, 0, 'trocar o exemplo não pode entrar no Desfazer');
  assert.deepEqual(missing.errors, []);

  const present = await welcome(environment({ STUDIO_SAMPLES: await fixture() }), 'com-base');
  assert.ok(present.files > 0, 'a base sintética não carregou');
  assert.match(present.text, /common_buttons\.light_text_button/, 'com a base, o exemplo do jogo continua');
  assert.deepEqual(present.errors, []);
  console.log('welcome-standalone-ui ok');
} finally {
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
