// DADOS-08, BLD-04: a página da janela morre ou trava e o aplicativo não fica preso nela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { RendererWatch, texts } = createRequire(import.meta.url)('../renderer-watch.cjs');
const fakeWindow = ({ answer = true } = {}) => {
  const win = {
    destroyed: false,
    scripts: [],
    isDestroyed: () => win.destroyed,
    destroy: () => {
      win.destroyed = true;
    },
    webContents: {
      executeJavaScript: code => {
        win.scripts.push(code);
        return answer === true ? Promise.resolve(true) : answer === 'error' ? Promise.reject(Error('x')) : new Promise(() => {});
      },
    },
  };
  return win;
};
const setup = ({ responses = [], win = fakeWindow(), ...options } = {}) => {
  const seen = { boxes: [], reloads: 0, notified: [] };
  const dialog = {
    showMessageBox: async (_window, box) => {
      seen.boxes.push(box);
      return { response: responses.shift() ?? 0 };
    },
  };
  const watch = new RendererWatch({
    window: () => win,
    dialog,
    reload: () => seen.reloads++,
    gone: details => seen.notified.push(details),
    timeoutMs: 20,
    ...options,
  });
  return { watch, win, seen, dialog };
};
const crash = { reason: 'crashed', exitCode: 1 };

test('a queda avisa e oferece recarregar ou sair', async () => {
  const { watch, seen } = setup();
  await watch.gone(crash);
  assert.equal(seen.boxes.length, 1);
  assert.equal(seen.boxes[0].type, 'error');
  assert.deepEqual(seen.boxes[0].buttons, ['Recarregar com recuperação', 'Sair']);
  assert.match(seen.boxes[0].detail, /rascunhos/);
  assert.deepEqual(seen.notified, [crash]);
  assert.equal(watch.down, true, 'até a página voltar, ela continua fora do ar');
});

test('Recarregar recarrega, e Esc também: a janela não fica morta', async () => {
  const { watch, seen, win } = setup({ responses: [0] });
  await watch.gone(crash);
  assert.equal(seen.boxes[0].defaultId, 0);
  assert.equal(seen.boxes[0].cancelId, 0);
  assert.equal(seen.reloads, 1);
  assert.equal(win.destroyed, false);
  watch.back();
  assert.equal(watch.down, false);
});

test('Sair fecha a janela sem passar pela página', async () => {
  const { watch, seen, win } = setup({ responses: [1] });
  await watch.gone(crash);
  assert.equal(win.destroyed, true);
  assert.equal(seen.reloads, 0);
  assert.deepEqual(win.scripts, []);
});

test('todo motivo de queda avisa; saída limpa e janela já fechada não', async () => {
  for (const reason of ['crashed', 'killed', 'oom', 'abnormal-exit', 'launch-failed', 'integrity-failure']) {
    const { watch, seen } = setup();
    await watch.gone({ reason });
    assert.equal(seen.boxes.length, 1, reason);
  }
  const clean = setup();
  await clean.watch.gone({ reason: 'clean-exit' });
  assert.equal(clean.seen.boxes.length, 0);
  assert.equal(clean.watch.down, false);
  const closed = setup();
  closed.win.destroyed = true;
  await closed.watch.gone(crash);
  assert.equal(closed.seen.boxes.length, 0);
  const none = setup({ window: () => undefined });
  await none.watch.gone(crash);
  assert.equal(none.seen.boxes.length, 0);
});

test('falta de memória diz o que fazer antes de recarregar', async () => {
  const { watch, seen } = setup();
  await watch.gone({ reason: 'oom' });
  assert.match(seen.boxes[0].detail, /^O computador ficou sem memória/);
});

test('o aviso sai no idioma da interface', async () => {
  const { watch, seen } = setup();
  watch.language = 'en';
  await watch.gone({ reason: 'oom' });
  assert.deepEqual(seen.boxes[0].buttons, ['Reload with recovery', 'Quit']);
  assert.match(seen.boxes[0].detail, /^The computer ran out of memory/);
  watch.language = 'xx';
  assert.equal(watch.text, texts['pt-BR']);
});

test('segunda queda com o aviso aberto não empilha outro aviso', async () => {
  const { watch, seen, dialog } = setup();
  let answer;
  dialog.showMessageBox = async (_window, box) => {
    seen.boxes.push(box);
    return new Promise(resolve => {
      answer = resolve;
    });
  };
  const first = watch.gone(crash);
  await watch.gone(crash);
  assert.equal(seen.boxes.length, 1);
  answer({ response: 0 });
  await first;
  assert.equal(seen.reloads, 1);
  const next = watch.gone(crash);
  assert.equal(seen.boxes.length, 2, 'uma queda depois de recarregar precisa avisar de novo');
  answer({ response: 0 });
  await next;
});

test('janela fechada com o aviso aberto não recarrega nem fecha de novo', async () => {
  const { watch, seen, win, dialog } = setup();
  let answer;
  dialog.showMessageBox = async () =>
    new Promise(resolve => {
      answer = resolve;
    });
  const pending = watch.gone(crash);
  await Promise.resolve();
  win.destroy();
  answer({ response: 0 });
  await pending;
  assert.equal(seen.reloads, 0);
});

test('fechar com a página morta destrói a janela e não deixa o fechamento seguir sozinho', async () => {
  const { watch, win } = setup({ responses: [0] });
  await watch.gone(crash);
  let prevented = false;
  assert.equal(watch.closing({ preventDefault: () => (prevented = true) }, true), true);
  assert.equal(prevented, true);
  assert.equal(win.destroyed, true);
});

const untouched = {
  preventDefault: () => {
    throw Error('não devia');
  },
};
test('fechar com a página viva segue o caminho normal', async () => {
  for (const dirty of [true, false]) {
    const { watch, win } = setup();
    assert.equal(watch.closing(untouched, dirty), false);
    await new Promise(resolve => setTimeout(resolve, 40));
    assert.equal(win.destroyed, false);
  }
});

test('com a página travada e nada a perder a janela sai sem esperar a página', async () => {
  const { watch, win } = setup({ win: fakeWindow({ answer: 'never' }) });
  assert.equal(watch.closing(untouched, false), false);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(win.destroyed, true);
});

test('com a página travada e trabalho a perder quem decide é a pergunta de fechar', async () => {
  const { watch, win } = setup({ win: fakeWindow({ answer: 'never' }) });
  assert.equal(watch.closing(untouched, true), false);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(win.destroyed, false);
  assert.deepEqual(win.scripts, []);
});

test('janela que fechou enquanto esperava a resposta não é fechada de novo', async () => {
  const { watch, win } = setup({ win: fakeWindow({ answer: 'never' }) });
  watch.closing(untouched, false);
  win.destroyed = true;
  win.destroy = () => {
    throw Error('Object has been destroyed');
  };
  await new Promise(resolve => setTimeout(resolve, 60));
});

test('ask responde pela página viva e não espera a travada nem a morta', async () => {
  assert.equal(await setup().watch.ask('1'), true);
  assert.equal(await setup({ win: fakeWindow({ answer: 'error' }) }).watch.ask('1'), false);
  const stuck = setup({ win: fakeWindow({ answer: 'never' }) });
  const started = Date.now();
  assert.equal(await stuck.watch.ask('1'), false);
  assert(Date.now() - started < 1000);
  const dead = setup({ win: fakeWindow({ answer: 'never' }), responses: [0] });
  await dead.watch.gone(crash);
  assert.equal(await dead.watch.ask('1'), false);
  assert.deepEqual(dead.win.scripts, []);
});

test('Salvar e fechar com a página viva deixa a página salvar', async () => {
  const { watch, seen, win } = setup();
  let saved = 0;
  await watch.saveAndClose(() => saved++);
  assert.equal(saved, 1);
  assert.equal(seen.boxes.length, 0);
  assert.equal(win.destroyed, false);
});

test('Salvar e fechar com a página morta fecha: os rascunhos ficam para a próxima abertura', async () => {
  const { watch, win } = setup({ responses: [0] });
  await watch.gone(crash);
  let saved = 0;
  await watch.saveAndClose(() => saved++);
  assert.equal(saved, 0);
  assert.equal(win.destroyed, true);
});

test('Salvar e fechar com a página travada pergunta e nunca fecha sem a pessoa decidir', async () => {
  const waiting = setup({ win: fakeWindow({ answer: 'never' }), responses: [0] });
  let saved = 0;
  await waiting.watch.saveAndClose(() => saved++);
  assert.equal(saved, 0);
  assert.equal(waiting.win.destroyed, false);
  assert.deepEqual(waiting.seen.boxes[0].buttons, ['Continuar esperando', 'Fechar sem salvar']);
  assert.equal(waiting.seen.boxes[0].cancelId, 0);

  const closing = setup({ win: fakeWindow({ answer: 'never' }), responses: [1] });
  await closing.watch.saveAndClose(() => saved++);
  assert.equal(closing.win.destroyed, true);
});
