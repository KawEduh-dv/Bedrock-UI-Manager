// Aba sem alterações acompanha o disco: o que a pessoa vê tem de ser o mesmo texto que o documento
// tem. Se o editor de código ficar com a versão velha, digitar nele traz essa versão de volta e
// Ctrl+S apaga em silêncio o que mudou fora do aplicativo.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-aba-limpa-ui-ação-'))),
  pack = path.join(temp, 'pack');
await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
await fs.writeFile(
  path.join(pack, 'manifest.json'),
  JSON.stringify({
    format_version: 2,
    header: { name: 'P', uuid: '6a0f1a52-0000-4000-8000-000000000001', version: [1, 0, 0] },
    modules: [{ type: 'resources', uuid: '6a0f1a52-0000-4000-8000-000000000002', version: [1, 0, 0] }],
  }),
);
const body = text =>
  JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2) + '\n';
const latin1 = Buffer.concat([
  Buffer.from('{"namespace":"t","main":{"type":"label","text":"caf'),
  Buffer.from([0xe9]),
  Buffer.from('","size":[100,20]}}\n'),
]);
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const stubOpen = files =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
const open = async file => {
  await p.evaluate(() => {
    window.studioTest.preparation.watching = null;
  });
  await stubOpen([file]);
  await p.locator('#open').click();
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument()?.name === name && !document.querySelector('dialog.operation-preview[open]'),
    path.basename(file),
    { timeout: 60000 },
  );
  // O observador do arquivo liga no fim do preparo da aba.
  await p.waitForFunction(() => window.studioTest.preparation.watching, null, { timeout: 30000 });
};
const shown = () =>
  p.evaluate(() => {
    const t = window.studioTest,
      { editor, monaco } = t.editor.workspace;
    return {
      document: t.getDocument().text,
      code: editor.getModel().getValue(),
      locked: editor.getOption(monaco.editor.EditorOption.readOnly),
      preview: t.getScene().items.find(item => item.name === 'main')?.value.text,
    };
  });
const followed = (value, timeout = 15000) =>
  p.waitForFunction(value => window.studioTest.getDocument().text.includes(value), value, { timeout });
const typeInCode = text =>
  p.evaluate(text => {
    const { editor } = window.studioTest.editor.workspace;
    editor.setPosition({ lineNumber: 1, column: 2 });
    editor.trigger('teste', 'type', { text });
  }, text);
async function assertFollows(file, text) {
  await followed(text);
  await p.waitForFunction(
    text => window.studioTest.editor.workspace.editor.getModel().getValue().includes(text),
    text,
    { timeout: 10000 },
  );
  const view = await shown();
  assert.equal(view.code, view.document, 'o editor de código ficou com outro texto');
  assert.equal(view.preview, text, 'a prévia ficou com o texto velho');
  assert.equal(view.locked, false);
  await typeInCode(' ');
  await p.waitForFunction(() => window.studioTest.getDocument().dirty);
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty, null, { timeout: 15000 });
  const disk = await fs.readFile(file, 'utf8');
  assert(disk.includes(text), 'a versão de fora do aplicativo foi perdida: ' + disk);
  assert(!disk.includes('\r'), 'o fim de linha do arquivo mudou sem ninguém pedir');
  assert(!disk.includes('�'));
}
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(async () => {
    const t = window.studioTest;
    t.settings.set('preload', false);
    await t.editor.ensure();
  });
  await p.locator('#code').click();

  // JSON solto: nenhum recurso de pack muda, e mesmo assim a aba mudou.
  const loose = path.join(temp, 'solto.json');
  await fs.writeFile(loose, body('Original'));
  await open(loose);
  await fs.writeFile(loose, body('Externo solto'));
  await assertFollows(loose, 'Externo solto');

  // Salvar como: o observador vai junto para o arquivo novo.
  const moved = path.join(temp, 'movido.json');
  await p.evaluate(() => {
    window.studioTest.preparation.watching = null;
  });
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, moved);
  await p.locator('#status').click();
  await p.keyboard.press('Control+Shift+S');
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'movido.json', null, { timeout: 20000 });
  await p.waitForFunction(() => window.studioTest.preparation.watching, null, { timeout: 30000 });
  await fs.writeFile(moved, body('Externo movido'));
  await assertFollows(moved, 'Externo movido');

  // Arquivo que abriu travado e ficou legível: o editor de código estava somente leitura.
  const locked = path.join(temp, 'travado.json');
  await fs.writeFile(locked, latin1);
  await open(locked);
  assert.equal((await shown()).locked, true);
  await fs.writeFile(locked, body('Corrigido solto'));
  await assertFollows(locked, 'Corrigido solto');

  // Arquivo que abriu quebrado: não tem o que preparar, mas o conserto feito fora tem de aparecer.
  const broken = path.join(temp, 'quebrado.json');
  await fs.writeFile(broken, '{ "namespace": ');
  await open(broken);
  await fs.writeFile(broken, body('Consertado fora'));
  await assertFollows(broken, 'Consertado fora');

  // O mesmo dentro de um pack, onde o texto do recurso muda junto.
  const inPack = path.join(pack, 'ui', 'travado.json');
  await fs.writeFile(inPack, latin1);
  await stubOpen([pack]);
  await p.locator('#folder').click();
  await p.waitForFunction(root => window.studioTest.assets?.root === root, pack, { timeout: 60000 });
  await open(inPack);
  assert.equal((await shown()).locked, true);
  await fs.writeFile(inPack, body('Corrigido no pack'));
  await assertFollows(inPack, 'Corrigido no pack');

  console.log('PASS aba sem alterações acompanha o disco no editor de código e na prévia');
} finally {
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true }).catch(() => {});
}
