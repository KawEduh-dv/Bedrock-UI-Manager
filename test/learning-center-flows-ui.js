// BIB-15, BIB-16, BIB-17 e BIB-18: diálogos reabertos, alvos das lições, exercício de referência e
// documentos de treino. Cada parte junta as falhas e o teste reprova no fim com a lista de todas.
import { launchTestApp } from './launch-test-app.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-learning-flows-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await launchTestApp({ temp, env }),
  failures = [];
const check = (id, ok, detail) => {
  console.log((ok ? 'ok ' : 'FALHA ') + id + (detail ? ' ' + JSON.stringify(detail) : ''));
  if (!ok) failures.push(id + (detail ? ' ' + JSON.stringify(detail) : ''));
};
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.show();
  await p.setViewportSize({ width: 1400, height: 950 });
  await p.evaluate(() => window.studioTest.settings.set('motion', 'off'));
  const frames = () =>
    p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))));

  // BIB-15: abrir, fechar e reabrir mantém um botão de maximizar em cada diálogo.
  for (const [name, open] of [
    ['Biblioteca', () => window.studioTest.referenceBook.open()],
    ['Central', () => window.studioTest.learningCenter.open()],
  ]) {
    const counts = [];
    for (let round = 0; round < 2; round++) {
      await p.evaluate(open);
      await frames();
      counts.push(
        await p.evaluate(() => document.querySelector('dialog[open]')?.querySelectorAll(':scope > .dialog-maximize').length),
      );
      await p.evaluate(() => document.querySelector('dialog[open]')?.close());
      await frames();
    }
    check('BIB-15 ' + name, counts.every(count => count === 1), counts);
  }

  // BIB-16: depois de Mostrar área, toda lição tem alvo visível ou instrução própria de navegação.
  const lessons = await p.evaluate(() =>
    window.studioTest.learningCenter.progress.search('', 'all', 'pt-BR').map(lesson => lesson.id),
  );
  const hidden = [];
  for (const id of lessons) {
    const result = await p.evaluate(async id => {
      const center = window.studioTest.learningCenter;
      for (const menu of document.querySelectorAll('details[open]'))
        if (menu.closest('.studio-menubar')) menu.open = false;
      center.start(id);
      await new Promise(r => requestAnimationFrame(r));
      const show = [...document.querySelectorAll('.learning-callout button')].find(
        button => button.textContent.trim() === 'Mostrar área',
      );
      show?.click();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))));
      const target = center.target,
        rect = target?.getBoundingClientRect(),
        visible =
          !!rect &&
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > 0 &&
          rect.top < innerHeight &&
          rect.right > 0 &&
          rect.left < innerWidth &&
          target.checkVisibility(),
        note = center.note?.textContent || '';
      return { id, visible, note, generic: note === center.text.missing };
    }, id);
    if (!result.visible && (result.generic || !result.note)) hidden.push(id);
  }
  await p.evaluate(() => {
    window.studioTest.learningCenter.cleanTour();
    for (const menu of document.querySelectorAll('details[open]')) if (menu.closest('.studio-menubar')) menu.open = false;
  });
  check('BIB-16 alvos', hidden.length === 0, hidden);
  const buttonText = await p.evaluate(() =>
    window.studioTest.learningCenter.progress
      .search('', 'all', 'pt-BR')
      .find(lesson => lesson.id === 'button-exercise')
      .pt.join(' '),
  );
  check('BIB-16 texto do botão', !buttonText.includes('painel esquerdo') && buttonText.includes('Inserção rápida'));

  // BIB-17: as duas soluções da tarefa liberam Concluir.
  const tabsBefore = await p.evaluate(() => document.querySelectorAll('#tabs > *').length);
  for (const name of ['local', 'reference']) {
    await p.evaluate(() => window.studioTest.learningCenter.start('missing-reference'));
    await p
      .locator('.learning-callout')
      .getByRole('button', { name: 'Preparar exercício temporário', exact: true })
      .click();
    const before = await p.evaluate(() => window.studioTest.learningCenter.exerciseComplete);
    await p.evaluate(name => {
      const editor = window.studioTest.editor,
        data = JSON.parse(window.studioTest.getDocument().text);
      // local: define o alvo no próprio arquivo; reference: aponta para um controle que existe.
      if (name === 'local') data.missing = { type: 'panel', size: [10, 10] };
      else {
        data.box = { type: 'panel', size: [10, 10] };
        data.main.controls = [{ 'card@training.box': {} }];
      }
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: JSON.stringify(data, null, 2) } });
    }, name);
    const done = await p
      .waitForFunction(() => window.studioTest.learningCenter.exerciseComplete, null, { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    const next = await p
      .locator('.learning-callout')
      .getByRole('button', { name: 'Concluir e continuar', exact: true })
      .isEnabled()
      .catch(() => false);
    check('BIB-17 ' + name, !before && done && next, { before, done, next });
    await p.evaluate(() => {
      window.studioTest.learningCenter.leaveTraining();
      window.studioTest.learningCenter.cleanTour();
    });
  }

  // BIB-18: preparar e sair duas vezes deixa o número de abas igual ao inicial.
  for (let round = 0; round < 2; round++) {
    await p.evaluate(() => window.studioTest.learningCenter.start('syntax-comma'));
    await p
      .locator('.learning-callout')
      .getByRole('button', { name: 'Preparar exercício temporário', exact: true })
      .click();
    await p.locator('.learning-callout').getByRole('button', { name: 'Voltar ao documento anterior', exact: true }).click();
  }
  await p.evaluate(() => window.studioTest.learningCenter.cleanTour());
  const tabs = await p.evaluate(() => ({
    count: document.querySelectorAll('#tabs > *').length,
    training: window.studioTest.documents?.filter?.(d => d.training).length,
    names: [...document.querySelectorAll('#tabs > *')].map(tab => tab.textContent.trim()),
  }));
  check('BIB-18 abas', tabs.count === tabsBefore && !tabs.names.some(name => name.includes('treino_')), {
    before: tabsBefore,
    ...tabs,
  });
  check('sem erros de página', errors.length === 0, errors);
  assert.deepEqual(failures, []);
  console.log('PASS BIB-15 maximizar persiste; BIB-16 alvos visíveis; BIB-17 duas soluções; BIB-18 treino fechado');
} finally {
  await app.close();
  if (temp.startsWith(path.join(os.tmpdir(), 'studio-learning-flows-')))
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 });
}
