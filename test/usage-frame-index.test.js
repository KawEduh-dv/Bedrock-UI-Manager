import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/model.js';
import { usageFrame } from '../src/usage-frame.js';

// O app chama usageFrame a cada edição. Antes, cada chamada percorria todos os controles de todos
// os arquivos do índice (a base vanilla inteira, 20 a 60 ms) mesmo sem nenhum deles ter mudado.

// Conta quantas vezes alguém lista as chaves de topo do documento: é o que walk() faz para varrer.
function counted(data) {
  const counter = { keys: 0 };
  const proxy = new Proxy(data, {
    ownKeys(target) {
      counter.keys++;
      return Reflect.ownKeys(target);
    },
  });
  return { proxy, counter };
}

test('usageFrame não varre de novo um arquivo que não mudou', () => {
  const piece = { namespace: 'piece', main: { type: 'panel', size: ['100%', '100%'] } },
    { proxy: host, counter } = counted({
      namespace: 'host',
      main: { type: 'panel', size: [300, 210], controls: [{ 'content@piece.main': {} }] },
      other: { type: 'panel', size: [10, 10], controls: [{ 'x@piece.unrelated': {} }] },
    }),
    registry = new Registry();
  registry.set([piece, host]);
  const first = usageFrame(piece, 'main', registry);
  assert.deepEqual(first?.size, [300, 210]);
  const scanned = counter.keys;
  assert.ok(scanned > 0, 'a primeira chamada lê o arquivo');
  const second = usageFrame(piece, 'main', registry);
  assert.deepEqual(second, first);
  assert.equal(counter.keys, scanned, 'a segunda chamada não lista as chaves do arquivo de novo');
});

test('usageFrame lê o arquivo editado, que chega como objeto novo', () => {
  const piece = { namespace: 'piece', main: { type: 'panel', size: ['100%', '100%'] } },
    host = { namespace: 'host', main: { type: 'panel', size: [300, 210], controls: [{ 'content@piece.main': {} }] } },
    registry = new Registry();
  registry.set([piece, host]);
  assert.deepEqual(usageFrame(piece, 'main', registry)?.size, [300, 210]);
  // Editar troca o objeto do documento (Document.edit reanalisa o texto).
  const edited = { namespace: 'host', main: { type: 'panel', size: [120, 80], controls: [{ 'content@piece.main': {} }] } };
  registry.set([piece, edited]);
  assert.deepEqual(usageFrame(piece, 'main', registry)?.size, [120, 80]);
  // Uso removido: sem quem use, não há moldura.
  const removed = { namespace: 'host', main: { type: 'panel', size: [120, 80] } };
  registry.set([piece, removed]);
  assert.equal(usageFrame(piece, 'main', registry), null);
});

test('usageFrame segue a varredura antiga para $child_control e para o uso por herança', () => {
  const piece = { namespace: 'piece', main: { type: 'panel', size: ['100%', '100%'] } },
    a = { namespace: 'a', main: { type: 'panel', size: [200, 100], controls: [{ slot: { type: 'panel', $child_control: 'piece.main' } }] } },
    registry = new Registry();
  registry.set([piece, a]);
  // $child_control entra na busca, mas o controle medido é o slot, não a definição: sem moldura,
  // como na varredura antiga.
  assert.equal(usageFrame(piece, 'main', registry), null);
  const b = { namespace: 'b', main: { type: 'panel', size: [90, 40], controls: [{ 'content@piece.main': {} }] } };
  registry.set([piece, a, b]);
  assert.deepEqual(usageFrame(piece, 'main', registry)?.size, [90, 40]);
  // Dois usos com tamanhos diferentes: nenhum é escolhido.
  const c = { namespace: 'c', main: { type: 'panel', size: [60, 30], controls: [{ 'content@piece.main': {} }] } };
  registry.set([piece, a, b, c]);
  assert.equal(usageFrame(piece, 'main', registry), null);
});
