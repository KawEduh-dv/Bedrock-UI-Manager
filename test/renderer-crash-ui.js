// DADOS-08, BLD-04: queda real do renderer com alteração não salva. Avisa, recarrega com a
// recuperação ou sai, e o fechamento funciona com a página morta ou travada.
//
//   node test/renderer-crash-ui.js [regex do nome do caso]
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const electronPath = createRequire(import.meta.url)('electron');
const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-queda-ui-')));
const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const body = text =>
  JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2) + '\n';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function launch(profile) {
  const app = await _electron.launch({ args: ['.', '--user-data-dir=' + profile], env, timeout: 120000 });
  const exited = new Promise(resolve => app.process().once('exit', () => resolve(true)));
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  return { app, p, exited };
}
const close = async app => {
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
};
const openFile = async (app, p, file) => {
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, file);
  await p.evaluate(() => document.getElementById('open').click());
  await p.waitForFunction(name => window.studioTest.getDocument().name === name, path.basename(file));
  await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
};
// O rascunho guardado em userData/recovery: é o que a queda não pode levar.
const draftHolds = async (profile, text) => {
  const folder = path.join(profile, 'recovery');
  for (const name of await fs.readdir(folder))
    if (name.endsWith('.json') && (await fs.readFile(path.join(folder, name), 'utf8')).includes(text)) return true;
  return false;
};
const editUntilStored = async (p, text, profile) => {
  await p.evaluate(text => {
    const t = window.studioTest;
    t.writeNodeProperties(t.getScene().items.find(node => node.value.type === 'label'), { text });
  }, text);
  await until(() => draftHolds(profile, text), 'o rascunho chegar ao disco', 10000);
};
const recoveredTab = name => name + ' · recuperado';
// Respostas dos diálogos nativos, em ordem. Sem resposta na fila o diálogo fica aberto, como na vida real.
const answerBoxes = (app, responses) =>
  app.evaluate(({ dialog }, responses) => {
    globalThis.boxes = [];
    dialog.showMessageBox = (...args) => {
      const box = args.at(-1);
      globalThis.boxes.push({ message: box.message, buttons: box.buttons, type: box.type });
      return responses.length ? Promise.resolve({ response: responses.shift() }) : new Promise(() => {});
    };
  }, responses);
const boxes = app => app.evaluate(() => globalThis.boxes);
const crash = app =>
  app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer();
  });
const inPage = (app, code) =>
  app.evaluate(({ BrowserWindow }, code) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(code), code);
async function until(check, what, ms = 20000) {
  const limit = Date.now() + ms;
  for (;;) {
    const value = await check().catch(() => undefined);
    if (value) return value;
    if (Date.now() > limit) throw Error('Esperei demais: ' + what);
    await sleep(150);
  }
}
const gone = (exited, what) =>
  Promise.race([exited, sleep(15000).then(() => false)]).then(done => assert(done, what));
const tabsInPage = app =>
  inPage(app, "[...document.querySelectorAll('#tabs .tab')].map(tab => tab.textContent.trim())");
// Nada volta sozinho: a caixa de rascunhos oferece, e a pessoa restaura.
const restoreDrafts = async app => {
  await until(() => inPage(app, "!!document.querySelector('dialog.recovery-dialog')"), 'a caixa de rascunhos');
  await inPage(
    app,
    "[...document.querySelectorAll('dialog.recovery-dialog button')].find(button => button.textContent === 'Restaurar todos').click()",
  );
};

const cases = {
  async 'a queda avisa e recarregar traz o rascunho de volta na mesma janela'() {
    const profile = path.join(temp, 'p-recarrega'),
      file = path.join(temp, 'recarrega.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(profile);
    try {
      await openFile(app, p, file);
      await editUntilStored(p, 'rascunho-recarregado', profile);
      await answerBoxes(app, [0]);
      await crash(app);
      await until(async () => (await boxes(app)).length, 'o aviso da queda');
      const [box] = await boxes(app);
      assert.match(box.message, /parou de funcionar/);
      assert.deepEqual(box.buttons, ['Recarregar com recuperação', 'Sair']);
      await until(() => inPage(app, 'window.studioTest?.ready === true'), 'a página voltar');
      await restoreDrafts(app);
      const tabs = await until(async () => {
        const rows = await tabsInPage(app);
        return rows.some(tab => tab.includes(recoveredTab('recarrega.json'))) && rows;
      }, 'o rascunho voltar à aba');
      assert(tabs.length >= 2, tabs.join());
      assert.match(
        await inPage(app, 'window.studioTest.getDocument().text'),
        /rascunho-recarregado/,
      );
      assert.match(await fs.readFile(file, 'utf8'), /orig/, 'a queda mexeu no arquivo');
      assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1);

      // A janela recarregada é uma janela normal: pede confirmação ao fechar com trabalho aberto.
      await answerBoxes(app, [2]);
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await until(async () => (await boxes(app)).length, 'a pergunta ao fechar');
      assert.match((await boxes(app))[0].message, /alterações não salvas/);
      assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1);
    } finally {
      await close(app);
    }
  },
  async 'Sair fecha o aplicativo e o rascunho volta na próxima abertura'() {
    const profile = path.join(temp, 'p-sair'),
      file = path.join(temp, 'sair.json');
    await fs.writeFile(file, body('orig'));
    const { app, p, exited } = await launch(profile);
    try {
      await openFile(app, p, file);
      await editUntilStored(p, 'rascunho-de-quem-saiu', profile);
      await answerBoxes(app, [1]);
      await crash(app);
      await gone(exited, 'Sair não encerrou o aplicativo');
    } finally {
      await close(app);
    }
    const again = await launch(profile);
    try {
      await restoreDrafts(again.app);
      await again.p.waitForFunction(
        name => [...document.querySelectorAll('#tabs .tab')].some(tab => tab.textContent.includes(name)),
        recoveredTab('sair.json'),
      );
      assert.match(
        await again.p.evaluate(() => window.studioTest.getDocument().text),
        /rascunho-de-quem-saiu/,
      );
    } finally {
      await close(again.app);
    }
  },
  async 'fechar a janela com a página morta encerra sem depender dela'() {
    const profile = path.join(temp, 'p-fecha'),
      file = path.join(temp, 'fecha.json');
    await fs.writeFile(file, body('orig'));
    const { app, p, exited } = await launch(profile);
    try {
      await openFile(app, p, file);
      await editUntilStored(p, 'rascunho-da-janela-fechada', profile);
      await answerBoxes(app, []);
      await crash(app);
      await until(async () => (await boxes(app)).length, 'o aviso da queda');
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()).catch(() => {});
      await gone(exited, 'a janela ficou presa com a página morta');
    } finally {
      await close(app);
    }
    const again = await launch(profile);
    try {
      await restoreDrafts(again.app);
      await again.p.waitForFunction(
        name => [...document.querySelectorAll('#tabs .tab')].some(tab => tab.textContent.includes(name)),
        recoveredTab('fecha.json'),
      );
    } finally {
      await close(again.app);
    }
  },
  async 'a pergunta de fechar aberta na hora da queda não prende a janela'() {
    for (const [name, answer] of [
      ['salvar', 0],
      ['descartar', 1],
    ]) {
      const profile = path.join(temp, 'p-pergunta-' + name),
        file = path.join(temp, name + '.json');
      await fs.writeFile(file, body('orig'));
      const { app, p, exited } = await launch(profile);
      try {
        await openFile(app, p, file);
        await editUntilStored(p, 'rascunho-' + name, profile);
        await app.evaluate(({ dialog }, answer) => {
          globalThis.boxes = [];
          dialog.showMessageBox = (...args) => {
            globalThis.boxes.push({ message: args.at(-1).message });
            if (globalThis.boxes.length > 1) return new Promise(() => {});
            return new Promise(resolve => {
              globalThis.answerClose = () => resolve({ response: answer });
            });
          };
        }, answer);
        await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
        await until(async () => (await boxes(app)).length, 'a pergunta ao fechar');
        await crash(app);
        await until(async () => (await boxes(app)).length === 2, 'o aviso da queda');
        await app.evaluate(() => globalThis.answerClose()).catch(() => {});
        await gone(exited, name + ' com a página morta deixou a janela presa');
      } finally {
        await close(app);
      }
    }
  },
  async 'página travada: Descartar fecha, e Salvar pergunta em vez de ficar parado'() {
    const file = path.join(temp, 'travada.json');
    await fs.writeFile(file, body('orig'));
    const discardProfile = path.join(temp, 'p-trava-descarta'),
      discard = await launch(discardProfile);
    try {
      await openFile(discard.app, discard.p, file);
      await editUntilStored(discard.p, 'rascunho-travado', discardProfile);
      await answerBoxes(discard.app, [1]);
      await discard.app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        void win.webContents.executeJavaScript('for (;;);').catch(() => {});
        setTimeout(() => win.close(), 300);
      });
      await gone(discard.exited, 'Descartar com a página travada deixou a janela presa');
    } finally {
      await close(discard.app);
    }

    const saveProfile = path.join(temp, 'p-trava-salva'),
      save = await launch(saveProfile);
    try {
      await openFile(save.app, save.p, file);
      await editUntilStored(save.p, 'rascunho-travado', saveProfile);
      await answerBoxes(save.app, [0, 0, 0, 1]);
      await save.app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        void win.webContents.executeJavaScript('for (;;);').catch(() => {});
        setTimeout(() => win.close(), 300);
      });
      await until(async () => (await boxes(save.app)).length === 2, 'o aviso de página sem resposta', 12000);
      const asked = await boxes(save.app);
      assert.match(asked[1].message, /não está respondendo/);
      assert.deepEqual(asked[1].buttons, ['Continuar esperando', 'Fechar sem salvar']);
      assert.equal(
        await save.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
        1,
        'Continuar esperando não pode fechar',
      );
      await save.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await gone(save.exited, 'Fechar sem salvar deixou a janela presa');
    } finally {
      await close(save.app);
    }
  },
  async 'página travada sem nada a perder também fecha'() {
    const { app, exited } = await launch(path.join(temp, 'p-trava-limpa'));
    try {
      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        void win.webContents.executeJavaScript('for (;;);').catch(() => {});
        setTimeout(() => win.close(), 300);
      });
      await gone(exited, 'a janela limpa ficou presa com a página travada');
    } finally {
      await close(app);
    }
  },
  async 'o aviso da queda sai no idioma da interface, mesmo sem a página para perguntar'() {
    const { app, p } = await launch(path.join(temp, 'p-idioma'));
    try {
      await p.evaluate(() => window.studioTest.settings.set('language', 'en'));
      await answerBoxes(app, [0]);
      await crash(app);
      await until(async () => (await boxes(app)).length, 'o aviso da queda');
      const [box] = await boxes(app);
      assert.equal(box.message, 'The editor stopped working.');
      assert.deepEqual(box.buttons, ['Reload with recovery', 'Quit']);
    } finally {
      await close(app);
    }
  },
  async 'segunda execução durante a queda foca o aviso e abre o arquivo depois de recarregar'() {
    const profile = path.join(temp, 'p-durante'),
      file = path.join(temp, 'durante.json');
    await fs.writeFile(file, body('durante'));
    const { app } = await launch(profile);
    try {
      await app.evaluate(({ dialog }) => {
        globalThis.boxes = [];
        dialog.showMessageBox = (...args) => {
          globalThis.boxes.push({ message: args.at(-1).message });
          return new Promise(resolve => {
            globalThis.answerCrash = () => resolve({ response: 0 });
          });
        };
      });
      await crash(app);
      await until(async () => (await boxes(app)).length, 'o aviso da queda');
      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        for (const method of ['show', 'focus']) win[method] = () => {};
      });
      const second = spawn(electronPath, ['.', '--user-data-dir=' + profile, file], { env, stdio: 'ignore' });
      const code = await Promise.race([
        new Promise(resolve => second.once('exit', resolve)),
        sleep(20000).then(() => 'continua aberta'),
      ]);
      if (code !== 0) second.kill();
      assert.equal(code, 0);
      await app.evaluate(() => globalThis.answerCrash());
      await until(async () => (await tabsInPage(app)).some(tab => tab.includes('durante.json')), 'o arquivo abrir');
    } finally {
      await close(app);
    }
  },
};

let failed = 0;
try {
  for (const [name, run] of Object.entries(cases)) {
    if (!only.test(name)) continue;
    try {
      await run();
      console.log('PASS', name);
    } catch (error) {
      failed++;
      console.log('FAIL', name, '\n  ', String(error?.stack || error).slice(0, 700));
    }
  }
} finally {
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
if (failed) process.exit(1);
