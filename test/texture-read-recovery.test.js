import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources } from '../src/resources.js';

const schedule = setTimeout,
  pause = ms => new Promise(resolve => schedule(resolve, ms));
async function until(check, ms = 3000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    if (check()) return true;
    await pause(4);
  }
  return check();
}
const reference = 'textures/ui/alvo';
const file = '/pack/textures/ui/alvo.png';

class FakeImage {
  set src(value) {
    this.data = value;
  }
  get complete() {
    return true;
  }
  get naturalWidth() {
    return 4;
  }
  get naturalHeight() {
    return 4;
  }
  async decode() {}
}
function pack(t, image) {
  const old = { window: globalThis.window, Image: globalThis.Image };
  globalThis.window = { studio: { image } };
  globalThis.Image = FakeImage;
  t.after(() => {
    globalThis.window = old.window;
    globalThis.Image = old.Image;
  });
  const r = new Resources();
  r.imageRetry = { firstMs: 5, longestMs: 40, patienceMs: 60 };
  r.sources.set('pack', {
    id: 'pack',
    root: '/pack',
    role: 'project',
    texts: [],
    files: [{ path: file, relative: 'textures/ui/alvo.png', image: true, role: 'project' }],
  });
  r.rebuild();
  t.after(() => r.clearImageCache());
  return r;
}
const busy = code => Object.assign(Error(code + ": resource busy or locked, open '" + file + "'"), { code });

test('carga em voo com bytes velhos é descartada quando o arquivo muda (TEX-07)', async t => {
  const reads = [];
  const r = pack(t, () => new Promise(resolve => reads.push(resolve)));
  const first = r.load(reference);
  await pause(0);
  r.invalidateFile(file);
  await pause(0);
  assert.equal(reads.length, 2, 'a mudança precisa disparar nova leitura sem esperar a anterior');
  reads[1]('novo');
  await pause(0);
  reads[0]('velho');
  assert.equal((await first).data, 'novo', 'quem esperava a carga velha recebe a nova');
  await pause(0);
  assert.equal(r.images.get(reference).data, 'novo');
  assert.equal(r.imageStatus.get(reference).state, 'ready');
});

test('a carga velha que termina primeiro também não vence', async t => {
  const reads = [];
  const r = pack(t, () => new Promise(resolve => reads.push(resolve)));
  const first = r.load(reference);
  await pause(0);
  r.invalidateFile(file);
  await pause(0);
  reads[0]('velho');
  await pause(0);
  assert.notEqual(r.images.get(reference)?.data, 'velho');
  reads[1]('novo');
  assert.equal((await first).data, 'novo');
  assert.equal(r.images.get(reference).data, 'novo');
});

test('duas gravações seguidas terminam nos bytes da segunda, em qualquer ordem de chegada', async t => {
  const reads = [];
  const r = pack(t, () => new Promise(resolve => reads.push(resolve)));
  await Promise.all([r.load(reference), pause(0).then(() => reads[0]('a'))]);
  r.invalidateFile(file);
  await pause(0);
  r.invalidateFile(file);
  await pause(0);
  reads[2]('c');
  await pause(0);
  reads[1]('b');
  await pause(0);
  assert.equal(r.images.get(reference).data, 'c');
});

test('invalidar mantém a imagem boa à vista até a nova chegar', async t => {
  const reads = [];
  const r = pack(t, () => new Promise(resolve => reads.push(resolve)));
  await Promise.all([r.load(reference), pause(0).then(() => reads[0]('boa'))]);
  r.invalidateFile(file);
  await pause(0);
  assert.equal(r.images.get(reference).data, 'boa');
  assert.equal(r.imageStatus.get(reference).state, 'ready');
  reads[1]('nova');
  await pause(0);
  await pause(0);
  assert.equal(r.images.get(reference).data, 'nova');
});

for (const code of ['EBUSY', 'EPERM', 'EACCES'])
  test(code + ' mantém a imagem boa e repete com espera crescente até o arquivo liberar (TEX-06)', async t => {
    let locked = false,
      bytes = 'boa';
    const r = pack(t, async () => {
      if (locked) throw busy(code);
      return bytes;
    });
    await r.load(reference);
    // O que importa é a espera pedida a cada tentativa, não o relógio da máquina.
    const delays = [];
    globalThis.setTimeout = (callback, delay, ...rest) => {
      delays.push(delay);
      return schedule(callback, delay, ...rest);
    };
    t.after(() => (globalThis.setTimeout = schedule));
    locked = true;
    bytes = 'nova';
    r.invalidateFile(file);
    assert.ok(await until(() => delays.length >= 5), 'a leitura não foi repetida');
    assert.deepEqual(delays.slice(0, 5), [5, 10, 20, 40, 40]);
    assert.equal(r.images.get(reference).data, 'boa', 'a imagem boa não pode cair');
    assert.equal(r.imageStatus.get(reference).state, 'ready');
    assert.equal(r.imageStatus.get(reference).retrying, true);
    assert.match(r.imageStatus.get(reference).reason, /em uso por outro programa/);
    locked = false;
    assert.ok(await until(() => r.images.get(reference).data === 'nova'), 'não voltou sozinha');
    assert.equal(r.imageStatus.get(reference).state, 'ready');
    assert.equal(r.imageStatus.get(reference).retrying, undefined);
  });

test('a mensagem atravessa o IPC sem o campo code e o erro segue transitório', async t => {
  let locked = true;
  const r = pack(t, async () => {
    if (locked) throw Error("EBUSY: resource busy or locked, open '" + file + "'");
    return 'boa';
  });
  await r.load(reference);
  assert.equal(r.imageStatus.get(reference).state, 'loading');
  locked = false;
  assert.ok(await until(() => r.images.get(reference)?.data === 'boa'), 'não voltou sozinha');
});

test('sem imagem anterior, a trava longa mostra erro e ainda se recupera sozinha', async t => {
  let locked = true;
  const r = pack(t, async () => {
    if (locked) throw busy('EBUSY');
    return 'boa';
  });
  await r.load(reference);
  assert.equal(r.imageStatus.get(reference).state, 'loading');
  assert.ok(await until(() => r.imageStatus.get(reference).state === 'error'), 'seguiu em carregando');
  assert.equal(r.imageStatus.get(reference).retrying, true);
  assert.equal(await r.load(reference), null, 'load não pode abrir uma segunda frente de leitura');
  locked = false;
  assert.ok(await until(() => r.imageStatus.get(reference).state === 'ready'), 'não voltou sozinha');
  assert.equal(r.images.get(reference).data, 'boa');
});

test('só ENOENT vira missing, e a imagem antiga sai', async t => {
  let gone = false;
  const r = pack(t, async () => {
    if (gone) throw Object.assign(Error("ENOENT: no such file or directory, open '" + file + "'"), { code: 'ENOENT' });
    return 'boa';
  });
  await r.load(reference);
  gone = true;
  r.invalidateFile(file);
  await pause(0);
  await pause(0);
  assert.equal(r.imageStatus.get(reference).state, 'missing');
  assert.equal(r.images.get(reference), undefined);
  assert.match(r.imageStatus.get(reference).reason, /não encontrado no disco/);
});

test('arquivo que volta depois de missing é lido de novo', async t => {
  let gone = true;
  const r = pack(t, async () => {
    if (gone) throw Object.assign(Error('ENOENT: no such file'), { code: 'ENOENT' });
    return 'boa';
  });
  await r.load(reference);
  assert.equal(r.imageStatus.get(reference).state, 'missing');
  gone = false;
  r.invalidateFile(file);
  await pause(0);
  await pause(0);
  assert.equal(r.imageStatus.get(reference).state, 'ready');
});

test('erro de decodificação derruba a imagem: mostrar a velha esconderia o arquivo corrompido', async t => {
  let bad = false;
  const r = pack(t, async () => (bad ? 'ruim' : 'boa'));
  await r.load(reference);
  globalThis.Image = class extends FakeImage {
    async decode() {
      throw Error('The source image cannot be decoded.');
    }
  };
  bad = true;
  r.invalidateFile(file);
  await pause(0);
  await pause(0);
  assert.equal(r.imageStatus.get(reference).state, 'error');
  assert.equal(r.images.get(reference), undefined);
});

test('invalidar um arquivo cancela a retentativa pendente e lê na hora', async t => {
  let locked = true,
    reads = 0;
  const r = pack(t, async () => {
    reads++;
    if (locked) throw busy('EBUSY');
    return 'boa';
  });
  r.imageRetry = { firstMs: 60000, longestMs: 60000, patienceMs: 60000 };
  await r.load(reference);
  assert.equal(reads, 1);
  locked = false;
  r.invalidateFile(file);
  await pause(0);
  await pause(0);
  assert.equal(reads, 2);
  assert.equal(r.images.get(reference).data, 'boa');
  assert.equal(r.imageRetries.size, 0);
});

test('limpar o cache encerra retentativas e descarta a carga em voo', async t => {
  const reads = [];
  const r = pack(t, () => new Promise((resolve, reject) => reads.push({ resolve, reject })));
  const pending = r.load(reference);
  await pause(0);
  r.clearImageCache();
  reads[0].resolve('velho');
  assert.equal(await pending, null);
  assert.equal(r.images.size, 0);
  assert.equal(r.imageRetries.size, 0);
});

test('reloadImages relê tudo que tem arquivo e esquece o resto', async t => {
  let reads = 0;
  const r = pack(t, async () => (reads++, 'boa'));
  await r.load(reference);
  r.images.set('textures/sem_arquivo', { complete: true, naturalWidth: 1, naturalHeight: 1 });
  r.reloadImages();
  await pause(0);
  await pause(0);
  assert.equal(reads, 2);
  assert.equal(r.images.has('textures/sem_arquivo'), false);
  assert.equal(r.images.get(reference).data, 'boa');
});

test('recarregar relê as imagens em uso e mantém a boa à vista até a nova chegar', async t => {
  const reads = [];
  const r = pack(t, () => new Promise(resolve => reads.push(resolve)));
  const first = r.load(reference);
  await pause(0);
  reads.shift()('data:velha');
  const good = await first;
  assert.deepEqual(r.reloadImages(), [reference]);
  await pause(0);
  assert.equal(r.images.get(reference), good, 'a imagem boa sumiu antes da nova chegar');
  assert.equal(reads.length, 1);
  reads.shift()('data:nova');
  assert.ok(await until(() => r.images.get(reference) !== good));
  assert.equal(r.images.get(reference).data, 'data:nova');
  assert.equal(r.imageStatus.get(reference).state, 'ready');
});

test('recarregar dá nova chance à imagem em erro e esquece a que perdeu o arquivo', async t => {
  let bytes = null;
  const r = pack(t, async () => bytes);
  await r.load(reference);
  assert.equal(r.imageStatus.get(reference).state, 'error');
  bytes = 'data:corrigida';
  r.reloadImages();
  assert.ok(await until(() => r.imageStatus.get(reference)?.state === 'ready'), 'o erro não saiu ao recarregar');
  r.sources.get('pack').files = [];
  r.paths.clear();
  r.reloadImages();
  assert.equal(r.imageStatus.get(reference), undefined);
  assert.equal(r.images.get(reference), undefined);
});
