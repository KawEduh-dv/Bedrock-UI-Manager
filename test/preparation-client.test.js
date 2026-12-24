import test from 'node:test';
import assert from 'node:assert/strict';
import { PreparationWorker } from '../src/preparation-client.js';

// The browser delivers a message too deep to rebuild as an empty one, or as a messageerror event.
class FakeWorker {
  static answer;
  postMessage(message) {
    setTimeout(() => FakeWorker.answer(this, message));
  }
  terminate() {}
}
const assets = { images: new Map(), languages: new Map(), metadata: new Map(), documentSources: new Map(), syntax: new Map() };
function environment() {
  globalThis.Worker = FakeWorker;
  globalThis.document = { styleSheets: [] };
  globalThis.location = { href: 'http://local/' };
}
const settles = promise =>
  Promise.race([
    promise.then(
      () => 'aprovado',
      error => error.message,
    ),
    new Promise(resolve => setTimeout(() => resolve('sem resposta'), 300)),
  ]);

test('resposta vazia do worker encerra o preparo em vez de deixar o arquivo preso', async () => {
  environment();
  FakeWorker.answer = worker => worker.onmessage({ data: null });
  const outcome = await settles(new PreparationWorker().init([], assets));
  assert.match(outcome, /não conseguiu trocar dados/);
});
test('pedido que chegou vazio ao worker também encerra o preparo', async () => {
  environment();
  FakeWorker.answer = worker => worker.onmessage({ data: { lost: true } });
  const outcome = await settles(new PreparationWorker().init([], assets));
  assert.match(outcome, /não conseguiu trocar dados/);
});
test('mensagem que não pôde ser refeita encerra o preparo', async () => {
  environment();
  FakeWorker.answer = worker => worker.onmessageerror();
  const outcome = await settles(new PreparationWorker().init([], assets));
  assert.match(outcome, /não conseguiu trocar dados/);
});
test('resposta normal continua chegando a quem pediu', async () => {
  environment();
  FakeWorker.answer = (worker, message) => worker.onmessage({ data: { id: message.id, ready: true } });
  assert.equal(await settles(new PreparationWorker().init([], assets)), 'aprovado');
});
