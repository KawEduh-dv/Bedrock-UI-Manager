import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { TgaDecoder } = require('../tga-decoder.cjs');
const { tgaToPNG } = require('../tga.cjs');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function tga(color, width = 16, height = 16) {
  const head = Buffer.alloc(18);
  head[2] = 2;
  head.writeUInt16LE(width, 12);
  head.writeUInt16LE(height, 14);
  head[16] = 32;
  head[17] = 8;
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([color[2], color[1], color[0], 255], i * 4);
  return Buffer.concat([head, data]);
}
function decoder(t, options) {
  const value = new TgaDecoder(options);
  t.after(() => value.close());
  return value;
}
// Maior intervalo em que o laço de eventos ficou sem responder enquanto `work` rodava.
async function stall(work) {
  let last = performance.now(),
    longest = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
  }, 2);
  await sleep(20);
  await work();
  await sleep(20);
  clearInterval(timer);
  return longest;
}

test('a imagem sai igual à da decodificação direta', async t => {
  const bytes = tga([10, 20, 30]);
  assert.equal(await decoder(t).toPNG(bytes), tgaToPNG(bytes).toString('base64'));
});

test('TGA corrompido devolve a mensagem certa e o worker continua atendendo', async t => {
  const value = decoder(t);
  await assert.rejects(value.toPNG(Buffer.alloc(4)), /TGA truncado/);
  const worker = value.worker;
  assert.ok(worker);
  await assert.rejects(value.toPNG(tga([1, 2, 3]).subarray(0, 40)), /Pixels TGA truncados/);
  assert.ok(await value.toPNG(tga([1, 2, 3])));
  assert.equal(value.worker, worker);
});

test('várias imagens ao mesmo tempo voltam cada uma para quem pediu', async t => {
  const value = decoder(t),
    images = Array.from({ length: 12 }, (_, i) => tga([i, i * 2, i * 3], 8 + i, 8)),
    results = await Promise.all(images.map(bytes => value.toPNG(bytes)));
  assert.deepEqual(
    results,
    images.map(bytes => tgaToPNG(bytes).toString('base64')),
  );
  assert.equal(value.waiting.size, 0);
});

test('imagem grande não para quem chamou, ao contrário da decodificação direta', async t => {
  const value = decoder(t),
    bytes = tga([10, 20, 30], 1024, 1024);
  await value.toPNG(tga([1, 2, 3]));
  // Outros programas atrasam o relógio sem aviso: o menor de quatro mostra o custo da decodificação.
  const best = async work => {
    const stalls = [];
    for (let i = 0; i < 4; i++) stalls.push(await stall(work));
    return Math.min(...stalls);
  };
  const direct = await best(async () => tgaToPNG(bytes)),
    worker = await best(() => value.toPNG(bytes));
  assert.ok(worker < direct / 2, 'worker travou ' + worker + ' ms; direto travou ' + direct + ' ms');
});

test('sem trabalho o worker desliga sozinho, e a próxima imagem liga outro', async t => {
  const value = decoder(t, { idleMs: 30 });
  await value.toPNG(tga([1, 2, 3]));
  assert.ok(value.worker);
  await sleep(150);
  assert.equal(value.worker, null, 'o worker ficou ligado à toa');
  assert.ok(await value.toPNG(tga([4, 5, 6])));
  assert.ok(value.worker);
});

test('trabalho novo adia o desligamento', async t => {
  const value = decoder(t, { idleMs: 120 });
  await value.toPNG(tga([1, 2, 3]));
  const worker = value.worker;
  for (let i = 0; i < 4; i++) {
    await sleep(50);
    await value.toPNG(tga([i, 2, 3]));
  }
  assert.equal(value.worker, worker);
});

test('worker que morre rejeita o que estava em andamento e não prende a fila', async t => {
  const value = decoder(t),
    pending = value.toPNG(tga([1, 2, 3], 512, 512));
  const worker = value.worker;
  await worker.terminate();
  await assert.rejects(pending, /interrompida/);
  assert.equal(value.worker, null);
  assert.ok(await value.toPNG(tga([1, 2, 3])));
});

test('fechar rejeita o que falta e solta a thread', async t => {
  const value = decoder(t),
    pending = value.toPNG(tga([1, 2, 3], 512, 512));
  value.close();
  await assert.rejects(pending, /interrompida/);
  assert.equal(value.worker, null);
  value.close();
});

test('arquivo do worker que não existe vira erro para quem pediu, não uma falha sem dono', async t => {
  const value = decoder(t, { file: require.resolve('../tga-worker.cjs') + '.nao-existe' });
  await assert.rejects(value.toPNG(tga([1, 2, 3])));
  assert.equal(value.worker, null);
});
