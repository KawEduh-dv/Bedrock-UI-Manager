// DADOS-01: abrir, salvar e exportar arquivos em cada codificação pelo fluxo real.
// Bytes do disco, .bak e entradas de ZIP e pasta são comparados com o arquivo original.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-encoding-ç-'))),
  pack = path.join(temp, 'Pack Ação 日本語'),
  failures = [];
const check = (name, ok, detail = '') => {
  console.log((ok ? 'ok   ' : 'FALHA ') + name + (!ok && detail !== '' ? ' :: ' + JSON.stringify(detail) : ''));
  if (!ok) failures.push(name);
};
const json = text =>
  '{\r\n  "namespace": "t",\r\n  "main": { "type": "label", "text": "' +
  text +
  '", "size": [100, 20] }\r\n}\r\n';
const unicode = json('Ação §aé 日本語 🧪'),
  accents = json('Ação §aé'),
  marked = (mark, data) => Buffer.concat([Buffer.from(mark), data]);
const readable = [
  ['utf8.json', Buffer.from(unicode)],
  ['utf8_bom.json', marked([0xef, 0xbb, 0xbf], Buffer.from(unicode))],
  ['utf16le.json', marked([0xff, 0xfe], Buffer.from(unicode, 'utf16le'))],
  ['utf16be.json', marked([0xfe, 0xff], Buffer.from(unicode, 'utf16le').swap16())],
];
const unreadable = [
  ['latin1.json', Buffer.from(accents, 'latin1')],
  ['binario.json', await fs.readFile('public/branding/icon-64.png')],
];
await fs.mkdir(path.join(pack, 'ui'), { recursive: true });
await fs.mkdir(path.join(pack, 'texts'), { recursive: true });
await fs.writeFile(
  path.join(pack, 'manifest.json'),
  JSON.stringify({
    format_version: 2,
    header: { name: 'Codificações', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
    modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
  }),
);
// D8: exportar recusa pack com JSON inválido, e um binário em ui/ é JSON inválido. Ele só entra no pack
// depois das exportações que conferem bytes, e a recusa dele tem caso próprio.
const lateBinary = 'binario.json';
for (const [name, bytes] of [...readable, ...unreadable])
  if (name !== lateBinary) await fs.writeFile(path.join(pack, 'ui', name), bytes);
const langFile = path.join(pack, 'texts', 'pt_BR.lang'),
  langBytes = Buffer.from('menu.play=Início\n', 'latin1');
await fs.writeFile(langFile, langBytes);

const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const exists = file =>
  fs.stat(file).then(
    () => true,
    () => false,
  );
const stubOpen = files =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
const stubSave = file =>
  app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, file);
const pressSave = async () => {
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
  await p.waitForTimeout(350);
};
const open = async name => {
  await stubOpen([path.join(pack, 'ui', name)]);
  await p.locator('#open').click();
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument()?.name === name &&
      !document.querySelector('dialog.operation-preview[open]'),
    name,
    { timeout: 60000 },
  );
  await p.waitForTimeout(150);
};
const closeTab = async () => {
  await p.evaluate(() => {
    window.confirm = () => true;
  });
  await p.locator('#tabs button.active .tab-close').click();
  await p.waitForTimeout(100);
};
const documentState = () =>
  p.evaluate(() => {
    const d = window.studioTest.getDocument();
    return { text: d.text, valid: d.valid, readOnly: d.readOnly, dirty: d.dirty };
  });
const editDocument = value =>
  p.evaluate(value => {
    const t = window.studioTest,
      d = t.getDocument();
    d.edit(['main', 'text'], value);
    t.render();
  }, value);
const exportZip = async label => {
  const target = path.join(temp, label + '.zip');
  await stubSave(target);
  await p.evaluate(() => document.getElementById('export-zip').click());
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click({ timeout: 30000 });
  for (let i = 0; i < 100 && !(await exists(target)); i++) await p.waitForTimeout(100);
  await p.waitForTimeout(100);
  return unzipSync(new Uint8Array(await fs.readFile(target)));
};
// A recusa vem do processo principal, depois de Continuar, e chega como aviso.
const refusedZip = async label => {
  const target = path.join(temp, label + '.zip');
  await stubSave(target);
  await p.evaluate(() => {
    document.getElementById('toast').textContent = '';
    document.getElementById('export-zip').click();
  });
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click({ timeout: 30000 });
  await p
    .waitForFunction(() => /JSON inválido/.test(document.getElementById('toast').textContent), null, { timeout: 30000 })
    .catch(() => {});
  return { written: await exists(target), message: await p.locator('#toast').textContent() };
};
const exportFolder = async () => {
  const parent = await fs.mkdtemp(path.join(temp, 'pasta-'));
  await stubOpen([parent]);
  await p.evaluate(() => document.getElementById('export-folder').click());
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click({ timeout: 30000 });
  for (let i = 0; i < 100 && !(await fs.readdir(parent)).length; i++) await p.waitForTimeout(100);
  const [child] = await fs.readdir(parent);
  if (!child) throw Error('Exportação para pasta não terminou: ' + (await p.locator('#toast').textContent()));
  await p.waitForFunction(() => /Pasta exportada/.test(document.getElementById('toast').textContent), null, {
    timeout: 10000,
  });
  await p.evaluate(() => {
    document.getElementById('toast').textContent = '';
  });
  return path.join(parent, child);
};
const checkFolderBytes = async (name, original) => {
  try {
    const folder = await exportFolder();
    check(name + ': pasta leva os bytes originais', (await fs.readFile(path.join(folder, 'ui', name))).equals(original));
  } catch (error) {
    check(name + ': pasta leva os bytes originais', false, error.message);
    await p.getByRole('button', { name: 'Voltar', exact: true }).click({ timeout: 500 }).catch(() => {});
  }
};

try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  await stubOpen([pack]);
  await p.locator('#folder').click();
  await p.waitForFunction(() => (window.studioTest.assets.files?.length || 0) > 0, null, { timeout: 60000 });
  await p.waitForTimeout(400);

  for (const [name, original] of readable) {
    const file = path.join(pack, 'ui', name);
    await open(name);
    const state = await documentState();
    check(name + ': abre com o texto decodificado', state.text === unicode, state.text.slice(0, 40));
    check(name + ': abre editável e válido', state.valid && !state.readOnly, state);
    await pressSave();
    await pressSave();
    check(name + ': Ctrl+S sem edição não altera bytes', (await fs.readFile(file)).equals(original));
    check(name + ': Ctrl+S sem edição não cria .bak', !(await exists(file + '.bak')));
    const zip = await exportZip('limpo-' + name);
    check(name + ': ZIP leva os bytes originais', Buffer.from(zip['ui/' + name] || []).equals(original));
    await checkFolderBytes(name, original);

    await editDocument('Editado Ação 日本語 🧪');
    await pressSave();
    const edited = await documentState(),
      saved = await fs.readFile(file),
      expected = {
        'utf8.json': Buffer.from(edited.text),
        'utf8_bom.json': marked([0xef, 0xbb, 0xbf], Buffer.from(edited.text)),
        'utf16le.json': marked([0xff, 0xfe], Buffer.from(edited.text, 'utf16le')),
        'utf16be.json': marked([0xfe, 0xff], Buffer.from(edited.text, 'utf16le').swap16()),
      }[name];
    check(name + ': a edição grava na mesma codificação', saved.equals(expected), saved.subarray(0, 8));
    check(name + ': a aba fica limpa depois de salvar', !edited.dirty || !(await documentState()).dirty);
    await pressSave();
    check(
      name + ': o .bak guarda a versão anterior',
      (await fs.readFile(file + '.bak')).equals(original),
    );
    await fs.rm(file + '.bak');
    await fs.writeFile(file, original);
    await closeTab();
  }

  // O Monaco remove o BOM do texto: a edição digitada não pode perder a codificação nem acusar conflito.
  for (const [name, original] of readable.filter(row => /bom|utf16/.test(row[0]))) {
    const file = path.join(pack, 'ui', name);
    await open(name);
    await p.locator('#code').click();
    await p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const e = window.studioTest.editor.workspace.editor;
      e.setPosition({ lineNumber: 1, column: 2 });
      e.focus();
    });
    await p.keyboard.type(' ');
    await p.waitForTimeout(250);
    await p.keyboard.press('Control+s');
    await p.waitForTimeout(450);
    const state = await documentState(),
      saved = await fs.readFile(file);
    check(name + ': digitar no Monaco e salvar preserva a marca', saved.subarray(0, 2).equals(original.subarray(0, 2)));
    check(name + ': digitar no Monaco e salvar deixa a aba limpa', !state.dirty, await p.locator('#toast').textContent());
    await p.keyboard.type(' ');
    await p.waitForTimeout(250);
    await p.keyboard.press('Control+s');
    await p.waitForTimeout(450);
    check(name + ': o segundo salvamento não acusa conflito', !(await documentState()).dirty, await p.locator('#toast').textContent());
    await p.locator('#visual').click();
    await fs.rm(file + '.bak', { force: true });
    await fs.writeFile(file, original);
    await closeTab();
  }

  // Edição não salva sai no ZIP em UTF-8, mesmo vindo de arquivo UTF-16.
  {
    const name = 'utf16le.json';
    await open(name);
    await editDocument('Só na aba');
    const zip = await exportZip('sujo-' + name),
      state = await documentState();
    check(name + ': edição não salva entra no ZIP em UTF-8', Buffer.from(zip['ui/' + name] || []).equals(Buffer.from(state.text)));
    check('ZIP mantém os bytes das outras abas e arquivos', Buffer.from(zip['ui/utf16be.json'] || []).equals(readable[3][1]));
    await closeTab();
  }

  for (const [name, original] of unreadable) {
    const file = path.join(pack, 'ui', name);
    if (name === lateBinary) await fs.writeFile(file, original);
    await open(name);
    const state = await documentState(),
      toast = await p.locator('#toast').textContent(),
      status = await p.locator('#status').textContent();
    check(name + ': abre somente leitura', state.readOnly, state.readOnly);
    // Binário também é JSON inválido: a primeira renderização falha e o toast é o erro de DADOS-07.
    if (name === 'latin1.json')
      check(name + ': aviso ao abrir', /somente leitura/i.test(toast) && /UTF-8/.test(toast), toast);
    check(name + ': o status continua avisando', /Somente leitura/.test(status) && /Exportar cópia/.test(status), status);
    check(
      name + ': a aba explica o motivo',
      /UTF-8/.test(await p.locator('#tabs button.active').getAttribute('title')),
      await p.locator('#tabs button.active').getAttribute('title'),
    );
    check(
      name + ': os diagnósticos mantêm o aviso',
      /UTF-16/.test(await p.locator('#issues').textContent()),
      (await p.locator('#issues').textContent()).slice(0, 120),
    );
    await pressSave();
    check(name + ': Ctrl+S recusa com instrução', /Exportar cópia/.test(await p.locator('#toast').textContent()), await p.locator('#toast').textContent());
    await pressSave();
    check(name + ': Ctrl+S duas vezes não altera bytes', (await fs.readFile(file)).equals(original));
    check(name + ': Ctrl+S não cria .bak', !(await exists(file + '.bak')));
    const refused = await p.evaluate(async file => {
      const d = window.studioTest.getDocument();
      try {
        await window.studio.save({ file, text: d.text + ' ', original: true, expected: d.saved });
        return false;
      } catch (error) {
        return error.message;
      }
    }, file);
    check(name + ': Salvar no original recusa', /Exportar cópia/.test(refused || ''), refused);
    check(name + ': nada foi gravado no original', (await fs.readFile(file)).equals(original));
    const blocked = await p.evaluate(() => {
      const d = window.studioTest.getDocument();
      try {
        d.setText(d.text + ' ');
        return false;
      } catch (error) {
        return error.message;
      }
    });
    check(name + ': a edição é recusada com explicação', /Exportar cópia/.test(blocked || ''), blocked);
    check(name + ': a aba continua limpa', !(await documentState()).dirty);

    const copy = path.join(temp, 'copia-' + name);
    await stubSave(copy);
    await p.evaluate(() => document.getElementById('export').click());
    await p.getByRole('button', { name: /Continuar exportação|Voltar/ }).first().waitFor({ timeout: 30000 });
    const proceed = p.getByRole('button', { name: 'Continuar exportação', exact: true });
    if (await proceed.isVisible()) await proceed.click();
    else await p.getByRole('button', { name: 'Voltar', exact: true }).click();
    await p.waitForTimeout(500);
    if (name === 'latin1.json') {
      const exported = await fs.readFile(copy).catch(() => Buffer.alloc(0));
      check(name + ': Exportar cópia grava em UTF-8', exported.equals(Buffer.from(state.text)), exported.length);
      await stubSave(file);
      await p.evaluate(() => document.getElementById('export').click());
      await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click({ timeout: 30000 });
      await p.waitForTimeout(500);
      check(name + ': Exportar cópia sobre o próprio arquivo recusa', (await fs.readFile(file)).equals(original));
      const zip = await exportZip('latin1');
      check(name + ': ZIP leva os bytes originais', Buffer.from(zip['ui/' + name] || []).equals(original), zip['ui/' + name]?.length);
      await checkFolderBytes(name, original);
    } else {
      const refusal = await refusedZip('binario');
      check(
        name + ': ZIP recusa o pack e cita o arquivo (D8)',
        !refusal.written && /JSON inválido/.test(refusal.message) && /ui\/binario\.json/.test(refusal.message),
        refusal,
      );
    }
    await p.locator('#code').click();
    await p.waitForFunction(() => window.studioTest.editor.workspace, null, { timeout: 60000 });
    await p.waitForTimeout(500);
    check(
      name + ': o editor de código fica bloqueado',
      await p.evaluate(() => {
        const { editor, monaco } = window.studioTest.editor.workspace;
        return editor.getOption(monaco.editor.EditorOption.readOnly);
      }),
    );
    await p.locator('#visual').click();
    await closeTab();
  }

  const lang = await p.evaluate(async file => {
    const value = await window.studio.read(file);
    try {
      await window.studio.save({ file, text: value.text + 'novo=1\n', expected: value.text });
      return { readOnly: value.readOnly, error: '' };
    } catch (error) {
      return { readOnly: value.readOnly, error: error.message };
    }
  }, langFile);
  check('.lang em Latin-1 abre somente leitura', lang.readOnly, lang);
  check('.lang em Latin-1 não é regravado', /Exportar cópia/.test(lang.error) && (await fs.readFile(langFile)).equals(langBytes), lang);
  assert.deepEqual(failures, []);
  console.log('PASS arquivos em cada codificação mantêm bytes, .bak e exportação; somente leitura com aviso visível.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
