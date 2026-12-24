import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources } from '../src/resources.js';

const microtask = () => new Promise(resolve => setImmediate(resolve));

// Decodifica "pixels" falsos: o conteúdo devolvido por window.studio.image vira a imagem.
class FakeImage {
  set src(value) {
    this.data = value;
  }
  get complete() {
    return true;
  }
  get naturalWidth() {
    return this.data === 'ruim' ? 0 : 1;
  }
  get naturalHeight() {
    return 1;
  }
  async decode() {
    if (this.data === 'ruim') throw Error('The source image cannot be decoded.');
  }
}

function pack(files = ['textures/ui/alvo.png']) {
  const r = new Resources();
  r.sources.set('pack', {
    id: 'pack',
    root: '/pack',
    role: 'project',
    texts: [],
    files: files.map(relative => ({ path: '/pack/' + relative, relative, image: true, role: 'project' })),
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

test('toda transição avisa quem assina, sem depender de callback em load', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack(['textures/ui/alvo.png']);
  let notices = 0;
  r.onImageChange(() => notices++);
  await r.load('textures/ui/alvo');
  await microtask();
  assert.equal(r.imageStatus.get('textures/ui/alvo').state, 'ready');
  assert.ok(notices >= 1, 'carga concluída sem aviso');
});

test('referência sem arquivo também avisa, para o ladrilho de erro aparecer', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack();
  let notices = 0;
  r.onImageChange(() => notices++);
  await r.load('textures/ui/nada');
  await microtask();
  assert.equal(r.imageStatus.get('textures/ui/nada').state, 'missing');
  assert.equal(notices, 1);
});

test('uma segunda chamada a load sem callback não apaga o aviso da primeira', async t => {
  let release;
  fakeWindow(t, () => new Promise(resolve => (release = () => resolve('verde'))));
  const r = pack();
  let notices = 0;
  r.onImageChange(() => notices++);
  const first = r.load('textures/ui/alvo'),
    second = r.load('./textures/ui/alvo.png');
  await microtask();
  const before = notices;
  release();
  await Promise.all([first, second]);
  await microtask();
  assert.ok(notices > before, 'fim da carga sem aviso');
});

test('erro de decodificação não volta a loading a cada chamada de load', async t => {
  let reads = 0;
  fakeWindow(t, async () => (reads++, 'ruim'));
  const r = pack();
  await r.load('textures/ui/alvo');
  assert.equal(r.imageStatus.get('textures/ui/alvo').state, 'error');
  assert.equal(await r.load('textures/ui/alvo'), null);
  assert.equal(reads, 1);
  assert.equal(r.imageStatus.get('textures/ui/alvo').state, 'error');
});

test('a rebuild que descarta uma textura avisa, mesmo sem nova carga', async t => {
  fakeWindow(t, async () => 'verde');
  const r = pack();
  await r.load('textures/ui/alvo');
  await microtask();
  let notices = 0;
  r.onImageChange(() => notices++);
  r.sources.get('pack').files = [];
  r.rebuild();
  await microtask();
  assert.equal(r.imageStatus.has('textures/ui/alvo'), false);
  assert.equal(notices, 1);
});

test('avisos do mesmo instante viram um só, e cancelar a assinatura funciona', async () => {
  const r = pack();
  let notices = 0;
  const stop = r.onImageChange(() => notices++);
  r.notifyImages();
  r.notifyImages();
  await microtask();
  assert.equal(notices, 1);
  stop();
  r.notifyImages();
  await microtask();
  assert.equal(notices, 1);
});
