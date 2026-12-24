import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources, patientRead, transientRead } from '../src/resources.js';

const microtask = () => new Promise(resolve => setImmediate(resolve));

class FakeImage {
  set src(value) {
    this.data = value;
  }
  get complete() {
    return true;
  }
  get naturalWidth() {
    return 1;
  }
  get naturalHeight() {
    return 1;
  }
  async decode() {}
}
function pack(files = ['textures/ui/alvo.png']) {
  const r = new Resources();
  r.sources.set('pack', {
    id: 'pack',
    root: '/pack',
    role: 'project',
    texts: [],
    files: files.map(relative => ({
      path: '/pack/' + relative,
      relative,
      image: true,
      role: 'project',
      source: 'pack',
    })),
  });
  r.rebuild();
  return r;
}
function fakeWindow(t, image) {
  const old = { window: globalThis.window, Image: globalThis.Image };
  globalThis.window = { studio: { image } };
  globalThis.Image = FakeImage;
  t.after(() => {
    globalThis.window = old.window;
    globalThis.Image = old.Image;
  });
}
const changed = (file = '/pack/textures/ui/alvo.png', type = 'changed') => ({
  type,
  path: file,
  relative: file.slice('/pack/'.length),
  image: true,
  source: 'pack',
});

test('a revisão muda com o relato do arquivo, mesmo sem a imagem no cache', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack(),
    file = '/pack/textures/ui/alvo.png',
    before = r.fileRevision(file);
  r.applyFileChanges([changed(file)]);
  assert.notEqual(r.fileRevision(file), before);
});

test('a revisão ignora a caixa do caminho, como o Windows', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack();
  r.applyFileChanges([changed()]);
  assert.equal(r.fileRevision('/PACK/textures/UI/alvo.PNG'), r.fileRevision('/pack/textures/ui/alvo.png'));
});

test('a revisão de uma referência é a do arquivo que ela abre, em qualquer grafia', () => {
  const r = pack();
  assert.equal(r.textureRevision('./TEXTURES/ui/alvo.png'), r.fileRevision('/pack/textures/ui/alvo.png'));
  assert.equal(r.textureRevision('textures/ui/nada'), null);
  assert.equal(r.textureRevision(undefined), null);
  r.touchFile('/pack/textures/ui/alvo.png');
  assert.equal(r.textureRevision('textures/ui/alvo'), r.fileRevision('/pack/textures/ui/alvo.png'));
});

test('quem mostra uma imagem fora do cache ouve o aviso de mudança', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack();
  let notices = 0;
  r.onImageChange(() => notices++);
  r.applyFileChanges([changed()]);
  await microtask();
  assert.equal(notices, 1);
});

test('a leitura que troca o bitmap move a revisão, para valer o que veio depois de uma trava', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack(),
    file = '/pack/textures/ui/alvo.png',
    before = r.fileRevision(file);
  await r.load('textures/ui/alvo');
  assert.notEqual(r.fileRevision(file), before);
  const after = r.fileRevision(file);
  await r.load('textures/ui/alvo');
  assert.equal(r.fileRevision(file), after, 'carga do cache não muda nada');
});

test('recarregar ou limpar o cache vence qualquer miniatura guardada', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack(),
    file = '/pack/textures/ui/alvo.png';
  let revision = r.fileRevision(file);
  r.reloadImages();
  assert.notEqual(r.fileRevision(file), revision);
  revision = r.fileRevision(file);
  r.clearImageCache();
  assert.notEqual(r.fileRevision(file), revision);
});

test('onFileChange recebe cada lote depois de aplicado, e dá para parar de ouvir', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack(),
    seen = [],
    stop = r.onFileChange(changes => seen.push([changes.length, r.fileRevision(changes[0].path)]));
  r.applyFileChanges([changed()]);
  assert.deepEqual(seen, [[1, r.fileRevision('/pack/textures/ui/alvo.png')]]);
  stop();
  r.applyFileChanges([changed()]);
  assert.equal(seen.length, 1);
});

test('patientRead repete enquanto o arquivo está travado', async () => {
  let reads = 0;
  const value = await patientRead(
    async () => {
      if (++reads < 3) throw Error('EBUSY: resource busy or locked, open');
      return 'ok';
    },
    { firstMs: 1 },
  );
  assert.equal(value, 'ok');
  assert.equal(reads, 3);
});

test('patientRead desiste com uma mensagem para a tela', async () => {
  let reads = 0;
  await assert.rejects(
    () =>
      patientRead(
        async () => {
          reads++;
          throw Object.assign(Error('sem acesso'), { code: 'EPERM' });
        },
        { attempts: 2, firstMs: 1 },
      ),
    /em uso por outro programa/,
  );
  assert.equal(reads, 2);
});

test('patientRead não insiste em erro que não passa', async () => {
  let reads = 0;
  await assert.rejects(
    () =>
      patientRead(async () => {
        reads++;
        throw Error('ENOENT: no such file or directory, open');
      }),
    /ENOENT/,
  );
  assert.equal(reads, 1);
  assert.equal(transientRead(Error('EBUSY: x')), true);
  assert.equal(transientRead(Error('ENOENT: x')), false);
});
