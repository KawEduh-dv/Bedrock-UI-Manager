import test from 'node:test';
import assert from 'node:assert/strict';
import { ResourceSync } from '../src/resource-sync.js';
import { Resources } from '../src/resources.js';
import { createRequire } from 'node:module';

const { indexFailure, plainError } = createRequire(import.meta.url)('../error-text.cjs');
// Erro como o fs do Node cria: código, syscall e caminho.
const nodeError = (message, path) =>
  Object.assign(Error(message), { code: message.split(':')[0], syscall: 'open', path });

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Espera a condição em vez de um tempo fixo: com a máquina cheia, "N ms bastam" deixa de valer (BLD-24).
async function until(check, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await sleep(5);
  }
  return check();
}
const root = 'C:/pack';
const row = (relative, extra = {}) => ({
  path: root + '/' + relative,
  relative,
  source: root,
  role: 'project',
  image: /\.(png|tga)$/.test(relative),
  ...extra,
});
const changed = (relative, extra) => ({ type: 'changed', ...row(relative, extra) });
const created = (relative, extra) => ({ type: 'created', ...row(relative, extra) });
const deleted = (relative, extra) => ({ type: 'deleted', ...row(relative, extra) });
const documentText = name => JSON.stringify({ namespace: name, main: { type: 'panel' } });

// O disco de mentira: `disk` guarda o texto, `errors` o erro da próxima leitura de cada arquivo.
function fixture(t, { files = [], texts = {}, documents = {}, options } = {}) {
  const disk = new Map(Object.entries(texts).map(([relative, text]) => [root + '/' + relative, text])),
    errors = new Map(),
    host = { stops: 0, changes: [], notes: [], visible: [] },
    calls = { index: [], accepted: [], images: [] };
  globalThis.window = {
    studio: {
      index: async (paths, { partial } = {}) => {
        calls.index.push(paths);
        return paths.map(path => {
          const error = errors.get(path)?.shift();
          if (error && !partial) throw Error(error);
          // Com partial, o processo principal devolve a falha como indexFailure faz.
          return error ? indexFailure(path, nodeError(error, path)) : { path, text: disk.get(path) };
        });
      },
      acceptDependency: async ({ file, text }) => {
        calls.accepted.push(file);
        return disk.get(file) === text;
      },
      image: async file => {
        calls.images.push(file);
        return 'data:image/png;base64,';
      },
    },
  };
  globalThis.Image = class {
    naturalWidth = 16;
    naturalHeight = 16;
    complete = true;
    async decode() {}
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.Image;
  });
  const assets = new Resources();
  assets.sources.set(root, {
    id: root,
    root,
    role: 'project',
    files: [...files, ...Object.keys(texts)].map(relative => row(relative)),
    texts: Object.entries(texts).map(([relative, text]) => ({ path: root + '/' + relative, text })),
  });
  assets.rebuild();
  const sync = new ResourceSync(
    assets,
    {
      document: path => documents[path],
      external: (path, reason, visible) => {
        host.notes.push({ path, reason });
        if (visible) host.visible.push(reason);
      },
      stop: () => host.stops++,
      changed: async outcome => host.changes.push(outcome),
    },
    options,
  );
  return { assets, sync, host, calls, disk, errors };
}
const openDocument = (text, dirty = false) => ({
  text,
  dirty,
  saved: text,
  setText(next) {
    this.text = next;
  },
});

test('imagem alterada só invalida a própria imagem: sem reconstruir índice nem interface', async t => {
  const f = fixture(t, { files: ['textures/a.png', 'textures/b.png'] });
  await f.assets.load('textures/a');
  await f.assets.load('textures/b');
  const revision = f.assets.revision;
  f.calls.images.length = 0;
  await f.sync.receive([changed('textures/a.png')]);
  await sleep(0);
  assert.deepEqual(f.calls.images, [root + '/textures/a.png']);
  assert.equal(f.assets.revision, revision);
  assert.deepEqual(f.host.changes, []);
  assert.equal(f.host.stops, 0);
});

test('imagem nova entra no índice e avisa só a estrutura, sem parar a preparação', async t => {
  const f = fixture(t, { files: ['textures/a.png'] });
  await f.sync.receive([created('textures/nova.png')]);
  assert.ok(f.assets.texturePath('textures/nova'));
  assert.equal(f.host.stops, 0);
  assert.deepEqual(
    f.host.changes.map(({ texts, structure }) => [texts, structure]),
    [[false, true]],
  );
});

test('imagem apagada sai do índice e a textura usada vira ausente', async t => {
  const f = fixture(t, { files: ['textures/a.png'] });
  await f.assets.load('textures/a');
  await f.sync.receive([deleted('textures/a.png')]);
  assert.equal(f.assets.texturePath('textures/a'), undefined);
  await f.assets.load('textures/a');
  assert.equal(f.assets.imageStatus.get('textures/a').state, 'missing');
});

test('sidecar alterado chega aos metadados e aceita a nova base do arquivo', async t => {
  const file = 'textures/ui/nove.json',
    f = fixture(t, { files: ['textures/ui/nove.png'], texts: { [file]: '{"nineslice_size":4}' } });
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 4);
  f.disk.set(root + '/' + file, '{"nineslice_size":2}');
  await f.sync.receive([changed(file)]);
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 2);
  assert.deepEqual(f.calls.accepted, [root + '/' + file]);
  assert.equal(f.host.stops, 1);
  assert.equal(f.host.changes[0].texts, true);
});

test('texto igual ao que já está no índice não para a preparação nem relê para aceitar', async t => {
  const file = 'ui/main.json',
    f = fixture(t, { texts: { [file]: documentText('main') } });
  await f.sync.receive([changed(file)]);
  assert.equal(f.host.stops, 0);
  assert.deepEqual(f.host.changes, []);
  assert.deepEqual(f.calls.accepted, []);
});

test('json fora do que a prévia usa não é lido', async t => {
  const f = fixture(t);
  await f.sync.receive([created('entities/x.json')]);
  assert.deepEqual(f.calls.index, []);
  assert.deepEqual(
    f.host.changes.map(({ texts, structure }) => [texts, structure]),
    [[false, true]],
  );
});

test('documento aberto sem edição segue o disco', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    open = openDocument(documentText('main')),
    f = fixture(t, { texts: { [file]: open.text }, documents: { [path]: open } }),
    next = documentText('novo');
  f.disk.set(path, next);
  await f.sync.receive([changed(file)]);
  assert.equal(open.text, next);
  assert.equal(open.saved, next);
  assert.deepEqual(f.calls.accepted, [path]);
});

test('documento com edição pendente nunca é sobrescrito', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    open = openDocument('{"local":true}', true),
    f = fixture(t, { texts: { [file]: documentText('main') }, documents: { [path]: open } });
  f.disk.set(path, documentText('novo'));
  await f.sync.receive([changed(file)]);
  assert.equal(open.text, '{"local":true}');
  assert.deepEqual(f.calls.index, []);
  assert.match(f.host.notes[0].reason, /Conflito externo/);
});

test('edição feita durante a leitura vence o disco', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    open = openDocument(documentText('main')),
    f = fixture(t, { texts: { [file]: open.text }, documents: { [path]: open } }),
    index = window.studio.index;
  window.studio.index = async (...args) => {
    const rows = await index(...args);
    open.text = '{"digitado":true}';
    open.dirty = true;
    return rows;
  };
  f.disk.set(path, documentText('novo'));
  await f.sync.receive([changed(file)]);
  assert.equal(open.text, '{"digitado":true}');
  assert.match(f.host.notes[0].reason, /Conflito externo/);
});

// REV-texturas-14: arquivo solto, fora das fontes: nada mudou no índice, e a preparação parou mesmo assim.
test('edição durante a leitura de arquivo solto não deixa a preparação parada', async t => {
  const path = 'C:/solto/tela.json',
    open = openDocument(documentText('tela')),
    f = fixture(t, { documents: { [path]: open } }),
    index = window.studio.index;
  f.disk.set(path, documentText('nova'));
  window.studio.index = async (...args) => {
    const rows = await index(...args);
    open.text = '{"digitado":true}';
    open.dirty = true;
    return rows;
  };
  await f.sync.receive([{ type: 'changed', path, relative: 'tela.json', image: false, source: null }]);
  assert.equal(open.text, '{"digitado":true}');
  assert.equal(f.host.stops, 1);
  assert.equal(f.host.changes.length, 1, 'a preparação parou e ninguém a retomou');
  assert.equal(f.host.changes[0].texts, true);
});

test('documento apagado fora do app fica aberto e o caso é registrado', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    open = openDocument(documentText('main')),
    f = fixture(t, { texts: { [file]: open.text }, documents: { [path]: open } });
  await f.sync.receive([deleted(file)]);
  assert.equal(open.text, documentText('main'));
  assert.match(f.host.notes[0].reason, /apagado fora do app/);
  assert.equal(f.assets.documents.length, 0);
});

test('texto travado mantém o que estava, repete com espera crescente e termina igual ao disco', async t => {
  const file = 'textures/ui/nove.json',
    path = root + '/' + file,
    f = fixture(t, {
      texts: { [file]: '{"nineslice_size":4}' },
      options: { retryFirstMs: 10, retryLongestMs: 40 },
    });
  f.disk.set(path, '{"nineslice_size":2}');
  f.errors.set(path, ['EBUSY: resource busy', 'EPERM: not permitted', 'EACCES: denied']);
  const moments = [],
    index = window.studio.index;
  window.studio.index = (...args) => (moments.push(performance.now()), index(...args));
  await f.sync.receive([changed(file)]);
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 4, 'o texto bom sumiu');
  for (let i = 0; i < 100 && f.assets.textureMetadata('textures/ui/nove').nineslice_size !== 2; i++) await sleep(5);
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 2);
  assert.equal(moments.length, 4);
  assert.ok(moments[3] - moments[2] > moments[1] - moments[0], 'a espera não cresceu');
  assert.deepEqual(f.host.notes, []);
});

test('trava que não solta vira aviso visível, com o nome do arquivo e o que fazer', async t => {
  const file = 'textures/ui/nove.json',
    path = root + '/' + file,
    f = fixture(t, {
      texts: { [file]: '{"nineslice_size":4}' },
      options: { retryFirstMs: 1, retryLongestMs: 2, retryAttempts: 3 },
    });
  f.errors.set(path, Array(9).fill('EBUSY: resource busy'));
  await f.sync.receive([changed(file)]);
  for (let i = 0; i < 100 && !f.host.visible.length; i++) await sleep(5);
  assert.deepEqual(f.host.visible, [
    'O arquivo nove.json segue em uso por outro programa. Feche esse programa e use Recarregar recursos.',
  ]);
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 4);
});

test('erro definitivo de leitura é registrado e não repete', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    f = fixture(t, { texts: { [file]: documentText('main') } });
  f.errors.set(path, ['EISDIR: illegal operation']);
  await f.sync.receive([changed(file)]);
  await sleep(20);
  assert.equal(f.calls.index.length, 1);
  // DADOS-22: a faixa da aba mostra a frase escrita, nunca o texto do sistema.
  assert.equal(f.host.notes[0].reason, plainError('index', nodeError('EISDIR: illegal operation', path)));
  assert.doesNotMatch(f.host.notes[0].reason, /EISDIR|illegal/);
});

test('erro sem frase própria (ELOOP) também sai em frase escrita, e trava ainda é repetida pelo código', async t => {
  const file = 'ui/main.json',
    other = 'ui/outra.json',
    f = fixture(t, {
      texts: { [file]: documentText('main'), [other]: documentText('outra') },
      options: { retryFirstMs: 1, retryLongestMs: 1 },
    });
  f.errors.set(root + '/' + file, ['ELOOP: too many symbolic links encountered']);
  f.errors.set(root + '/' + other, ['EBUSY: resource busy or locked']);
  await f.sync.receive([changed(file), changed(other)]);
  await sleep(30);
  assert.deepEqual(
    f.host.notes.map(note => note.path),
    [root + '/' + file],
  );
  assert.doesNotMatch(f.host.notes[0].reason, /ELOOP|symbolic/);
  assert.ok(f.calls.index.length >= 2, 'a trava não foi lida de novo');
});

test('arquivo que sumiu antes da leitura espera o aviso de apagado, sem erro', async t => {
  const file = 'ui/main.json',
    path = root + '/' + file,
    f = fixture(t, { texts: { [file]: documentText('main') } });
  f.errors.set(path, ['ENOENT: no such file']);
  await f.sync.receive([changed(file)]);
  assert.deepEqual(f.host.notes, []);
});

test('remessas rodam em ordem e, para o mesmo arquivo, vale a última notícia', async t => {
  const file = 'textures/ui/nove.json',
    path = root + '/' + file,
    f = fixture(t, { texts: { [file]: '{"nineslice_size":4}' } }),
    index = window.studio.index;
  let release;
  const gate = new Promise(resolve => (release = resolve));
  window.studio.index = async (...args) => (await gate, index(...args));
  f.disk.set(path, '{"nineslice_size":2}');
  const first = f.sync.receive([changed(file)]);
  await sleep(0);
  f.disk.set(path, '{"nineslice_size":8}');
  void f.sync.receive([changed(file)]);
  void f.sync.receive([deleted('textures/fora.json'), created('textures/fora.json')]);
  release();
  await first;
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 8);
  assert.equal(f.calls.index.flat().filter(name => name === path).length, 2);
});

test('remessa que falha não prende as seguintes, e o erro chega a quem esperava', async t => {
  const file = 'ui/main.json',
    f = fixture(t, { texts: { [file]: documentText('main') } }),
    changedOnce = f.sync.host.changed;
  let failed = false;
  f.sync.host.changed = async outcome => {
    if (!failed) {
      failed = true;
      void f.sync.receive([created('textures/depois.png')]);
      throw Error('quebrou ao redesenhar');
    }
    return changedOnce(outcome);
  };
  await assert.rejects(f.sync.receive([created('textures/antes.png')]), /quebrou ao redesenhar/);
  assert.ok(f.assets.texturePath('textures/depois'), 'a remessa seguinte ficou presa');
  assert.equal(f.sync.running, null);
  await f.sync.receive([created('textures/mais.png')]);
  assert.ok(f.assets.texturePath('textures/mais'));
});

test('lista vazia não prende a fila', async t => {
  const f = fixture(t);
  await f.sync.receive([]);
  await f.sync.receive([created('textures/a.png')]);
  assert.ok(f.assets.texturePath('textures/a'));
});

test('novo catálogo de UI reindexa a fonte: arquivo declarado fora de ui/ entra na lista', async t => {
  const f = fixture(t, {
      texts: { 'ui/_ui_defs.json': JSON.stringify({ ui_defs: [] }), 'extras/tela.json': documentText('tela') },
    }),
    catalogPath = root + '/ui/_ui_defs.json';
  f.assets.sources.get(root).texts = f.assets.sources
    .get(root)
    .texts.filter(text => !text.path.endsWith('tela.json'));
  f.assets.rebuild();
  assert.equal(f.assets.documents.length, 0);
  f.disk.set(catalogPath, JSON.stringify({ ui_defs: ['extras/tela.json'] }));
  await f.sync.receive([changed('ui/_ui_defs.json')]);
  assert.equal(f.assets.documents[0]?.namespace, 'tela');
  assert.equal(f.host.stops, 1);
  assert.equal(f.host.changes.at(-1).texts, true);
});

// REV-texturas-5: o catálogo relê todos os textos da fonte, e um arquivo ocupado não pode custar a remessa.
test('catálogo com outro texto travado ainda redesenha e volta sozinho quando a trava sai', async t => {
  const f = fixture(t, {
      texts: {
        'ui/_ui_defs.json': JSON.stringify({ ui_defs: [] }),
        'ui/tela.json': documentText('tela'),
        'extras/nova.json': documentText('nova'),
      },
      options: { retryFirstMs: 1, retryLongestMs: 2 },
    }),
    catalogPath = root + '/ui/_ui_defs.json',
    busy = root + '/ui/tela.json';
  f.assets.sources.get(root).texts = [
    { path: catalogPath, text: f.disk.get(catalogPath) },
    { path: busy, text: f.disk.get(busy) },
  ];
  f.assets.rebuild();
  f.disk.set(catalogPath, JSON.stringify({ ui_defs: ['extras/nova.json'] }));
  f.errors.set(busy, ["EBUSY: resource busy or locked, open '" + busy + "'"]);
  await f.sync.receive([changed('ui/_ui_defs.json')]);
  assert.equal(f.host.stops, f.host.changes.length, 'a preparação parou e ninguém a retomou');
  await sleep(40);
  assert.deepEqual(f.host.notes, []);
  assert.ok(
    f.assets.sources.get(root).declared.has('extras/nova.json'),
    'a trava saiu e o catálogo novo não foi lido',
  );
  assert.ok(f.assets.sources.get(root).texts.some(row => row.path === root + '/extras/nova.json'));
});
test('catálogo que nunca consegue reler para de repetir e diz qual arquivo está preso', async t => {
  const f = fixture(t, {
      texts: { 'ui/_ui_defs.json': JSON.stringify({ ui_defs: [] }), "ui/tela d'água.json": documentText('tela') },
      options: { retryFirstMs: 1, retryLongestMs: 1, retryAttempts: 3 },
    }),
    busy = root + "/ui/tela d'água.json";
  f.errors.set(busy, Array(50).fill("EBUSY: resource busy or locked, open '" + busy + "'"));
  await f.sync.receive([changed('ui/_ui_defs.json')]);
  await until(() => f.host.visible.length > 0);
  await sleep(60);
  assert.equal(f.host.visible.length, 1, 'repetiu sem fim: ' + f.calls.index.length + ' leituras');
  assert.match(f.host.visible[0], /tela d'água\.json segue em uso/);
  assert.ok(f.calls.index.length < 15, 'leu demais: ' + f.calls.index.length);
});
test('catálogo que cita arquivo apagado há pouco espera o aviso de apagado, sem erro', async t => {
  const f = fixture(t, {
      texts: { 'ui/_ui_defs.json': JSON.stringify({ ui_defs: [] }), 'ui/velha.json': documentText('velha') },
      options: { retryFirstMs: 1, retryLongestMs: 1 },
    }),
    gone = root + '/ui/velha.json';
  f.errors.set(gone, ["ENOENT: no such file or directory, open '" + gone + "'"]);
  await f.sync.receive([changed('ui/_ui_defs.json')]);
  await sleep(30);
  assert.deepEqual(f.host.notes, []);
  assert.deepEqual(f.host.visible, []);
});
test('releitura manual acha texto que nem tamanho nem data denunciam', async t => {
  const file = 'textures/ui/nove.json',
    f = fixture(t, { files: ['textures/ui/nove.png'], texts: { [file]: '{"nineslice_size":4}' } });
  f.disk.set(root + '/' + file, '{"nineslice_size":6}');
  await f.sync.rereadTexts();
  assert.equal(f.assets.textureMetadata('textures/ui/nove').nineslice_size, 6);
  assert.deepEqual(f.calls.index.flat(), [root + '/' + file]);
});

test('notícia de fonte que já foi fechada é ignorada', async t => {
  const f = fixture(t, { files: ['textures/a.png'] });
  await f.sync.receive([created('textures/b.png', { source: 'C:/outro' })]);
  assert.equal(f.assets.texturePath('textures/b'), undefined);
  assert.deepEqual(f.host.changes, []);
});
