import test from 'node:test';
import assert from 'node:assert/strict';
import { Resources, TextureMap, canonicalTexture, textureReference } from '../src/resources.js';
import { Document, Registry, attachNamespace } from '../src/model.js';
import { DependencyIndex } from '../src/preparation.js';
import { validate } from '../src/validation.js';
import { diagnoseDocument } from '../src/diagnostic-engine.js';

const sameTexture = [
  'textures/ui/Botao',
  'textures/ui/botao',
  'textures/ui/botao.png',
  'textures/ui/botao.PNG',
  'textures/ui/botao.tga',
  'textures/ui/botao.jpg',
  'textures/ui/botao.jpeg',
  'TEXTURES/UI/BOTAO',
  './textures/ui/botao',
  '/textures/ui/botao',
  '.\\textures\\ui\\botao',
  'textures\\ui\\botao',
  'textures//ui/./botao',
];

function resources(...sources) {
  const r = new Resources();
  for (const [id, role, files] of sources)
    r.sources.set(id, {
      id,
      root: '/' + id,
      role,
      texts: [],
      files: files.map(relative => ({
        path: '/' + id + '/' + relative,
        relative,
        image: /\.(png|jpe?g|tga)$/i.test(relative),
        role,
      })),
    });
  r.rebuild();
  return r;
}

test('toda forma de escrever a mesma textura tem a mesma identidade', () => {
  for (const reference of sameTexture) assert.equal(canonicalTexture(reference), 'textures/ui/botao', reference);
  assert.equal(canonicalTexture('textures/ui/botão azul.png'), 'textures/ui/botão azul');
  assert.equal(canonicalTexture('textures/ui/botão.png'), 'textures/ui/botão');
  assert.equal(canonicalTexture('outra_pasta/k6.tga'), 'outra_pasta/k6');
  assert.equal(canonicalTexture('textures/ui/k.gif'), 'textures/ui/k.gif');
});

// REV-texturas-4: cache, status e grafo aplicam a identidade sobre chaves que já são identidade.
test('a identidade de uma identidade é ela mesma, até com duas extensões no nome', () => {
  for (const reference of [
    ...sameTexture,
    'textures/ui/dupla.png.png',
    'textures/ui/dupla.tga.PNG',
    'textures/ui/foo.png/',
    'textures/ui/.png',
    '.png.png',
    'a.b.c',
  ]) {
    const key = canonicalTexture(reference);
    assert.equal(canonicalTexture(key), key, reference);
  }
});

test('imagem com duas extensões no nome é relida quando o arquivo muda', async t => {
  const reads = [];
  globalThis.window = {
    studio: {
      image: async file => {
        reads.push(file);
        return 'data:image/png;base64,';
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
  const r = resources(['pack', 'project', ['textures/ui/dupla.png.png']]),
    file = '/pack/textures/ui/dupla.png.png';
  assert.equal(r.texturePath('textures/ui/dupla.png.png'), file);
  await r.load('textures/ui/dupla.png.png');
  assert.deepEqual(r.textureKeys(file), [canonicalTexture('textures/ui/dupla.png.png')]);
  assert.equal(r.imageStatus.get('textures/ui/dupla.png.png')?.state, 'ready');
  reads.length = 0;
  await Promise.all([r.invalidateFile(file)]);
  await new Promise(resolve => setTimeout(resolve));
  assert.deepEqual(reads, [file], 'a mudança no arquivo não fez reler a imagem');
  assert.equal(r.imageStatus.size, 1, 'a chave virou duas: ' + [...r.imageStatus.keys()]);
});

// REV-texturas-18: a imagem de Textures/ui/x.png abria, e o nine-slice do sidecar ao lado dela não.
test('o sidecar acompanha a imagem em pasta escrita com outra caixa', async t => {
  globalThis.window = {
    studio: { index: async paths => paths.map(path => ({ path, text: '{ "nineslice_size": 4 }' })) },
  };
  t.after(() => {
    delete globalThis.window;
  });
  const r = new Resources();
  await r.add({
    id: '/pack',
    root: '/pack',
    role: 'project',
    files: ['Textures/ui/x.png', 'Textures/ui/x.json'].map(relative => ({
      path: '/pack/' + relative,
      relative,
      image: relative.endsWith('.png'),
      role: 'project',
    })),
  });
  assert.equal(r.texturePath('textures/ui/x'), '/pack/Textures/ui/x.png');
  assert.deepEqual(r.textureMetadata('textures/ui/x'), { nineslice_size: 4 });
});

test('referência dinâmica não é alterada pela normalização', () => {
  for (const reference of ['#Texture', '$Icon_Texture', "('textures/' + $x)", ' #Espaco'])
    assert.equal(canonicalTexture(reference), reference);
});

test('o cache, o status e os metadados têm uma entrada por textura, qualquer que seja a grafia', () => {
  const map = new TextureMap();
  map.set('TEXTURES/UI/BOTAO.PNG', 1);
  for (const reference of sameTexture) assert.equal(map.get(reference), 1, reference);
  assert.equal(map.size, 1);
  assert.deepEqual([...map.keys()], ['textures/ui/botao']);
  assert.equal(map.has('./textures/ui/botao'), true);
  map.delete('textures\\ui\\botao');
  assert.equal(map.size, 0);
});

test('texturePath e textureMetadata resolvem toda forma, também fora de textures/ e com sidecar', () => {
  const r = resources(['pack', 'project', ['textures/ui/Nove.png', 'outra_pasta/k6.png', 'textures/ui/j.jpeg']]);
  r.metadata.set('textures/ui/Nove', { nineslice_size: 4 });
  for (const reference of ['./textures/ui/nove', 'TEXTURES/UI/NOVE.PNG', 'textures\\ui\\nove', '/textures/ui/Nove']) {
    assert.equal(r.texturePath(reference), '/pack/textures/ui/Nove.png', reference);
    assert.equal(r.textureMetadata(reference).nineslice_size, 4, reference);
  }
  assert.equal(r.texturePath('outra_pasta/k6'), '/pack/outra_pasta/k6.png');
  assert.equal(r.texturePath('textures/ui/j.jpeg'), '/pack/textures/ui/j.jpeg');
});

test('duas grafias nunca apontam para arquivos diferentes: vence a fonte de maior prioridade', () => {
  const r = resources(
    ['base', 'vanilla', ['textures/ui/Black.png', 'textures/ui/white.png']],
    ['pack', 'project', ['textures/ui/black.png', 'textures/ui/White.png']],
  );
  assert.equal(r.texturePath('textures/ui/black'), '/pack/textures/ui/black.png');
  assert.equal(r.texturePath('textures/ui/Black'), '/pack/textures/ui/black.png');
  assert.equal(r.texturePath('textures/ui/white'), '/pack/textures/ui/White.png');
  assert.equal(r.texturePath('textures/ui/White'), '/pack/textures/ui/White.png');
});

test('invalidateFile acha a textura pelo arquivo físico, seja qual for a grafia usada no JSON', () => {
  const r = resources(['pack', 'project', ['textures/ui/k.png', 'textures/ui/outra.png']]);
  r.images.set('TEXTURES/UI/K.PNG', { complete: true, naturalWidth: 1, naturalHeight: 1 });
  r.imageStatus.set('./textures/ui/k', { state: 'ready', reference: './textures/ui/k' });
  r.images.set('textures/ui/outra', { complete: true, naturalWidth: 1, naturalHeight: 1 });
  r.imageStatus.set('textures/ui/outra', { state: 'ready', reference: 'textures/ui/outra' });
  assert.deepEqual(r.textureKeys('/PACK/textures/ui/k.png'), ['textures/ui/k']);
  r.invalidateFile('/pack/textures/ui/k.png');
  assert.equal(r.images.get('textures/ui/k')?.naturalWidth, undefined);
  assert.equal(r.images.get('textures/ui/outra').naturalWidth, 1);
});

test('imagem em uso não é descartada do cache por estar escrita de outro jeito no documento', () => {
  const r = resources(['pack', 'project', ['textures/ui/k.png']]);
  r.images.set('textures/ui/k', { complete: true, naturalWidth: 8192, naturalHeight: 8192 });
  r.images.set('textures/ui/l', { complete: true, naturalWidth: 8192, naturalHeight: 8192 });
  r.pinned = new Set(['./TEXTURES/UI/K.png']);
  r.trimImages();
  assert.ok(r.images.has('textures/ui/k'));
  assert.ok(!r.images.has('textures/ui/l'));
});

test('o grafo conhece a textura por identidade, também fora de textures/', async () => {
  const data = {
    namespace: 'a',
    root: {
      type: 'panel',
      controls: [
        { um: { type: 'image', texture: './textures/ui/k4' } },
        { dois: { type: 'image', texture: 'TEXTURES/UI/K4.PNG' } },
        { tres: { type: 'image', texture: 'outra_pasta/k6' } },
        { quatro: { type: 'image', texture: '$tex', '$tex': 'textures/ui/k7' } },
        { cinco: { type: 'image', texture: '#runtime' } },
      ],
    },
  };
  attachNamespace(data, 'a');
  const registry = new Registry();
  registry.set([data]);
  const graph = await new DependencyIndex().prepare(data, 'root', registry);
  assert.deepEqual([...graph.textures].sort(), ['outra_pasta/k6', 'textures/ui/k4', 'textures/ui/k7']);
});

test('textureReference aceita caminho literal e recusa valor dinâmico', () => {
  assert.equal(textureReference('outra_pasta/k6', 'texture'), true);
  assert.equal(textureReference('./textures/ui/x'), true);
  assert.equal(textureReference('outra_pasta/k6'), false);
  assert.equal(textureReference('#textura', 'texture'), false);
  assert.equal(textureReference(undefined), false);
});

test('diagnóstico concorda com a prévia e avisa, sem bloquear, a forma que o jogo não comprova', () => {
  const r = resources([
    'pack',
    'project',
    ['textures/ui/k.png', 'textures/ui/j.jpeg', 'textures/ui/Feedback.png', 'textures/ui/botão azul.png'],
  ]);
  const issuesOf = texture => {
    const document = new Document({
      text: JSON.stringify({ namespace: 'a', root: { type: 'image', texture, size: [8, 8] } }),
    });
    return validate(document, new Registry(), r.paths, r.textureSpellings).map(issue => issue.message);
  };
  const missing = /não encontrada/,
    form = /fora do padrão/;
  for (const proven of [
    'textures/ui/k',
    'textures/ui/k.png',
    'textures/ui/j.jpeg',
    'textures/ui/j',
    'textures/ui/Feedback',
  ]) {
    const issues = issuesOf(proven);
    assert.equal(issues.some(text => missing.test(text) || form.test(text)), false, proven);
  }
  for (const unproven of [
    './textures/ui/k',
    '/textures/ui/k',
    'textures\\ui\\k',
    'TEXTURES/UI/K',
    'textures/ui/feedback',
    'textures/ui/botão azul',
  ]) {
    const issues = issuesOf(unproven);
    assert.equal(issues.some(text => missing.test(text)), false, unproven);
    assert.equal(issues.some(text => form.test(text)), true, unproven);
  }
  assert.equal(issuesOf('textures/ui/nada').some(text => missing.test(text)), true);
});

test('o aviso de forma também sai pelo diagnóstico do worker, que só conhece as chaves', () => {
  const r = resources(['pack', 'project', ['textures/ui/k.png']]),
    assets = { paths: new Map([...r.paths.keys()].map(key => [key, true])) },
    document = new Document({
      text: JSON.stringify({ namespace: 'a', root: { type: 'image', texture: './textures/ui/k', size: [8, 8] } }),
    });
  attachNamespace(document.data, 'a');
  const registry = new Registry();
  registry.set([document.data]);
  const issues = diagnoseDocument(document, registry, assets).map(issue => issue.message);
  assert.equal(issues.some(text => /fora do padrão/.test(text)), true, JSON.stringify(issues));
});
