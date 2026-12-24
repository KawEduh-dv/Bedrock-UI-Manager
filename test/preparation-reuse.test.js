// BLD-15: trocar de aba reaproveita o worker de preparação. Antes, cada troca criava um worker novo e
// reenviava todos os documentos por structured clone. Aqui o cliente fala com o worker de verdade,
// numa ponte em memória, e a cena do worker é comparada com o layout feito na própria thread.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { layout } from '../src/layout.js';

const messages = [];
let current;
class FakeWorker {
  constructor() {
    current = this;
  }
  postMessage(message) {
    messages.push(message);
    setTimeout(() => globalThis.self.onmessage({ data: structuredClone(message) }));
  }
  terminate() {}
}
globalThis.Worker = FakeWorker;
globalThis.document = { styleSheets: [] };
globalThis.self = {
  postMessage: message => current.onmessage({ data: structuredClone(message) }),
  fonts: { add() {} },
};
globalThis.OffscreenCanvas = class {
  getContext() {
    return { font: '', measureText: text => ({ width: String(text).length * 6 }) };
  }
};
await import('../src/preparation-worker.js');
const { PreparationWorker } = await import('../src/preparation-client.js');

const assets = (revision = 1) => ({
  images: new Map(),
  languages: new Map(),
  metadata: new Map(),
  documentSources: new Map(),
  syntax: new WeakMap(),
  locale: 'pt_BR',
  revision,
});
// Duas bases com o mesmo namespace: quem vem primeiro no índice define o tamanho do filho.
const tela = {
    namespace: 'tela',
    main: { type: 'panel', size: [100, 100], controls: [{ 'filho@base.caixa': {} }] },
  },
  pequena = { namespace: 'base', caixa: { type: 'panel', size: [10, 10] } },
  grande = { namespace: 'base', caixa: { type: 'panel', size: [40, 40] } };
const size = scene => {
  const node = scene.items.find(n => n.runtimeName === 'filho');
  return [node.w, node.h];
};
const local = order => {
  const registry = new Registry();
  registry.set(order);
  return size(layout(tela, 'main', registry, 200, 200, {}, { retainStates: true }));
};
const remote = async (worker, order) => {
  const scene = (
    await worker.layout({
      document: order.indexOf(tela),
      root: 'main',
      width: 200,
      height: 200,
      globals: {},
      options: { retainStates: true },
      inventory: new Map(),
      dimensions: {},
    })
  ).scene;
  assert.ok(
    scene.items.every(n => order.includes(n.context)),
    'cada controle volta ligado ao documento da janela',
  );
  return size(scene);
};
const lastInit = () => messages.filter(m => m.type === 'init').at(-1);

test('trocar a ordem do índice não cria worker nem reenvia documentos', async () => {
  const worker = new PreparationWorker(),
    first = [tela, pequena, grande],
    second = [tela, grande, pequena];
  assert.notDeepEqual(local(first), local(second), 'a ordem do índice muda o resultado');
  await worker.init(first, assets());
  assert.deepEqual(await remote(worker, first), local(first));
  assert.ok(lastInit().fonts, 'fontes vão na criação do worker');
  for (let i = 0; i < 3; i++) {
    await worker.init(second, assets());
    assert.deepEqual(await remote(worker, second), local(second));
    await worker.init(first, assets());
    assert.deepEqual(await remote(worker, first), local(first));
  }
  assert.deepEqual(worker.metrics, { workers: 1, documentsSent: 3 });
  const init = lastInit();
  assert.deepEqual(init.add, []);
  assert.equal(init.fonts, undefined, 'fontes não vão de novo');
  assert.equal(init.translations, undefined, 'traduções iguais não vão de novo');
});

test('documento guardado volta sem reenvio; documento editado vai de novo e o velho sai', async () => {
  const worker = new PreparationWorker(),
    indice = [tela, pequena, grande];
  // A aba que só usa a tela manda só ela, mas o worker pode guardar o resto do índice.
  await worker.init([tela], assets(), indice);
  await worker.init([tela, grande], assets(), indice);
  await worker.init([tela], assets(), indice);
  await worker.init([tela, grande], assets(), indice);
  assert.deepEqual(worker.metrics, { workers: 1, documentsSent: 2 });
  // Editar troca o objeto do documento: a cópia nova atravessa e a velha deixa o worker.
  const editada = { namespace: 'base', caixa: { type: 'panel', size: [25, 25] } },
    novo = [tela, editada];
  await worker.init(novo, assets(), novo);
  assert.deepEqual(await remote(worker, novo), [25, 25]);
  assert.deepEqual(worker.metrics, { workers: 1, documentsSent: 3 });
  assert.equal(lastInit().drop.length, 1, 'a base velha sai do worker');
  // Recursos de outra revisão mandam as traduções de novo, no mesmo worker.
  await worker.init(novo, assets(2), novo);
  assert.ok(lastInit().translations);
  assert.equal(worker.metrics.workers, 1);
  // cancel() descarta tudo: o próximo pedido começa num worker novo, com tudo de novo.
  worker.cancel();
  await worker.init(novo, assets(2), novo);
  assert.deepEqual(worker.metrics, { workers: 2, documentsSent: 5 });
  assert.deepEqual(await remote(worker, novo), [25, 25]);
});

test('resposta de layout usa a ordem do pedido mesmo com outro init no meio', async () => {
  const worker = new PreparationWorker(),
    first = [tela, pequena, grande],
    second = [grande, pequena, tela];
  await worker.init(first, assets());
  const pending = remote(worker, first),
    reorder = worker.init(second, assets());
  assert.deepEqual(await pending, local(first));
  await reorder;
  assert.deepEqual(await remote(worker, second), local(second));
});
