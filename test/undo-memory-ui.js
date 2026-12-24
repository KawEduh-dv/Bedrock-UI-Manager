// Medição de sessão longa: digitar num arquivo grande não pode multiplicar a memória nem travar ao
// gravar o histórico, e o histórico continua voltando na sessão seguinte (DADOS-20).
//
//   node test/undo-memory-ui.js [regex do nome do caso]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { focusCode, launch, openFile, runCases, temp } from './unsaved-work-helpers.js';

// Tamanho da maior tela dos samples: store_common.json tem 408 KB.
const bigFile = async name => {
  const controls = [];
  for (let i = 0; JSON.stringify(controls).length < 145000; i++)
    controls.push({
      ['linha_' + i]: { type: 'label', text: 'Texto ' + i, size: [100, 10], offset: [i % 40, i % 30], layer: i % 9 },
    });
  const file = path.join(temp, name);
  await fs.writeFile(
    file,
    JSON.stringify({ namespace: 'grande', main: { type: 'stack_panel', size: [400, 300], controls } }, null, 2),
  );
  return file;
};
const rendererMB = app =>
  app.evaluate(({ app }) =>
    Math.round(
      app
        .getAppMetrics()
        .filter(row => row.type === 'Tab')
        .reduce((sum, row) => sum + row.memory.workingSetSize, 0) / 1024,
    ),
  );
const typeKeys = async (p, count) => {
  for (let i = 0; i < count; i++) await p.keyboard.press('x');
};
const flush = p =>
  p.evaluate(async () => {
    const test = window.studioTest,
      started = performance.now();
    await test.documentHistory.flush(test.getDocument());
    return Math.round(performance.now() - started);
  });

await runCases(
  {
    async '1000 teclas num arquivo de 400 KB: memória e gravação do histórico abaixo do limite'() {
      const file = await bigFile('medida.json');
      const size = (await fs.stat(file)).size;
      assert(size > 380000 && size < 450000, 'arquivo de ' + size + ' bytes');
      const { app, p, errors } = await launch('medida');
      await openFile(app, p, file);
      await focusCode(p, '"namespace": "gran');
      // Com a base vanilla carregada, a memória sobe de uma vez nas primeiras teclas e depois fica parada
      // (565 MB, 880 MB com 250 teclas, 950 MB com 2000). O que se mede é o que cresce digitando.
      await typeKeys(p, 300);
      await p.waitForTimeout(1200);
      await flush(p);
      const before = await rendererMB(app);
      const flushes = [];
      for (const count of [300, 300, 400]) {
        await typeKeys(p, count);
        await p.waitForTimeout(300);
        flushes.push(await flush(p));
      }
      await p.waitForTimeout(1500);
      const after = await rendererMB(app),
        state = await p.evaluate(() => {
          const d = window.studioTest.getDocument();
          return {
            undo: d.undoStack.length,
            bytes: d.historyBytes,
            heap: performance.memory?.usedJSHeapSize,
            text: d.text.length,
          };
        });
      console.log('medida', JSON.stringify({ size, before, after, flushes, ...state }));
      assert.equal(state.undo, 1300);
      // Cópia integral custava mais de 1 GB e 3 s de gravação neste mesmo cenário.
      assert(after - before < 300, 'renderer cresceu ' + (after - before) + ' MB');
      assert(Math.max(...flushes) < 150, 'gravação do histórico levou ' + flushes.join(', ') + ' ms');
      assert(state.bytes < 512 * 1024, 'histórico de ' + state.bytes + ' bytes');
      assert.deepEqual(errors, []);
    },
    async 'o histórico de uma sessão longa volta depois de reabrir'() {
      const file = await bigFile('sessao.json');
      const first = await launch('sessao');
      await openFile(first.app, first.p, file);
      await focusCode(first.p, '"namespace": "gran');
      await typeKeys(first.p, 60);
      await first.p.waitForTimeout(600);
      await first.p.keyboard.press('Control+s');
      await first.p.waitForTimeout(600);
      const saved = await first.p.evaluate(async () => {
        const test = window.studioTest,
          d = test.getDocument();
        await test.documentHistory.flush(d);
        return { text: d.text, undo: d.undoStack.length };
      });
      assert.equal(saved.undo, 60);
      assert.equal(await fs.readFile(file, 'utf8'), saved.text);
      await first.app.close();

      const second = await launch('sessao');
      await openFile(second.app, second.p, file);
      await second.p.evaluate(() => window.studioTest.getDocument().historyReady);
      const restored = await second.p.evaluate(() => {
        const d = window.studioTest.getDocument();
        return { undo: d.undoStack.length, redo: d.redoStack.length, conflict: d.historyConflict };
      });
      assert.deepEqual(restored, { undo: 60, redo: 0, conflict: false });
      await focusCode(second.p, '"namespace": "gran');
      for (let i = 0; i < 60; i++) await second.p.keyboard.press('Control+z');
      await second.p.waitForTimeout(400);
      const back = await second.p.evaluate(() => window.studioTest.getDocument().text);
      assert.equal(back, saved.text.replaceAll('x'.repeat(60), ''));
      assert.deepEqual(second.errors, []);
    },
  },
  'histórico de sessão longa',
);
