// DADOS-21, BLD-10: uma janela por perfil; a segunda execução só entrega o pedido à primeira.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const { OpenRequests, focusWindow, requestedFiles } = createRequire(import.meta.url)(
  '../single-instance.cjs',
);
const cwd = path.resolve('/trabalho');

test('aplicativo instalado: tudo que não é opção é arquivo pedido', () => {
  assert.deepEqual(
    requestedFiles(['Bedrock UI Manager.exe', '--flag', 'a.json', 'C:\\packs\\b c.json'], { cwd }),
    [path.resolve(cwd, 'a.json'), path.resolve(cwd, 'C:\\packs\\b c.json')],
  );
});

test('em desenvolvimento a pasta do aplicativo não conta como arquivo', () => {
  assert.deepEqual(
    requestedFiles(
      ['electron.exe', '--inspect=0', '--remote-debugging-port=0', '.', '--user-data-dir=x', 'a.json'],
      { development: true, cwd },
    ),
    [path.resolve(cwd, 'a.json')],
  );
  assert.deepEqual(
    requestedFiles(['electron.exe', '.', '--user-data-dir=x'], { development: true, cwd }),
    [],
  );
});

test('sem arquivos a execução não pede nada', () => {
  assert.deepEqual(requestedFiles(['app.exe'], { cwd }), []);
  assert.deepEqual(requestedFiles(['app.exe', '--user-data-dir=C:\\perfil'], { cwd }), []);
});

test('caminho relativo vale a partir da pasta de quem pediu', () => {
  assert.deepEqual(requestedFiles(['app.exe', 'ui/a.json'], { cwd: path.resolve('/pack') }), [
    path.resolve('/pack', 'ui/a.json'),
  ]);
});

const fakeWindow = ({ minimized = false, destroyed = false } = {}) => {
  const calls = [];
  return {
    calls,
    isDestroyed: () => destroyed,
    isMinimized: () => minimized,
    restore: () => calls.push('restore'),
    show: () => calls.push('show'),
    focus: () => calls.push('focus'),
  };
};

test('janela minimizada volta antes de ganhar foco', () => {
  const win = fakeWindow({ minimized: true });
  assert.equal(focusWindow(win), true);
  assert.deepEqual(win.calls, ['restore', 'show', 'focus']);
});

test('janela aberta só ganha foco, e sem janela não há o que focar', () => {
  const win = fakeWindow();
  focusWindow(win);
  assert.deepEqual(win.calls, ['show', 'focus']);
  assert.equal(focusWindow(undefined), false);
  const closed = fakeWindow({ destroyed: true });
  assert.equal(focusWindow(closed), false);
  assert.deepEqual(closed.calls, []);
});

test('pedido feito antes do editor estar pronto espera e chega uma vez só', () => {
  const delivered = [];
  const requests = new OpenRequests(files => delivered.push(files));
  requests.add(['a.json']);
  requests.add(['b.json']);
  assert.deepEqual(delivered, []);
  requests.listen();
  assert.deepEqual(delivered, [['a.json', 'b.json']]);
  requests.listen();
  assert.equal(delivered.length, 1);
  requests.add(['c.json']);
  assert.deepEqual(delivered[1], ['c.json']);
});

test('pedido feito com o editor recarregando espera ele voltar', () => {
  const delivered = [];
  const requests = new OpenRequests(files => delivered.push(files));
  requests.listen();
  requests.pause();
  requests.add(['a.json']);
  assert.deepEqual(delivered, []);
  requests.listen();
  assert.deepEqual(delivered, [['a.json']]);
});

test('sem arquivos pedidos o editor não recebe nada', () => {
  const delivered = [];
  const requests = new OpenRequests(files => delivered.push(files));
  requests.listen();
  requests.add([]);
  assert.deepEqual(delivered, []);
});
