// DADOS-23: alteração externa em aba suja aparece na hora, sem esperar o salvamento.
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-externa-ui-ação-'))),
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
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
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
const banner = p.locator('#disk-change-banner');
const bannerButton = name => banner.getByRole('button', { name, exact: true });
const conflict = p.getByRole('dialog', { name: 'Arquivo alterado fora do editor', exact: true });
const pressSave = async () => {
  await p.locator('#status').click();
  await p.keyboard.press('Control+s');
};
const focusWindow = () => p.evaluate(() => window.dispatchEvent(new Event('focus')));
const tab = name => p.locator('#tabs button', { hasText: name });
const select = async name => {
  await tab(name).click();
  await p.waitForFunction(name => window.studioTest.getDocument().name === name, name);
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
};
const closeDocument = async () => {
  await p.evaluate(() => {
    window.confirm = () => true;
  });
  await p.locator('#tabs button.active .tab-close').click();
};
const hiddenBanner = async () => {
  await p.waitForTimeout(700);
  assert.equal(await banner.isVisible(), false, 'a faixa não devia aparecer');
};
try {
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.show());
  await p.evaluate(() => window.studioTest.settings.set('preload', false));

  // Aba ativa e suja: a faixa aparece sem ninguém salvar, com a pessoa ainda digitando.
  const watched = await create('observado.json');
  await open(watched);
  await p.waitForTimeout(500);
  await edit('Local');
  await hiddenBanner();
  await fs.writeFile(watched, body('Externo'));
  await banner.waitFor({ timeout: 15000 });
  assert.match(await banner.textContent(), /mudou no disco/);
  assert.match(await p.locator('#status').textContent(), /alterado fora do editor/);
  assert.match(await tab('observado.json').textContent(), /⚠/);
  assert.match(await tab('observado.json').getAttribute('title'), /alterado fora do editor/);
  assert.equal(await tabText(), 'Local', 'a faixa não muda o texto da aba');
  assert.equal(await onDisk(watched), 'Externo');

  // Comparar mostra as duas versões, com as quatro saídas.
  await bannerButton('Comparar').click();
  await conflict.waitFor({ timeout: 15000 });
  const difference = conflict.locator('.disk-conflict-diff');
  assert.equal(await difference.getAttribute('open'), '');
  assert.match(await difference.locator('.disk-diff-removed').first().textContent(), /Externo/);
  assert.match(await difference.locator('.disk-diff-added').first().textContent(), /Local/);
  await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await conflict.waitFor({ state: 'hidden' });
  assert.equal(await banner.isVisible(), true, 'cancelar mantém o aviso');

  // Manter esconde a faixa, mas o salvamento continua perguntando.
  await bannerButton('Manter minhas alterações').click();
  await hiddenBanner();
  await focusWindow();
  await hiddenBanner();
  await pressSave();
  await conflict.waitFor({ timeout: 15000 });
  assert.equal(await conflict.locator('.disk-conflict-diff').getAttribute('open'), null, 'ao salvar a comparação fica fechada');
  await conflict.locator('.disk-conflict-diff summary').click();
  assert.match(await conflict.locator('.disk-diff-added').first().textContent(), /Local/);
  await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await conflict.waitFor({ state: 'hidden' });
  assert.equal(await onDisk(watched), 'Externo');

  // Uma alteração nova, depois de Manter, volta a avisar.
  await fs.writeFile(watched, body('Externo 2'));
  await banner.waitFor({ timeout: 15000 });

  // Recarregar pela faixa troca o texto, limpa a aba e tira o aviso.
  await bannerButton('Recarregar do disco').click();
  await banner.waitFor({ state: 'hidden', timeout: 15000 });
  assert.equal(await tabText(), 'Externo 2');
  assert.equal(await dirty(), false);
  assert.doesNotMatch(await tab('observado.json').textContent(), /⚠/);
  assert.doesNotMatch(await p.locator('#status').textContent(), /alterado fora/);
  await p.evaluate(() => document.getElementById('undo').click());
  await p.waitForFunction(() => window.studioTest.getDocument().data.main.text === 'Local');
  await hiddenBanner();
  await closeDocument();

  // Aba limpa acompanha o disco sem faixa, como antes.
  const clean = await create('limpo.json');
  await open(clean);
  await p.waitForTimeout(500);
  await fs.writeFile(clean, body('Externo'));
  await p.waitForFunction(() => window.studioTest.getDocument().data.main.text === 'Externo', null, { timeout: 15000 });
  await hiddenBanner();
  assert.equal(await dirty(), false);
  await closeDocument();

  // O próprio salvamento nunca vira alarme, mesmo com a pessoa digitando logo depois.
  const own = await create('proprio.json');
  await open(own);
  await p.waitForTimeout(500);
  for (const value of ['Um', 'Dois', 'Três']) {
    await edit(value);
    await pressSave();
    await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
    await edit(value + ' de novo');
    await p.waitForTimeout(450);
    assert.equal(await banner.isVisible(), false, 'salvar não pode acusar alteração externa');
  }
  assert.equal(await p.evaluate(() => !!window.studioTest.getDocument().externalConflict), false);
  await closeDocument();

  // Aba de trás: a marca aparece ao voltar para a janela e a faixa ao abrir a aba.
  const behind = await create('atras.json'),
    front = await create('frente.json');
  await open(behind);
  await edit('Local atrás');
  await open(front);
  await fs.writeFile(behind, body('Externo atrás'));
  await focusWindow();
  await p.waitForFunction(
    () => [...document.querySelectorAll('#tabs button')].some(b => /atras\.json.*⚠/.test(b.textContent)),
    null,
    { timeout: 15000 },
  );
  assert.match(await p.locator('#toast').textContent(), /atras\.json/);
  assert.equal(await banner.isVisible(), false, 'a faixa é da aba ativa');
  await select('atras.json');
  await banner.waitFor({ timeout: 15000 });
  await select('frente.json');
  await banner.waitFor({ state: 'hidden', timeout: 15000 });

  // Abrir a aba também confere o disco, sem depender do foco da janela.
  await edit('Local frente');
  await select('atras.json');
  await fs.writeFile(front, body('Externo frente'));
  await select('frente.json');
  await banner.waitFor({ timeout: 15000 });
  await closeDocument();
  await closeDocument();

  // Se o disco voltar ao que a aba conhece, o aviso sai sozinho.
  const reverted = await create('revertido.json');
  await open(reverted);
  await p.waitForTimeout(500);
  await edit('Local');
  await fs.writeFile(reverted, body('Externo'));
  await banner.waitFor({ timeout: 15000 });
  await fs.writeFile(reverted, body('Original'));
  await banner.waitFor({ state: 'hidden', timeout: 15000 });
  assert.equal(await p.evaluate(() => window.studioTest.getDocument().externalConflict), false);
  await pressSave();
  await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
  assert.equal(await conflict.count(), 0);
  await closeDocument();

  // Arquivo apagado com a aba suja: avisa e não oferece recarregar.
  const gone = await create('apagado.json');
  await open(gone);
  await p.waitForTimeout(500);
  await edit('Sobrevive');
  await fs.rm(gone);
  await banner.waitFor({ timeout: 15000 });
  assert.match(await banner.textContent(), /apagado ou movido/);
  assert.equal(await bannerButton('Recarregar do disco').isDisabled(), true);
  await closeDocument();

  // Disco que virou um arquivo ilegível: nada de recarregar nem sobrescrever, só guardar a aba.
  const broken = await create('quebrado.json'),
    latin = Buffer.from('{"namespace":"ação"}', 'latin1');
  await open(broken);
  await p.waitForTimeout(500);
  await edit('Salvo na aba');
  await fs.writeFile(broken, latin);
  await banner.waitFor({ timeout: 15000 });
  assert.match(await banner.textContent(), /não está em UTF-8/);
  assert.equal(await bannerButton('Recarregar do disco').isDisabled(), true);
  await bannerButton('Comparar').click();
  await conflict.waitFor({ timeout: 15000 });
  assert.equal(await conflict.getByRole('button', { name: 'Recarregar do disco', exact: true }).isDisabled(), true);
  assert.equal(await conflict.getByRole('button', { name: 'Sobrescrever', exact: true }).isDisabled(), true);
  assert.equal(await conflict.getByRole('button', { name: 'Exportar cópia', exact: true }).isDisabled(), false);
  await conflict.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await conflict.waitFor({ state: 'hidden' });
  await pressSave();
  await p.waitForFunction(() => /^Não salvo: o arquivo não está em UTF-8/.test(document.getElementById('toast').textContent));
  assert.deepEqual(await fs.readFile(broken), latin);
  assert.equal(await tabText(), 'Salvo na aba');
  await closeDocument();

  // Recarregar com um controle em edição não deixa o Inspector apontando para o que sumiu.
  const reloaded = await create('editando.json');
  await open(reloaded);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const t = window.studioTest;
    t.selectItem(t.getScene().items.find(n => n.value.type === 'label'));
    t.getDocument().edit(['main', 'text'], 'Local');
    t.render();
  });
  await fs.writeFile(reloaded, JSON.stringify({ namespace: 't', outro: { type: 'panel', size: [10, 10] } }, null, 2));
  await banner.waitFor({ timeout: 15000 });
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await bannerButton('Recarregar do disco').click();
  await banner.waitFor({ state: 'hidden', timeout: 15000 });
  await p.waitForFunction(() => /Recarregado do disco/.test(document.getElementById('toast').textContent));
  assert.deepEqual(errors, []);
  assert.equal(await p.evaluate(() => Object.keys(window.studioTest.getDocument().data).includes('outro')), true);
  await closeDocument();

  // Exportar cópia por cima de outra aba suja avisa nela na mesma hora.
  const source = await create('fonte.json'),
    victim = await create('vitima.json');
  await open(victim);
  await edit('Sujo');
  await open(source);
  await edit('Exportado');
  await stubSave(victim);
  await p.evaluate(() => {
    window.studioTest.save(true);
  });
  await p.getByRole('button', { name: 'Continuar exportação', exact: true }).click();
  await p.waitForFunction(
    () => [...document.querySelectorAll('#tabs button')].some(b => /vitima\.json.*⚠/.test(b.textContent)),
    null,
    { timeout: 15000 },
  );
  assert.equal(await onDisk(victim), 'Exportado');

  // A dica da aba fica fora da tradução automática da tela e vem traduzida de quem a monta.
  await p.evaluate(() => {
    const t = window.studioTest;
    t.settings.set('language', 'en');
    t.render();
  });
  const hint = await tab('vitima.json').getAttribute('title');
  assert.match(hint, /File changed outside the editor/);
  assert.doesNotMatch(hint, /Arquivo alterado/);
  await p.evaluate(() => window.studioTest.settings.set('language', 'pt-BR'));
  console.log('PASS alteração externa em aba suja aparece na hora, com comparar, recarregar e manter, sem alarme falso.');
} finally {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
