// TEX-10: a fonte de maior prioridade vence qualquer que seja a extensão de cada arquivo. Dentro de
// uma fonte vale a extensão escrita na referência e, sem ela, a ordem de textureExtensions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources, sourceLayer, sourceLayers, sourcePrecedence, textureExtensions } from '../src/resources.js';
import { folderExportPlan } from '../src/folder-export-plan.js';
import { Document, Registry, attachNamespace } from '../src/model.js';

const fileRow = (id, role, relative) => ({
  path: '/' + id + '/' + relative,
  relative,
  image: /\.(png|jpe?g|tga)$/i.test(relative),
  role,
});
function resources(...sources) {
  const r = new Resources();
  for (const [id, role, files, texts = []] of sources)
    r.sources.set(id, {
      id,
      root: '/' + id,
      role,
      texts: texts.map(([relative, text]) => ({ path: '/' + id + '/' + relative, text })),
      files: files.map(relative => fileRow(id, role, relative)),
    });
  r.rebuild();
  return r;
}

test('o pack aberto vence a vanilla com qualquer par de extensões', () => {
  const r = resources(
    ['base', 'vanilla', ['textures/items/apple.tga', 'textures/ui/heart.png', 'textures/ui/foto.jpg']],
    ['pack', 'project', ['textures/items/apple.png', 'textures/ui/heart.tga', 'textures/ui/foto.tga']],
  );
  assert.equal(r.texturePath('textures/items/apple'), '/pack/textures/items/apple.png');
  assert.equal(r.texturePath('textures/ui/heart'), '/pack/textures/ui/heart.tga');
  assert.equal(r.texturePath('textures/ui/foto'), '/pack/textures/ui/foto.tga');
});

test('a ordem das camadas é vanilla, extras, pack aberto, e vale também sem o pack', () => {
  const files = id => ['textures/ui/a.' + id];
  let r = resources(['base', 'vanilla', files('png')], ['extra', 'extra', files('tga')], ['pack', 'project', files('jpg')]);
  assert.equal(r.texturePath('textures/ui/a'), '/pack/textures/ui/a.jpg');
  r = resources(['pack', 'project', files('jpg')], ['extra', 'extra', files('tga')], ['base', 'vanilla', files('png')]);
  assert.equal(r.texturePath('textures/ui/a'), '/pack/textures/ui/a.jpg');
  r = resources(['extra', 'extra', files('tga')], ['base', 'vanilla', files('png')]);
  assert.equal(r.texturePath('textures/ui/a'), '/extra/textures/ui/a.tga');
  r = resources(['arquivo', 'archive', files('png')], ['extra', 'extra', files('tga')]);
  assert.equal(r.texturePath('textures/ui/a'), '/arquivo/textures/ui/a.png');
});

test('entre pastas extras vale a adicionada por último, mesmo que a anterior tenha as duas extensões', () => {
  const r = resources(
    ['antiga', 'extra', ['textures/x.png', 'textures/x.tga']],
    ['nova', 'extra', ['textures/x.png']],
  );
  assert.equal(r.texturePath('textures/x'), '/nova/textures/x.png');
  assert.equal(r.texturePath('textures/x.tga'), '/nova/textures/x.png');
});

test('referência com extensão não atravessa camadas: a fonte mais alta responde', () => {
  const r = resources(['base', 'vanilla', ['textures/items/apple.tga']], ['pack', 'project', ['textures/items/apple.png']]);
  assert.equal(r.texturePath('textures/items/apple.tga'), '/pack/textures/items/apple.png');
});

test('dentro de uma fonte vale a extensão pedida; sem ela, a ordem escolhida', () => {
  assert.deepEqual(textureExtensions, ['png', 'tga', 'jpg', 'jpeg']);
  const r = resources(['pack', 'project', ['textures/ambos.tga', 'textures/ambos.png', 'textures/foto.jpeg', 'textures/foto.jpg', 'textures/foto.tga']]);
  assert.equal(r.texturePath('textures/ambos.png'), '/pack/textures/ambos.png');
  assert.equal(r.texturePath('textures/ambos.tga'), '/pack/textures/ambos.tga');
  assert.equal(r.texturePath('TEXTURES/AMBOS.TGA'), '/pack/textures/ambos.tga');
  assert.equal(r.texturePath('textures/ambos'), '/pack/textures/ambos.png');
  assert.equal(r.texturePath('textures/foto'), '/pack/textures/foto.tga');
  assert.equal(r.texturePath('textures/foto.jpeg'), '/pack/textures/foto.jpeg');
  assert.equal(r.texturePath('textures/foto.png'), '/pack/textures/foto.tga', 'extensão que a fonte não tem');
});

test('cada arquivo gêmeo tem a sua imagem, e sem gêmeo continua uma entrada por textura', () => {
  const r = resources(['pack', 'project', ['textures/ambos.png', 'textures/ambos.tga', 'textures/so.png']]);
  r.images.set('textures/ambos.png', 'png');
  r.images.set('textures/ambos.tga', 'tga');
  assert.equal(r.images.get('textures/ambos'), 'png', 'sem extensão é o arquivo da ordem escolhida');
  assert.equal(r.images.get('textures/ambos.png'), 'png');
  assert.equal(r.images.get('textures/ambos.tga'), 'tga');
  r.images.set('textures/so.tga', 'único');
  assert.equal(r.images.get('textures/so'), 'único');
  assert.equal(r.images.get('./TEXTURES/SO.PNG'), 'único');
  assert.deepEqual([...r.images.keys()].sort(), ['textures/ambos', 'textures/ambos.tga', 'textures/so']);
});

test('uma mudança no arquivo gêmeo só relê a referência dele', () => {
  const r = resources(['pack', 'project', ['textures/ambos.png', 'textures/ambos.tga']]),
    read = [];
  r.readImage = reference => read.push(reference);
  r.imageStatus.set('textures/ambos.tga', { state: 'ready', reference: 'textures/ambos.tga' });
  r.imageStatus.set('textures/ambos', { state: 'ready', reference: 'textures/ambos' });
  assert.deepEqual(r.textureKeys('/pack/textures/ambos.tga'), ['textures/ambos.tga']);
  r.invalidateFile('/pack/textures/ambos.tga');
  assert.deepEqual(read, ['textures/ambos.tga']);
});

test('quando um gêmeo some, o outro assume a entrada sem sobrar imagem velha', () => {
  const r = resources(['pack', 'project', ['textures/ambos.png', 'textures/ambos.tga']]),
    tga = {},
    png = {};
  r.images.set('textures/ambos.tga', tga);
  r.imageStatus.set('textures/ambos.tga', { state: 'ready', reference: 'textures/ambos.tga' });
  r.images.set('textures/ambos', png);
  r.imageStatus.set('textures/ambos', { state: 'ready', reference: 'textures/ambos' });
  const source = r.sources.get('pack');
  source.files = source.files.filter(file => !file.relative.endsWith('.png'));
  r.rebuild();
  assert.equal(r.texturePath('textures/ambos.png'), '/pack/textures/ambos.tga');
  assert.equal(r.images.size, 0, 'a imagem do .png apagado e a chave do .tga não ficam');
  assert.equal(r.imageStatus.size, 0);
  assert.equal(r.images.get('textures/ambos.tga'), undefined);
});

test('o arquivo que continua igual mantém a imagem quando aparece um gêmeo', () => {
  const r = resources(['pack', 'project', ['textures/ambos.png']]),
    png = {};
  r.images.set('textures/ambos', png);
  r.imageStatus.set('textures/ambos', { state: 'ready', reference: 'textures/ambos' });
  r.sources.get('pack').files.push(fileRow('pack', 'project', 'textures/ambos.tga'));
  r.rebuild();
  assert.equal(r.images.get('textures/ambos'), png);
  assert.equal(r.images.get('textures/ambos.tga'), undefined);
  assert.equal(r.texturePath('textures/ambos.tga'), '/pack/textures/ambos.tga');
});

// REV-texturas-16: a entrada foi aberta por a.jpg, e depois a.jpg passou a existir como gêmeo.
test('a imagem aberta por uma grafia que virou gêmeo ainda acompanha o próprio arquivo', async t => {
  const reads = [];
  globalThis.window = {
    studio: {
      image: async file => {
        reads.push(file);
        return 'data:' + file + '#' + reads.length;
      },
    },
  };
  globalThis.Image = class {
    complete = true;
    naturalWidth = 4;
    naturalHeight = 4;
    async decode() {}
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.Image;
  });
  const r = resources(['pack', 'project', ['textures/ui/a.png']]);
  await r.load('textures/ui/a.jpg');
  r.applyFileChanges([{ type: 'created', ...fileRow('pack', 'project', 'textures/ui/a.jpg'), source: 'pack' }]);
  await new Promise(resolve => setTimeout(resolve));
  reads.length = 0;
  r.applyFileChanges([{ type: 'changed', ...fileRow('pack', 'project', 'textures/ui/a.png'), source: 'pack' }]);
  await new Promise(resolve => setTimeout(resolve));
  assert.deepEqual(reads, ['/pack/textures/ui/a.png'], 'a mudança de a.png não releu a.png');
});

test('um gêmeo novo que passa à frente na ordem troca a imagem da referência sem extensão', () => {
  const r = resources(['pack', 'project', ['textures/ambos.tga']]);
  r.readImage = () => {};
  r.images.set('textures/ambos', {});
  r.imageStatus.set('textures/ambos', { state: 'ready', reference: 'textures/ambos' });
  r.sources.get('pack').files.push(fileRow('pack', 'project', 'textures/ambos.png'));
  r.rebuild();
  assert.equal(r.texturePath('textures/ambos'), '/pack/textures/ambos.png');
  assert.equal(r.images.get('textures/ambos'), undefined, 'a imagem do .tga não serve mais para esta referência');
});

test('o Explorador escreve a referência sem extensão, a não ser que ela abra o gêmeo', () => {
  const r = resources(['pack', 'project', ['textures/ambos.png', 'textures/ambos.tga', 'textures/so.tga']]),
    row = relative => r.sources.get('pack').files.find(file => file.relative === relative);
  assert.equal(r.fileReference(row('textures/so.tga')), 'textures/so');
  assert.equal(r.fileReference(row('textures/ambos.png')), 'textures/ambos');
  assert.equal(r.fileReference(row('textures/ambos.tga')), 'textures/ambos.tga');
});

// REV-texturas-8: o JSON escreve k.tga, a prévia abre k.tga e a pasta exportada só levava k.png.
test('exportar para pasta leva o arquivo que a prévia abre, mesmo com gêmeo', async () => {
  const text = JSON.stringify({ namespace: 'a', main: { type: 'image', texture: 'textures/ui/k.tga' } }),
    r = resources(['pack', 'project', ['textures/ui/k.png', 'textures/ui/k.tga', 'ui/main.json']]);
  r.project = 'pack';
  const document = new Document({ text, name: 'main.json', path: '/pack/ui/main.json' }),
    registry = new Registry();
  attachNamespace(document.data, 'a');
  registry.set([document.data]);
  const plan = await folderExportPlan(document, registry, r, [document]),
    exported = plan.files.map(file => file.path);
  assert.ok(exported.includes(r.texturePath('textures/ui/k.tga')), exported.join());
  assert.ok(exported.includes('/pack/textures/ui/k.png'), 'o gêmeo saiu do pack exportado');
});

test('o sidecar da fonte mais alta vale, mesmo com outra extensão', () => {
  const r = resources(
    ['base', 'vanilla', ['textures/ui/nove.png', 'textures/ui/nove.jsonc'], [['textures/ui/nove.jsonc', '{"nineslice_size":1}']]],
    ['pack', 'project', ['textures/ui/nove.json'], [['textures/ui/nove.json', '{"nineslice_size":9}']]],
  );
  assert.equal(r.textureMetadata('textures/ui/nove').nineslice_size, 9);
});

test('a lista de camadas é a mesma que decide a resolução', () => {
  assert.deepEqual(
    sourceLayers.map(layer => layer.roles[0]),
    ['vanilla', 'extra', 'project'],
  );
  assert.equal(sourceLayer('archive'), sourceLayer('project'));
  assert.equal(sourceLayer(undefined), sourceLayer('project'), 'fonte sem papel conta como pack aberto');
  assert.ok(sourceLayer('vanilla') < sourceLayer('extra'));
});

// TEX-19: a janela Recursos dizia vanilla, pack, extras, o contrário do que acontece.
test('o texto da janela Recursos segue a ordem real', () => {
  const text = sourcePrecedence(),
    order = text.split('.')[0].split(' → ');
  assert.deepEqual(order, ['Base vanilla', 'pastas extras', 'pack aberto']);
  const r = resources(
    ['pack', 'project', ['textures/a.png']],
    ['extra', 'extra', ['textures/a.png']],
    ['base', 'vanilla', ['textures/a.png']],
  );
  assert.equal(r.texturePath('textures/a'), '/pack/textures/a.png', 'quem vence é o último da frase');
  assert.match(text, /\.png, \.tga, \.jpg e \.jpeg/);
  assert.match(text, /ainda não foi confirmada no Minecraft/);
});
