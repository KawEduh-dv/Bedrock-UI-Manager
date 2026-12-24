// O preparo em segundo plano sempre responde: sem resposta, a caixa de abertura nunca fechava (DADOS-29).
import test from 'node:test';
import assert from 'node:assert/strict';

const workers = [];
class FakeWorker {
  constructor() {
    workers.push(this);
    this.sent = [];
  }
  postMessage(message) {
    this.sent.push(message);
  }
  terminate() {}
}
globalThis.Worker = FakeWorker;
globalThis.document = { styleSheets: [] };
globalThis.CSSRule = { FONT_FACE_RULE: 5 };
const { PreparationWorker } = await import('../src/preparation-client.js');
const assets = () => ({
  images: new Map(),
  languages: new Map(),
  documentSources: new Map(),
  syntax: new WeakSet(),
  metadata: new Map(),
  locale: 'pt_BR',
});
const started = () => {
  const preparation = new PreparationWorker(),
    ready = preparation.init([], assets());
  return { preparation, ready, worker: workers.at(-1) };
};
const settled = promise =>
  Promise.race([
    promise.then(
      () => 'cumprida',
      error => error.message,
    ),
    new Promise(resolve => setTimeout(() => resolve('sem resposta'), 200)),
  ]);

test('mensagem que o worker não leu encerra o pedido com erro', async () => {
  const { ready, worker } = started();
  worker.onmessage({ data: { lost: true } });
  assert.match(await settled(ready), /não conseguiu trocar dados/);
});
test('resposta que não pôde ser lida encerra o pedido com erro', async () => {
  const { ready, worker } = started();
  worker.onmessageerror();
  assert.match(await settled(ready), /não conseguiu trocar dados/);
});
test('erro do worker continua encerrando os pedidos', async () => {
  const { ready, worker } = started();
  worker.onerror({ message: 'falhou' });
  assert.equal(await settled(ready), 'falhou');
});
test('pedido normal continua sendo respondido pelo id', async () => {
  const { ready, worker } = started();
  worker.onmessage({ data: { id: worker.sent[0].id, ready: true, syntax: [] } });
  assert.equal(await settled(ready), 'cumprida');
});
test('o worker avisa quando recebe uma mensagem ilegível', async () => {
  const sent = [];
  globalThis.self = { postMessage: message => sent.push(message) };
  await import('../src/preparation-worker.js');
  await globalThis.self.onmessage({ data: null });
  assert.deepEqual(sent, [{ lost: true }]);
});
