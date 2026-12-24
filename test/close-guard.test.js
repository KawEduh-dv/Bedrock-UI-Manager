import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const { CloseGuard } = createRequire(import.meta.url)('../close-guard.cjs');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function fixture({ response = 2, timeoutMs = 20, save } = {}) {
  const sent = [],
    boxes = [],
    win = {
      destroyed: false,
      isDestroyed() {
        return this.destroyed;
      },
      destroy() {
        this.destroyed = true;
      },
      webContents: { send: (channel, value) => sent.push([channel, value]) },
    },
    dialog = {
      showMessageBox: async (_window, options) => {
        boxes.push(options);
        return { response };
      },
    },
    guard = new CloseGuard({ window: () => win, dialog, timeoutMs, save }),
    close = () => {
      const event = { prevented: false, preventDefault: () => (event.prevented = true) };
      guard.onClose(event);
      return event;
    };
  return { guard, win, sent, boxes, close };
}

test('sem trabalho a perder a janela fecha na hora, sem falar com o renderer', () => {
  const { close, sent, win } = fixture();
  assert.equal(close().prevented, false);
  assert.deepEqual(sent, []);
  assert.equal(win.destroyed, false);
});

test('com trabalho a perder pergunta ao renderer antes de abrir a caixa', async () => {
  const { guard, close, sent, boxes } = fixture();
  guard.setDirty(true);
  assert.equal(close().prevented, true);
  assert.deepEqual(sent, [['close-request', 1]]);
  assert.equal(boxes.length, 0);
  guard.answer({
    id: 1,
    dirty: true,
    message: 'Mensagem',
    detail: 'Texturas: Nova textura',
    buttons: ['A', 'B', 'C'],
  });
  await tick();
  assert.equal(boxes.length, 1);
  assert.equal(boxes[0].detail, 'Texturas: Nova textura');
  assert.deepEqual(boxes[0].buttons, ['A', 'B', 'C']);
  assert.equal(boxes[0].cancelId, 2);
});

test('edição confirmada que deixou tudo limpo fecha sem caixa', async () => {
  const { guard, close, boxes, win } = fixture();
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: false });
  await tick();
  assert.equal(boxes.length, 0);
  assert.equal(win.destroyed, true);
});

test('renderer travado não fecha em silêncio: pergunta com o texto padrão', async () => {
  const { guard, close, boxes, win } = fixture({ timeoutMs: 5 });
  guard.setDirty(true);
  close();
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(boxes.length, 1);
  assert.equal(boxes[0].message, 'Há alterações não salvas.');
  assert.equal(win.destroyed, false);
});

test('resposta sem o campo dirty nunca fecha a janela', async () => {
  const { guard, close, boxes, win } = fixture();
  guard.setDirty(true);
  close();
  guard.answer({ id: 1 });
  await tick();
  assert.equal(boxes.length, 1);
  assert.equal(win.destroyed, false);
});

test('resposta atrasada de um pedido antigo é ignorada', async () => {
  const { guard, close, boxes } = fixture();
  guard.setDirty(true);
  close();
  guard.answer({ id: 7, dirty: false });
  await tick();
  assert.equal(boxes.length, 0);
  guard.answer({ id: 1, dirty: true });
  await tick();
  assert.equal(boxes.length, 1);
});

test('segundo clique no X enquanto pergunta não abre outra caixa', async () => {
  const { guard, close, sent, boxes } = fixture();
  guard.setDirty(true);
  close();
  assert.equal(close().prevented, true);
  assert.equal(sent.length, 1);
  guard.answer({ id: 1, dirty: true });
  await tick();
  assert.equal(boxes.length, 1);
});

test('Salvar e fechar entrega ao renderer e só fecha limpo', async () => {
  const { guard, close, sent, win } = fixture({ response: 0 });
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: true });
  await tick();
  assert.deepEqual(sent.at(-1), ['save-close', undefined]);
  assert.equal(guard.closeSaved(), false);
  assert.equal(win.destroyed, false);
  guard.setDirty(false);
  assert.equal(guard.closeSaved(), true);
  assert.equal(win.destroyed, true);
});

test('Salvar e fechar espera quem sabe se a página responde, sem abrir outra pergunta', async () => {
  let deliver;
  const { guard, close, sent, boxes } = fixture({
    response: 0,
    save: send =>
      new Promise(resolve => {
        deliver = () => resolve(send());
      }),
  });
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: true });
  await tick();
  assert.deepEqual(sent, [['close-request', 1]], 'pediu antes de saber se a página responde');
  assert.equal(close().prevented, true);
  assert.equal(boxes.length, 1, 'outro pedido de fechar abriu outra pergunta');
  deliver();
  await tick();
  assert.deepEqual(sent.at(-1), ['save-close', undefined]);
});

test('Descartar limpa no renderer antes de fechar', async () => {
  const { guard, close, sent, win } = fixture({ response: 1, timeoutMs: 200 });
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: true });
  await tick();
  assert.deepEqual(sent.at(-1), ['discard-close', undefined]);
  assert.equal(win.destroyed, false);
  guard.closeDiscarded();
  assert.equal(win.destroyed, true);
});

test('Descartar com renderer travado fecha mesmo assim', async () => {
  const { guard, close, win } = fixture({ response: 1, timeoutMs: 5 });
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: true });
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(win.destroyed, true);
});

test('janela que caiu fecha sem perguntar: quem salvaria não existe mais', () => {
  const { guard, close, win, sent, boxes } = fixture({ response: 0 });
  win.webContents.isCrashed = () => true;
  guard.setDirty(true);
  assert.equal(close().prevented, false);
  assert.deepEqual(sent, []);
  assert.equal(boxes.length, 0);
});

test('Continuar editando deixa a janela aberta e permite pedir de novo', async () => {
  const { guard, close, sent, win } = fixture({ response: 2 });
  guard.setDirty(true);
  close();
  guard.answer({ id: 1, dirty: true });
  await tick();
  await tick();
  assert.equal(win.destroyed, false);
  close();
  assert.deepEqual(sent.at(-1), ['close-request', 2]);
});
