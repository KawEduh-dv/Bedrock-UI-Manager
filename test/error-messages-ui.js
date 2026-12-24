// DADOS-22: cada falha de abrir, salvar ou exportar diz o que aconteceu e o que fazer, sem código
// nem caminho temporário, e continua na tela até ser resolvida ou fechada.
//
//   node test/error-messages-ui.js [regex do nome do caso]
import { _electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-erros-ui-')));
const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const env = { ...process.env, STUDIO_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const raw = /E[A-Z]{3,}|\.tmp|no such file|no space|invalid zip|call stack|realpath/;
const body = text =>
  JSON.stringify({ namespace: 't', main: { type: 'label', text, size: [100, 20] } }, null, 2) + '\n';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function launch(profile) {
  const app = await _electron.launch({ args: ['.', '--user-data-dir=' + profile], env, timeout: 120000 });
  const p = await app.firstWindow();
  await p.waitForFunction(() => window.studioTest?.ready, null, { timeout: 120000 });
  await p.evaluate(() => window.studioTest.settings.set('preload', false));
  return { app, p };
}
const close = async app => {
  await app
    .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy()))
    .catch(() => {});
  await app.close().catch(() => {});
};
const stubOpen = (app, files) =>
  app.evaluate(({ dialog }, files) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: files });
  }, files);
const stubSave = (app, file) =>
  app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, file);
const openFile = async (app, p, file) => {
  await stubOpen(app, [file]);
  await p.evaluate(() => document.getElementById('open').click());
  await p.waitForFunction(name => window.studioTest.getDocument().name === name, path.basename(file));
};
const edit = (p, text) =>
  p.evaluate(text => {
    const t = window.studioTest;
    t.getDocument().edit(['main', 'text'], text);
    t.render();
  }, text);
// Como o Node falha de verdade: código, syscall e o caminho que ele tentou usar.
const failWrites = (app, code, match) =>
  app.evaluate(
    (_electron, { code, match }) => {
      const fs = process.mainModule.require('node:fs/promises');
      globalThis.realWrite ??= fs.writeFile;
      fs.writeFile = async (target, ...rest) => {
        if (new RegExp(match).test(String(target)))
          throw Object.assign(Error(code + ": simulated failure, open '" + target + "'"), {
            code,
            syscall: 'open',
            path: String(target),
          });
        return globalThis.realWrite(target, ...rest);
      };
    },
    { code, match },
  );
const restoreWrites = app =>
  app.evaluate(() => {
    process.mainModule.require('node:fs/promises').writeFile = globalThis.realWrite;
  });
const notice = p =>
  p.evaluate(() => {
    const node = document.getElementById('toast');
    return {
      text: node.textContent,
      visible: node.classList.contains('visible'),
      lasting: node.classList.contains('lasting'),
      actions: [...node.querySelectorAll('button')].map(button => button.textContent),
    };
  });
const noticeAction = (p, label) =>
  p.evaluate(label => {
    const button = [...document.querySelectorAll('#toast button')].find(b => b.textContent === label);
    if (!button) throw Error('Sem o botão ' + label + ': ' + document.getElementById('toast').textContent);
    button.click();
  }, label);
const waitNotice = (p, source) =>
  p.waitForFunction(
    source => new RegExp(source).test(document.getElementById('toast').textContent),
    source,
    { timeout: 15000 },
  );
const pressSave = async p => {
  await p.locator('#canvas').focus();
  await p.keyboard.press('Control+s');
};

const cases = {
  async 'sem espaço ao salvar: diz o que fazer, não mostra o temporário e fica até resolver'() {
    const profile = path.join(temp, 'p-salvar'),
      file = path.join(temp, 'salvar.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(profile);
    try {
      await openFile(app, p, file);
      await edit(p, 'novo');
      await failWrites(app, 'ENOSPC', '\\.tmp$');
      await pressSave(p);
      await waitNotice(p, '^Não salvo: o disco está sem espaço');
      const first = await notice(p);
      assert.match(first.text, /Libere espaço/);
      assert.match(first.text, /salvar\.json/);
      assert.doesNotMatch(first.text, raw);
      assert.deepEqual(first.actions, ['Tentar de novo', 'Salvar como…', 'Fechar']);
      assert.match(await fs.readFile(file, 'utf8'), /orig/);

      await sleep(8000);
      const later = await notice(p);
      assert(later.visible, 'o erro de salvamento sumiu sozinho');
      assert.equal(later.text, first.text);

      await p.evaluate(() => {
        const area = window.studioTest.toastArea;
        area.delay = 200;
        area.note('Aviso que passa por cima');
      });
      assert.match((await notice(p)).text, /Aviso que passa por cima/);
      await waitNotice(p, '^Não salvo: o disco está sem espaço');
      assert((await notice(p)).lasting, 'o aviso rápido levou o erro embora');

      await noticeAction(p, 'Tentar de novo');
      await waitNotice(p, '^Não salvo: o disco está sem espaço');
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().dirty), true);

      await restoreWrites(app);
      await noticeAction(p, 'Tentar de novo');
      await p.waitForFunction(() => !window.studioTest.getDocument().dirty);
      assert.match(await fs.readFile(file, 'utf8'), /novo/);
      await p.waitForFunction(() => !document.getElementById('toast').classList.contains('lasting'));

      // O detalhe técnico fica guardado, sem a pasta da pessoa.
      const log = await fs.readFile(path.join(profile, 'logs', 'erros.log'), 'utf8');
      assert.match(log, /ENOSPC/);
      assert.match(log, /simulated failure/);
      const rows = log
        .trim()
        .split('\n')
        .map(line => JSON.parse(line));
      assert(
        !rows.some(row => (row.message + row.stack).includes(os.homedir())),
        'o registro expôs a pasta da pessoa',
      );
    } finally {
      await close(app);
    }
  },
  async 'Salvar como no aviso leva a aba para outro arquivo e encerra o aviso'() {
    const file = path.join(temp, 'como.json'),
      other = path.join(temp, 'como-outro.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(path.join(temp, 'p-como'));
    try {
      await openFile(app, p, file);
      await edit(p, 'novo');
      await failWrites(app, 'EROFS', 'como\\.json\\..*\\.tmp$');
      await pressSave(p);
      await waitNotice(p, '^Não salvo: este disco só permite leitura');
      await stubSave(app, other);
      await noticeAction(p, 'Salvar como…');
      await p.waitForFunction(() => window.studioTest.getDocument().name === 'como-outro.json');
      assert.match(await fs.readFile(other, 'utf8'), /novo/);
      assert.equal((await notice(p)).lasting, false);
    } finally {
      await restoreWrites(app).catch(() => {});
      await close(app);
    }
  },
  async 'Fechar tira o aviso, e Salvar e fechar que falha mantém a janela e explica'() {
    const file = path.join(temp, 'fechar.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(path.join(temp, 'p-fechar'));
    try {
      await openFile(app, p, file);
      await edit(p, 'novo');
      await failWrites(app, 'EIO', '\\.tmp$');
      await pressSave(p);
      await waitNotice(p, '^Não salvo: o disco não respondeu');
      await noticeAction(p, 'Fechar');
      await p.waitForFunction(() => !document.getElementById('toast').classList.contains('visible'));

      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = async () => ({ response: 0 });
      });
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
      await p.waitForFunction(() => document.getElementById('toast').classList.contains('lasting'));
      assert.match((await notice(p)).text, /^Não salvo: o disco não respondeu/);
      assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1);
    } finally {
      await restoreWrites(app).catch(() => {});
      await close(app);
    }
  },
  async 'salvamento automático que falha avisa e sai sozinho quando volta a gravar'() {
    const file = path.join(temp, 'auto.json');
    await fs.writeFile(file, body('orig'));
    const { app, p } = await launch(path.join(temp, 'p-auto'));
    try {
      await openFile(app, p, file);
      await p.evaluate(() => {
        const t = window.studioTest;
        t.settings.set('autoSave', true);
        t.settings.set('autoSaveFiles', true);
        t.settings.set('autoSaveInterval', 3600);
      });
      await edit(p, 'novo');
      await failWrites(app, 'ENOSPC', '\\.tmp$');
      await p.evaluate(() => window.studioTest.autoSave.flush());
      const failed = await notice(p);
      assert.match(failed.text, /^Não salvo: o disco está sem espaço/);
      assert(failed.lasting);
      assert.doesNotMatch(await p.locator('#status').textContent(), raw);
      await restoreWrites(app);
      await edit(p, 'novo de novo');
      await p.evaluate(() => window.studioTest.autoSave.flush());
      assert.match(await fs.readFile(file, 'utf8'), /novo de novo/);
      assert.equal((await notice(p)).lasting, false);
    } finally {
      await close(app);
    }
  },
  async 'recente que sumiu: explica e a entrada pode sair da lista'() {
    const profile = path.join(temp, 'p-recente'),
      gone = path.join(temp, 'sumiu.json'),
      kept = path.join(temp, 'ficou.json');
    await fs.writeFile(gone, body('sumiu'));
    await fs.writeFile(kept, body('ficou'));
    const { app, p } = await launch(profile);
    try {
      await openFile(app, p, gone);
      await openFile(app, p, kept);
      await fs.rm(gone);
      await p.evaluate(() => window.studioTest.workspaceHome.open());
      const card = p.locator('.studio-home-card', { hasText: 'sumiu.json' });
      await card.click();
      await p.waitForFunction(() => window.studioTest.workspaceHome.status.textContent);
      const message = await p.evaluate(() => window.studioTest.workspaceHome.status.textContent);
      assert.match(message, /^Não foi possível abrir: este arquivo não está mais neste caminho/);
      assert.match(message, /sumiu\.json/);
      assert.doesNotMatch(message, raw);
      await p
        .locator('.studio-home-entry', { hasText: 'sumiu.json' })
        .getByRole('button', { name: 'Remover da lista' })
        .click();
      await card.waitFor({ state: 'detached' });
      assert.equal(await p.locator('.studio-home-card', { hasText: 'ficou.json' }).count(), 1);
      assert.equal(await p.evaluate(() => window.studioTest.workspaceHome.status.textContent), '');
      const stored = JSON.parse(await fs.readFile(path.join(profile, 'recent-files.json'), 'utf8'));
      assert.deepEqual(
        stored.map(row => row.name),
        ['ficou.json'],
      );
    } finally {
      await close(app);
    }
  },
  async 'arquivo que não é ZIP e JSON fundo demais explicam e ficam na tela'() {
    const bad = path.join(temp, 'naozip.mcpack'),
      deep = path.join(temp, 'profundo.json');
    await fs.writeFile(bad, 'isto nao e um zip');
    const nest = n => '{"namespace":"d","main":{"type":"panel","x":' + '['.repeat(n) + ']'.repeat(n) + '}}';
    await fs.writeFile(deep, nest(200000));
    const { app, p } = await launch(path.join(temp, 'p-zip'));
    try {
      await stubOpen(app, [bad]);
      await p.evaluate(() => document.getElementById('archive').click());
      await waitNotice(p, '^Não foi possível abrir: este arquivo não é um ZIP válido');
      const zip = await notice(p);
      assert.match(zip.text, /naozip\.mcpack/);
      assert.doesNotMatch(zip.text, raw);
      assert(zip.lasting, 'o erro do ZIP vai sumir sozinho');
      await noticeAction(p, 'Fechar');

      await stubOpen(app, [deep]);
      await p.evaluate(() => document.getElementById('open').click());
      // Ele abre, só no código: não é uma falha, e quem segura a explicação na tela é o status.
      await waitNotice(p, '^Este arquivo tem mais de 256 níveis');
      const nested = await notice(p);
      assert.doesNotMatch(nested.text, raw);
      assert.equal(await p.evaluate(() => window.studioTest.getDocument().name), 'profundo.json');
      assert.match(await p.locator('#status').textContent(), /mais de 256 níveis/);
    } finally {
      await close(app);
    }
  },
  async 'exportar sem espaço no destino explica e não mostra o código'() {
    const root = path.join(temp, 'pack'),
      out = path.join(temp, 'saida');
    await fs.mkdir(path.join(root, 'ui'), { recursive: true });
    await fs.mkdir(out, { recursive: true });
    await fs.writeFile(
      path.join(root, 'manifest.json'),
      JSON.stringify({
        format_version: 2,
        header: { name: 'x', uuid: '1140b38c-2796-470e-8f42-3e5b32f273ce', version: [1, 0, 0] },
        modules: [{ type: 'resources', uuid: '1fd6dd71-35a8-458d-916d-4a7e35bef8be', version: [1, 0, 0] }],
      }),
    );
    await fs.writeFile(path.join(root, 'ui', 'tela.json'), body('x'));
    await fs.writeFile(path.join(root, 'ui', '_ui_defs.json'), '{"ui_defs":["ui/tela.json"]}');
    const { app, p } = await launch(path.join(temp, 'p-exportar'));
    try {
      await stubOpen(app, [root]);
      await p.evaluate(() => document.getElementById('folder').click());
      await p.waitForFunction(() => window.studioTest.assets.files?.length > 0, null, { timeout: 30000 });
      await openFile(app, p, path.join(root, 'ui', 'tela.json'));
      await stubOpen(app, [out]);
      await failWrites(app, 'ENOSPC', out.replaceAll('\\', '\\\\'));
      await p.evaluate(() => document.getElementById('export-folder').click());
      const goOn = p.getByRole('button', { name: 'Continuar exportação', exact: true });
      await goOn.waitFor({ timeout: 8000 }).catch(() => {});
      if (await goOn.isVisible().catch(() => false)) await goOn.click();
      await waitNotice(p, '^Não exportado: o disco de destino está sem espaço');
      const failed = await notice(p);
      assert.doesNotMatch(failed.text, raw);
      assert(failed.lasting);
    } finally {
      await restoreWrites(app).catch(() => {});
      await close(app);
    }
  },
  async 'fonte de recursos que sumiu avisa em português ao abrir o aplicativo'() {
    const profile = path.join(temp, 'p-fonte'),
      missing = path.join(temp, 'fonte-que-sumiu');
    await fs.mkdir(profile, { recursive: true });
    await fs.writeFile(
      path.join(profile, 'resource-sources.json'),
      JSON.stringify({ sources: [{ root: missing, mount: '' }] }),
    );
    const { app, p } = await launch(profile);
    try {
      await waitNotice(p, 'fonte-que-sumiu');
      const line = (await notice(p)).text.split('\n').find(text => text.includes('fonte-que-sumiu'));
      assert.match(line, /^Uma pasta de recursos salva não foi encontrada\./);
      assert(line.endsWith('Pasta: ' + missing), line);
      assert.doesNotMatch(line.replace(missing, ''), raw);
    } finally {
      await close(app);
    }
  },
  async 'JSON inválido abre na aba, sem aviso falso de que não abriu'() {
    const kinds = {
      'truncado.json': '{"namespace":"t","main":{"type":"panel"',
      'vazio.json': '',
      'espacos.json': '   \n  ',
      'raiz_array.json': '[1, 2]',
      'raiz_numero.json': '7',
      'raiz_null.json': 'null',
      'raiz_texto.json': '"texto"',
      'binario.json': Buffer.from([0, 255, 1, 254, 2, 253]),
    };
    const { app, p } = await launch(path.join(temp, 'p-invalido'));
    try {
      for (const [name, content] of Object.entries(kinds)) {
        const file = path.join(temp, name);
        await fs.writeFile(file, content);
        await openFile(app, p, file);
        await p.waitForFunction(() => !document.querySelector('dialog.operation-preview[open]'));
        await p.waitForTimeout(400);
        const shown = await notice(p);
        assert.equal(shown.lasting, false, name + ': ' + shown.text);
        assert.doesNotMatch(shown.text, /inesperado/, name);
        assert.equal(await p.evaluate(() => window.studioTest.getDocument().name), name);
      }
    } finally {
      await close(app);
    }
  },
  async 'aviso rápido continua sumindo sozinho e validação da tela não vira aviso fixo'() {
    const { app, p } = await launch(path.join(temp, 'p-rapido'));
    try {
      await p.evaluate(() => {
        const area = window.studioTest.toastArea;
        area.delay = 200;
        area.note('Aviso rápido');
      });
      assert.equal((await notice(p)).lasting, false);
      await p.waitForFunction(() => !document.getElementById('toast').classList.contains('visible'));
      // O que a própria tela recusa é aviso rápido: quem recusou aqui foi o botão Formatar.
      await p.evaluate(() => {
        window.studioTest.getDocument().setText('{');
        document.getElementById('format').click();
      });
      await waitNotice(p, '^Corrija a sintaxe antes de formatar');
      assert.equal((await notice(p)).lasting, false);
      await p.waitForFunction(() => !document.getElementById('toast').classList.contains('visible'));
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
