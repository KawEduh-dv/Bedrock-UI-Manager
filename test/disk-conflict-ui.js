// DADOS-02: a base é do documento. Reabrir ou exportar por cima não libera sobrescrita, e o
// disco só muda depois de uma escolha explícita no diálogo de conflito.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-conflito-ui-ação-'))),
  dir = path.join(temp, 'arquivos');
await fs.mkdir(dir);
const body = text => JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2);
const create = async (name, text = 'Original') => {
  const file = path.join(dir, name);
  await fs.writeFile(file, body(text));
  return file;
};
const onDisk = async file => JSON.parse(await fs.readFile(file, 'utf8')).main.text;
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + path.join(temp, 'perfil')], env });
const p = await app.firstWindow();
const stubOpen = files =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
const stubSave = file =>
  app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => (file ? { canceled: false, filePath: file } : { canceled: true });
  }, file);
const open = async file => {
  await stubOpen([file]);
  await p.locator('#open').click();
  await p.waitForFunction(
    name =>
      window.studioTest.getDocument()?.name === name && !document.querySelector('dialog.operation-preview[open]'),
    path.basename(file),
    { timeout: 60000 },
  );
};
const edit = value =>
  p.evaluate(value => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], value);
    t.render();
  }, value);
const tabText = () => p.evaluate(() => window.studioTest.getDocument().data.main.text);
const dirty = () => p.evaluate(() => window.studioTest.getDocument().dirty);
const pressSave = async () => {
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
};
const conflict = (name = 'Arquivo alterado fora do editor') => p.getByRole('dialog', { name, exact: true });
const answer = async (label, name) => {
  const dialog = conflict(name);
  await dialog.waitFor({ timeout: 20000 });
  await p.evaluate(() => {
    document.getElementById('toast').textContent = '';
  });
  await dialog.getByRole('button', { name: label, exact: true }).click();
  await dialog.waitFor({ state: 'hidden', timeout: 20000 });
};
const noConflict = async () => {
  await p.waitForTimeout(500);
  assert.equal(await conflict().count(), 0, 'não devia perguntar');
};
const waitToast = expected =>
  p.waitForFunction(
    source => new RegExp(source).test(document.getElementById('toast').textContent),
    expected.source,
    { timeout: 20000, polling: 50 },
  );
const closeDocument = async () => {
  await p.evaluate(() => {
    window.confirm = () => true;
  });
  await p.locator('#tabs button.active .tab-close').click();
};
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));

  // Aba suja, disco alterado, Ctrl+S: o diálogo aparece e nada é gravado.
  const reopened = await create('reaberto.json');
  await open(reopened);
  await edit('Local');
  await fs.writeFile(reopened, body('Externo'));
  await pressSave();
  await conflict().waitFor({ timeout: 20000 });
  for (const label of ['Recarregar do disco', 'Sobrescrever', 'Exportar cópia', 'Cancelar'])
    assert.equal(await conflict().getByRole('button', { name: label, exact: true }).count(), 1, label);
  assert.equal(await conflict().locator('.disk-conflict-file').textContent(), reopened);
  assert.equal(await onDisk(reopened), 'Externo');
  await answer('Cancelar');
  assert.equal(await onDisk(reopened), 'Externo');
  assert.equal(await dirty(), true);
  assert.equal(await tabText(), 'Local');
  assert.deepEqual((await fs.readdir(dir)).sort(), ['reaberto.json']);

  // Reabrir o arquivo com a aba aberta não muda a base: Ctrl+S continua perguntando.
  await open(reopened);
  assert.equal(await tabText(), 'Local', 'reabrir preserva a aba suja');
  await pressSave();
  await conflict().waitFor({ timeout: 20000 });
  assert.equal(await onDisk(reopened), 'Externo', 'reabrir não libera a sobrescrita');

  // Sobrescrever grava, guarda a versão do disco no .bak e a base anda junto.
  await answer('Sobrescrever');
  await waitToast(/^Salvo em /);
  assert.equal(await onDisk(reopened), 'Local');
  assert.equal(await onDisk(reopened + '.bak'), 'Externo');
  assert.equal(await dirty(), false);
  await edit('Depois');
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  await noConflict();
  assert.equal(await onDisk(reopened), 'Depois');
  await closeDocument();

  // Reabrir sem alteração externa não inventa conflito.
  const same = await create('igual.json');
  await open(same);
  await edit('Sujo');
  await open(same);
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().externalConflict), undefined);
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  await noConflict();
  assert.equal(await onDisk(same), 'Sujo');
  await closeDocument();

  // Exportar cópia de A por cima do arquivo de B: Ctrl+S em B não apaga o que foi exportado.
  const first = await create('aba_a.json'),
    second = await create('aba_b.json');
  await open(first);
  await open(second);
  await edit('B sujo');
  await p.locator('#tabs button', { hasText: 'aba_a.json' }).click();
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'aba_a.json');
  await edit('A exportado');
  await stubSave(second);
  await p.evaluate(() => {
    window.studioTest.save(true);
  });
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await p.waitForFunction(
    () => [...document.querySelectorAll('#tabs button')].some(b => /aba_b\.json.*⚠/.test(b.textContent)),
    null,
    { timeout: 20000 },
  );
  assert.equal(await onDisk(second), 'A exportado');
  await p.locator('#tabs button', { hasText: 'aba_b.json' }).click();
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'aba_b.json');
  await pressSave();
  await conflict().waitFor({ timeout: 20000 });
  assert.equal(await onDisk(second), 'A exportado');

  // Recarregar do disco: a aba fica limpa e Ctrl+Z traz de volta o que estava nela.
  await answer('Recarregar do disco');
  await waitToast(/Recarregado do disco/);
  assert.equal(await tabText(), 'A exportado');
  assert.equal(await dirty(), false);
  assert.equal(await onDisk(second), 'A exportado');
  await p.evaluate(() => document.getElementById('undo').click());
  await p.waitForFunction(() => window.studioTest.getDocument().data.main.text === 'B sujo');
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  await noConflict();
  assert.equal(await onDisk(second), 'B sujo', 'a base nova é o que foi recarregado');
  await closeDocument();
  await closeDocument();

  // Exportar cópia pelo diálogo: a aba e o disco ficam como estão.
  const kept = await create('copia_origem.json'),
    exported = path.join(dir, 'copia_destino.json');
  await open(kept);
  await edit('Minha versão');
  await fs.writeFile(kept, body('Externo'));
  await pressSave();
  await stubSave(null);
  await answer('Exportar cópia');
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await conflict().waitFor({ timeout: 20000 });
  await stubSave(exported);
  await answer('Exportar cópia');
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await waitToast(/^Salvo em .*copia_destino\.json/);
  assert.equal(await onDisk(exported), 'Minha versão');
  assert.equal(await onDisk(kept), 'Externo');
  assert.equal(await dirty(), true);
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().path), kept);
  await pressSave();
  await conflict().waitFor({ timeout: 20000 });
  await answer('Cancelar');
  await closeDocument();

  // Uma terceira alteração com a pergunta aberta volta como pergunta nova.
  const race = await create('terceira.json');
  await open(race);
  await edit('Minha');
  await fs.writeFile(race, body('Segunda'));
  await pressSave();
  await conflict().waitFor({ timeout: 20000 });
  await fs.writeFile(race, body('Terceira'));
  await conflict().getByRole('button', { name: 'Sobrescrever', exact: true }).click();
  await p.waitForTimeout(600);
  await conflict().waitFor({ timeout: 20000 });
  assert.equal(await onDisk(race), 'Terceira');
  await answer('Cancelar');
  assert.equal(await dirty(), true);
  await closeDocument();

  // Arquivo apagado: recarregar não existe, e gravar de novo recria o arquivo.
  const gone = await create('apagado.json');
  await open(gone);
  await edit('Sobrevivente');
  await fs.rm(gone);
  await pressSave();
  const missing = 'Arquivo não encontrado no disco';
  await conflict(missing).waitFor({ timeout: 20000 });
  assert.equal(await conflict(missing).getByRole('button', { name: 'Recarregar do disco', exact: true }).isDisabled(), true);
  await answer('Gravar de novo', missing);
  await waitToast(/^Salvo em /);
  assert.equal(await onDisk(gone), 'Sobrevivente');
  assert.equal(await dirty(), false);
  await closeDocument();

  // Aba sem alterações cujo arquivo sumiu: ela pode ser a última cópia, então Ctrl+S pergunta.
  const cleanGone = await create('limpo_apagado.json');
  await open(cleanGone);
  await fs.rm(cleanGone);
  await pressSave();
  await conflict(missing).waitFor({ timeout: 20000 });
  await answer('Gravar de novo', missing);
  await waitToast(/^Salvo em /);
  assert.equal(await onDisk(cleanGone), 'Original');
  // Com o arquivo no lugar, a mesma aba não tem nada a salvar e nada é gravado.
  const written = (await fs.stat(cleanGone)).mtimeMs;
  await pressSave();
  await waitToast(/^Nada para salvar/);
  assert.equal((await fs.stat(cleanGone)).mtimeMs, written);
  await closeDocument();

  // Salvar todos pergunta por documento, e Salvar e fechar para no Cancelar.
  const closing = await create('fechando.json');
  await open(closing);
  await edit('Não salvo');
  await fs.writeFile(closing, body('Externo'));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('save-close'));
  await answer('Cancelar');
  await p.waitForTimeout(400);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1, 'continua aberto');
  assert.equal(await onDisk(closing), 'Externo');
  assert.equal(await dirty(), true);
  await closeDocument();

  // Autosave nunca grava por cima nem abre pergunta: quem decide é a pessoa.
  const automatic = await create('automatico.json');
  await open(automatic);
  await p.evaluate(() => {
    const { settings } = window.studioTest;
    settings.set('autoSave', true);
    settings.set('autoSaveFiles', true);
    settings.set('autoSaveInterval', 300);
  });
  await edit('Automático');
  await fs.writeFile(automatic, body('Externo'));
  await p.evaluate(() => window.studioTest.autoSave.flush());
  assert.equal(await onDisk(automatic), 'Externo');
  await noConflict();
  assert.match(await p.locator('#status').textContent(), /alterado fora do editor/);
  assert.equal(await dirty(), true);
  await pressSave();
  await answer('Sobrescrever');
  await waitToast(/^Salvo em /);
  assert.equal(await onDisk(automatic), 'Automático');
  await p.waitForTimeout(300);
  await edit('Automático 2');
  assert.equal(
    await p.evaluate(() => window.studioTest.autoSave.flush().then(rows => rows.length)),
    1,
    'volta depois de resolver',
  );
  assert.equal(await onDisk(automatic), 'Automático 2');
  await closeDocument();

  // Localização usa a mesma pergunta e a mesma base por documento.
  const lang = path.join(dir, 'pt_BR.lang');
  await fs.writeFile(lang, 'a=1\n');
  await stubOpen([lang]);
  await p.locator('#open').click();
  await p.waitForFunction(() => window.studioTest.localization.current?.name === 'pt_BR.lang');
  await p.evaluate(() => window.studioTest.localization.current.setText('a=2\n'));
  await fs.writeFile(lang, 'a=externo\n');
  const saving = p.evaluate(() => window.studioTest.localization.save());
  await answer('Cancelar');
  assert.equal(await saving, false);
  assert.equal(await fs.readFile(lang, 'utf8'), 'a=externo\n');
  const reloading = p.evaluate(() => window.studioTest.localization.save());
  await answer('Recarregar do disco');
  assert.equal(await reloading, false);
  assert.equal(await p.evaluate(() => window.studioTest.localization.current.text), 'a=externo\n');
  assert.equal(await p.evaluate(() => window.studioTest.localization.current.dirty), false);
  await p.evaluate(() => {
    const { localization } = window.studioTest;
    localization.current.setText('a=meu\n');
    return localization.save();
  });
  assert.equal(await fs.readFile(lang, 'utf8'), 'a=meu\n');
  assert.equal(await fs.readFile(lang + '.bak', 'utf8'), 'a=externo\n');
  // Com a Localização aberta, Ctrl+S é dela mesmo com o foco fora do editor de texto.
  await p.evaluate(() => {
    window.studioTest.localization.current.setText('a=tecla\n');
    document.activeElement?.blur();
  });
  await p.keyboard.press('Control+s');
  await p.waitForFunction(() => !window.studioTest.localization.current.dirty, null, { timeout: 15000 });
  assert.equal(await fs.readFile(lang, 'utf8'), 'a=tecla\n');
  assert.doesNotMatch(await p.locator('#toast').textContent(), /Nada para salvar/);
  // Exportar cópia por cima do próprio arquivo não grava nada: a pergunta volta e ninguém diz Salvo em.
  await p.evaluate(() => window.studioTest.localization.current.setText('a=outra\n'));
  await fs.writeFile(lang, 'a=terceira\n');
  await stubSave(lang);
  const exporting = p.evaluate(() => window.studioTest.localization.save());
  await conflict().waitFor({ timeout: 20000 });
  await p.evaluate(() => {
    document.getElementById('toast').textContent = '';
  });
  await conflict().getByRole('button', { name: 'Exportar cópia', exact: true }).click();
  await p.waitForFunction(
    () => document.querySelector('dialog.disk-conflict') || document.getElementById('toast').textContent,
    null,
    { timeout: 20000 },
  );
  assert.doesNotMatch(await p.locator('#toast').textContent(), /Salvo em/);
  await answer('Cancelar');
  assert.equal(await exporting, false);
  assert.equal(await fs.readFile(lang, 'utf8'), 'a=terceira\n');
  console.log('PASS o disco só muda por escolha explícita: reabrir, exportar por cima, apagar e autosave não passam por cima.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
