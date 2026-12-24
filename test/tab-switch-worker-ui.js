// BLD-15: trocar de aba sem editar reaproveita o worker de preparação. Antes, cada troca recriava o
// worker e reenviava os documentos por structured clone, com até 1,8 s de init na thread principal.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright';

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-troca-aba-')),
  env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const app = await _electron.launch({ args: ['.', '--user-data-dir=' + temp], env, timeout: 120000 }),
  errors = [];
const screen = (namespace, color) =>
  JSON.stringify({
    namespace,
    main: {
      type: 'panel',
      size: [120, 80],
      controls: [
        { fundo: { type: 'image', size: ['100%', '100%'], color } },
        { rotulo: { type: 'label', text: 'texto_' + namespace } },
      ],
    },
  });
try {
  const p = await app.firstWindow();
  p.on('pageerror', error => errors.push(error.message));
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.setBackgroundThrottling(false),
  );
  // Conta os workers de preparação criados e os documentos que atravessam para eles, sem depender
  // de nada do cliente: só do Worker do navegador.
  await p.evaluate(() => {
    const Original = window.Worker,
      post = Original.prototype.postMessage;
    window.__preparation = { workers: 0, documents: 0 };
    window.Worker = class extends Original {
      constructor(url, options) {
        super(url, options);
        if (String(url).includes('preparation-worker')) {
          window.__preparation.workers++;
          this.__preparation = true;
        }
      }
    };
    Original.prototype.postMessage = function (message, ...rest) {
      if (this.__preparation && message?.type === 'init')
        window.__preparation.documents += (message.add || message.documents || []).length;
      return post.call(this, message, ...rest);
    };
  });
  await p.evaluate(
    async ([a, b]) => {
      const t = window.studioTest;
      await t.prepareOpen(() => t.addDocument({ name: 'aba_a.json', text: a }));
      await t.prepareOpen(() => t.addDocument({ name: 'aba_b.json', text: b }));
    },
    [screen('aba_a', [1, 0, 0]), screen('aba_b', [0, 0, 1])],
  );
  const tab = name => p.locator('#tabs button').filter({ hasText: name }).first();
  const shown = () =>
    p.evaluate(() =>
      window.studioTest
        .getScene()
        .items.map(n => n.value?.text)
        .filter(text => typeof text === 'string' && text.startsWith('texto_')),
    );
  const switchTo = async name => {
    await tab(name).click();
    await p.waitForFunction(n => window.studioTest.getDocument().name === n, name);
    await p.waitForFunction(() => !document.querySelector('dialog.operation-preview'));
    // A prévia mostrada é a da aba escolhida, não a que o worker tinha antes.
    assert.deepEqual(await shown(), ['texto_' + name.replace('.json', '')], 'prévia depois de abrir ' + name);
  };
  const counts = () => p.evaluate(() => ({ ...window.__preparation }));
  const before = await counts();
  assert.ok(before.workers >= 1, 'a abertura usou o worker: ' + JSON.stringify(before));
  for (let i = 0; i < 3; i++) {
    await switchTo('aba_a.json');
    await switchTo('aba_b.json');
  }
  const after = await counts();
  // As duas abas já estavam abertas e o worker já tinha as duas: trocar não cria worker nem reenvia
  // documento. Antes, cada uma das seis trocas criava um worker e mandava o documento de novo.
  assert.deepEqual(
    { workers: after.workers - before.workers, documents: after.documents - before.documents },
    { workers: 0, documents: 0 },
  );
  // Editar continua refazendo o worker, porque os documentos dele ficaram velhos.
  await p.locator('#tree .select-node').filter({ hasText: /^rotulo$/ }).first().click();
  await p.locator('#canvas').focus();
  await p.keyboard.press('Delete');
  await p.waitForFunction(() => !window.studioTest.getDocument().text.includes('rotulo'));
  await switchTo('aba_a.json');
  assert.ok((await counts()).workers > after.workers, 'depois de editar, o worker é refeito');
  await tab('aba_b.json').click();
  await p.waitForFunction(() => window.studioTest.getDocument().name === 'aba_b.json');
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview'));
  // A aba editada aparece sem o rótulo apagado: o worker não guardou a versão antiga.
  assert.deepEqual(await shown(), []);
  assert.deepEqual(errors, []);
  console.log('tab-switch-worker-ui ok');
} finally {
  // A aba editada ficou sem salvar: destroy fecha sem a pergunta de salvar, que seguraria o close.
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
