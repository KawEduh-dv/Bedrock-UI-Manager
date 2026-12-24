import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import { watch } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { ResourceWatcher } = require('../resource-watcher.cjs');
const { scan } = require('../io.cjs');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const handles = () => process.getActiveResourcesInfo().filter(name => /FSEvent/i.test(name)).length;
// A data do arquivo pode estar alguns milissegundos à frente de Date.now(), e o watcher trata o
// que parece gravado depois da abertura como mudança. Quem prepara os arquivos espera essa folga.
const clockMargin = () => sleep(40);

async function fixture(t, files = {}, options = {}) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-watch-')),
    root = await fs.realpath(path.join(base, '.')),
    changes = [];
  for (const [relative, text] of Object.entries(files)) await put(root, relative, text);
  const watcher = new ResourceWatcher({ emit: rows => changes.push(...rows), ...options });
  t.after(async () => {
    watcher.close();
    await fs.rm(base, { recursive: true, force: true, maxRetries: 5 });
  });
  return { root, watcher, changes };
}
async function put(root, relative, text) {
  const file = path.join(root, relative);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text);
  return file;
}
// Abre como o processo principal abre: ouve antes de varrer e confirma depois.
async function openSource({ root, watcher }, source = {}) {
  await clockMargin();
  watcher.listen({ root, ...source });
  const rows = await scan(root);
  watcher.seed(root, rows);
  watcher.sync([{ root, ...source, files: rows.map(row => ({ path: row.path })) }]);
  await watcher.roots.get(root).queue;
  return rows;
}
async function until(check, ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await sleep(15);
  }
  return check();
}
// Como fazem os editores: no Windows um antivírus também causa esse EPERM, então eles repetem.
async function replaceFile(from, to) {
  for (let attempt = 0; ; attempt++)
    try {
      return await fs.rename(from, to);
    } catch (error) {
      if (error.code !== 'EPERM' || attempt > 20) throw error;
      await sleep(5);
    }
}
const rowsOf = (changes, type) => changes.filter(change => change.type === type);
const names = changes => changes.map(change => change.type + ' ' + change.relative).sort();

test('arquivo novo, alterado e apagado viram created, changed e deleted, com a linha completa', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f, { role: 'project' });
  const file = await put(f.root, 'textures/novo.png', 'n');
  assert.ok(await until(() => f.changes.length));
  assert.equal(f.changes.length, 1);
  assert.deepEqual(
    { ...f.changes[0], mtimeMs: 0 },
    {
      type: 'created',
      path: file,
      relative: 'textures/novo.png',
      image: true,
      source: f.root,
      role: 'project',
      size: 1,
      mtimeMs: 0,
    },
  );
  f.changes.length = 0;
  await fs.writeFile(file, 'novo conteúdo');
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['changed textures/novo.png']);
  f.changes.length = 0;
  await fs.rm(file);
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['deleted textures/novo.png']);
  assert.equal(f.changes[0].size, undefined);
});

test('sidecar .json e .lang também são vigiados; o resto da pasta não gera trabalho', async t => {
  const f = await fixture(t, { 'textures/a.json': '{}', 'texts/pt_BR.lang': 'a=b' });
  await openSource(f);
  await fs.writeFile(path.join(f.root, 'textures/a.json'), '{"nineslice_size":2}');
  await fs.writeFile(path.join(f.root, 'texts/pt_BR.lang'), 'a=c');
  await put(f.root, 'textures/rascunho.psd', 'x');
  await put(f.root, 'textures/a.png.tmp~', 'x');
  await put(f.root, '.git/index.json', 'x');
  await put(f.root, 'node_modules/x/imagem.png', 'x');
  assert.ok(await until(() => f.changes.length >= 2));
  await sleep(300);
  assert.deepEqual(names(f.changes), ['changed texts/pt_BR.lang', 'changed textures/a.json']);
});

test('evento sem mudança de tamanho e data não é reportado', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }),
    file = path.join(f.root, 'textures/a.png'),
    stamp = new Date(Date.now() - 60000);
  // utimes grava em milissegundos: a data precisa ser redonda para voltar igual depois.
  await fs.utimes(file, stamp, stamp);
  await openSource(f);
  await f.watcher.revalidate({ force: true });
  await fs.writeFile(file, 'b');
  await fs.utimes(file, stamp, stamp);
  await sleep(400);
  assert.deepEqual(f.changes, []);
});

test('nenhum evento lê o arquivo: o trabalho é só comparar lstat', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a', 'textures/b.png': 'b' });
  await openSource(f);
  const read = fs.readFile;
  let reads = 0;
  fs.readFile = (...args) => (reads++, read(...args));
  t.after(() => (fs.readFile = read));
  await fs.writeFile(path.join(f.root, 'textures/a.png'), 'novo');
  assert.ok(await until(() => f.changes.length));
  assert.equal(reads, 0);
});

test('prefixo virtual entra no caminho relativo da linha', async t => {
  const f = await fixture(t, { 'a.png': 'a' });
  await openSource(f, { mount: 'textures/ui', role: 'extra' });
  await put(f.root, 'b.png', 'b');
  assert.ok(await until(() => f.changes.length));
  assert.equal(f.changes[0].relative, 'textures/ui/b.png');
  assert.equal(f.changes[0].role, 'extra');
});

test('salvamento atômico repetido só vira alteração, nunca apagado, e termina na última versão', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png');
  for (let round = 0; round < 25; round++) {
    await fs.writeFile(file + '.tmp~', 'versão ' + round);
    await replaceFile(file + '.tmp~', file);
    await sleep(40 + (round % 5) * 30);
  }
  await until(() => f.changes.at(-1)?.size === Buffer.byteLength('versão 24'));
  assert.ok(f.changes.every(change => change.type === 'changed'), JSON.stringify(names(f.changes)));
  assert.equal(f.changes.at(-1).size, Buffer.byteLength('versão 24'));
});

// No Windows até um lstat no alvo faz o rename de outro programa falhar, se cair no mesmo instante
// (medido: 0 de 1500 sem nada, 31 de 1500 com lstat constante). O que protege esse programa é
// tocar o arquivo pouco e só depois de uma gravação, não um intervalo que dependa da máquina.
test('cada gravação custa duas conferências do próprio arquivo, e nenhuma nos vizinhos', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a', 'textures/b.png': 'b', 'textures/c.png': 'c' });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png'),
    lstat = fs.lstat,
    looks = [];
  fs.lstat = (...args) => (looks.push(args[0]), lstat(...args));
  t.after(() => (fs.lstat = lstat));
  await fs.writeFile(file, 'novo');
  assert.ok(await until(() => f.changes.length));
  await sleep(250);
  assert.deepEqual([...new Set(looks)], [file], 'tocou arquivo que não mudou');
  assert.ok(looks.length <= 3, 'conferências demais: ' + looks.length);
  looks.length = 0;
  await sleep(300);
  assert.deepEqual(looks, [], 'seguiu tocando o arquivo depois de terminar');
});

test('editor que apaga o original antes de renomear o novo não vira deleted', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png');
  await fs.writeFile(file + '.new', 'conteúdo novo');
  await fs.rm(file);
  await sleep(40);
  await fs.rename(file + '.new', file);
  assert.ok(await until(() => f.changes.length));
  await sleep(250);
  assert.deepEqual(names(f.changes), ['changed textures/a.png']);
});

test('arquivo ainda sendo escrito só é reportado quando para de mudar', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }, { quietMs: 5, settleMs: 5, longestMs: 60000 });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png'),
    lstat = fs.lstat;
  // Cada conferência do watcher encontra o arquivo diferente da anterior, seja qual for a carga
  // da máquina, até a sexta gravação.
  let writes = 0;
  fs.lstat = async (...args) => {
    const stat = await lstat(...args);
    if (args[0] === file && writes < 6) await fs.writeFile(file, 'x'.repeat(100 * ++writes));
    return stat;
  };
  t.after(() => (fs.lstat = lstat));
  await fs.writeFile(file, 'início');
  assert.ok(await until(() => f.changes.length));
  await sleep(100);
  assert.equal(writes, 6);
  assert.deepEqual(
    f.changes.map(change => change.size),
    [600],
    'arquivo incompleto foi reportado',
  );
});

test('gravações que nunca param ainda aparecem, no limite de espera', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }, { quietMs: 40, settleMs: 40, longestMs: 200 });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png');
  let writing = true;
  const writer = (async () => {
    for (let i = 0; writing; i++) {
      await fs.writeFile(file, 'x'.repeat(10 + (i % 90)));
      await sleep(15);
    }
  })();
  const reported = await until(() => f.changes.length > 0, 1500);
  writing = false;
  await writer;
  assert.ok(reported, 'o limite de espera não funcionou');
});

test('duas gravações seguidas nunca terminam na primeira', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f);
  const file = path.join(f.root, 'textures/a.png');
  for (const gap of [0, 30, 60, 100, 150, 200, 300]) {
    f.changes.length = 0;
    await fs.writeFile(file, 'primeira ' + gap);
    await sleep(gap);
    await fs.writeFile(file, 'a segunda gravação ' + gap);
    const expected = Buffer.byteLength('a segunda gravação ' + gap);
    assert.ok(await until(() => f.changes.at(-1)?.size === expected), 'intervalo de ' + gap + ' ms perdeu a final');
    await sleep(200);
  }
});

test('pasta renomeada reporta os arquivos de dentro, que o sistema não avisa um a um', async t => {
  const f = await fixture(t, { 'textures/velha/a.png': 'a', 'textures/velha/fundo/b.json': '{}' });
  await openSource(f);
  await fs.rename(path.join(f.root, 'textures/velha'), path.join(f.root, 'textures/nova'));
  assert.ok(await until(() => f.changes.length >= 4));
  assert.deepEqual(names(f.changes), [
    'created textures/nova/a.png',
    'created textures/nova/fundo/b.json',
    'deleted textures/velha/a.png',
    'deleted textures/velha/fundo/b.json',
  ]);
});

test('pasta com arquivos movida para dentro da fonte é descoberta', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f);
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-watch-fora-'));
  t.after(() => fs.rm(outside, { recursive: true, force: true }));
  await put(outside, 'pasta/c.png', 'c');
  await fs.rename(path.join(outside, 'pasta'), path.join(f.root, 'textures/pasta'));
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['created textures/pasta/c.png']);
});

test('pasta apagada reporta cada arquivo que ela tinha', async t => {
  const f = await fixture(t, { 'textures/sub/a.png': 'a', 'textures/sub/b.png': 'b', 'textures/fica.png': 'c' });
  await openSource(f);
  await fs.rm(path.join(f.root, 'textures/sub'), { recursive: true });
  assert.ok(await until(() => f.changes.length >= 2));
  await sleep(200);
  assert.deepEqual(names(f.changes), ['deleted textures/sub/a.png', 'deleted textures/sub/b.png']);
});

test('nada é entregue antes de a fonte ser confirmada, e nada se perde até lá', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await clockMargin();
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  await fs.writeFile(path.join(f.root, 'textures/a.png'), 'mudou durante a abertura');
  await put(f.root, 'textures/b.png', 'b');
  await sleep(300);
  assert.deepEqual(f.changes, []);
  f.watcher.sync([{ root: f.root, files: rows.map(row => ({ path: row.path })) }]);
  assert.ok(await until(() => f.changes.length >= 2));
  assert.deepEqual(names(f.changes), ['changed textures/a.png', 'created textures/b.png']);
});

test('reabrir a fonte também segura as notícias até a nova lista ser confirmada', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a', 'textures/b.png': 'b' });
  await openSource(f);
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  await put(f.root, 'textures/c.png', 'c');
  await fs.rm(path.join(f.root, 'textures/b.png'));
  await sleep(300);
  assert.deepEqual(f.changes, [], 'a notícia chegou enquanto o renderer não tinha a fonte');
  f.watcher.sync([{ root: f.root, files: rows.map(row => ({ path: row.path })) }]);
  assert.ok(await until(() => f.changes.length >= 2));
  assert.deepEqual(names(f.changes), ['created textures/c.png', 'deleted textures/b.png']);
});

test('notícia que já esperava a conferência fica segura se a fonte for reaberta nesse meio tempo', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await openSource(f);
  await fs.writeFile(path.join(f.root, 'textures/a.png'), 'mudou');
  assert.ok(await until(() => f.watcher.roots.get(f.root).dirty.size), 'o evento não chegou');
  f.watcher.listen({ root: f.root });
  await sleep(300);
  assert.deepEqual(f.changes, []);
  f.watcher.sync([{ root: f.root }]);
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['changed textures/a.png']);
});

test('revalidar acha o que nenhum evento contou: mudança, arquivo novo e apagado', async t => {
  const watch = () => Object.assign(new EventEmitter(), { close() {} });
  const f = await fixture(t, { 'textures/a.png': 'a', 'textures/b.png': 'b', 'textures/c.png': 'c' }, { watch });
  await openSource(f);
  await fs.writeFile(path.join(f.root, 'textures/a.png'), 'mudou');
  await fs.rm(path.join(f.root, 'textures/b.png'));
  await put(f.root, 'textures/d.png', 'd');
  await sleep(150);
  assert.deepEqual(f.changes, [], 'sem watcher nada deveria chegar');
  const summary = await f.watcher.revalidate({ force: true });
  assert.deepEqual(names(f.changes), [
    'changed textures/a.png',
    'created textures/d.png',
    'deleted textures/b.png',
  ]);
  assert.deepEqual([summary.created, summary.changed, summary.deleted], [1, 1, 1]);
});

// REV-texturas-15: numa remoção grande a varredura corre junto. Medido: 2 de 6 remoções de 2400
// arquivos derrubavam a varredura com ENOENT, e o que ela ia contar só voltava no próximo foco.
test('pasta que sai no meio da varredura não derruba a conferência', async t => {
  const watch = () => Object.assign(new EventEmitter(), { close() {} });
  const reports = [],
    f = await fixture(t, { 'textures/fica/a.png': 'a', 'textures/sai/b.png': 'b' }, {
      watch,
      report: error => reports.push(error.message),
    });
  await openSource(f);
  const gone = path.join(f.root, 'textures', 'sai'),
    readdir = fs.readdir;
  fs.readdir = async (folder, options) => {
    if (String(folder) === gone) await fs.rm(gone, { recursive: true });
    return readdir(folder, options);
  };
  t.after(() => {
    fs.readdir = readdir;
  });
  await f.watcher.revalidate({ force: true });
  assert.deepEqual(reports, []);
  assert.deepEqual(names(f.changes), ['deleted textures/sai/b.png']);
});
test('a raiz que sumiu continua sendo erro de quem pediu a varredura', async t => {
  const f = await fixture(t);
  await assert.rejects(scan(path.join(f.root, 'nada')), /ENOENT/);
});

test('revalidar sem mudança é silencioso e respeita o intervalo proporcional ao custo', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }, { passGapMs: 60000 });
  await openSource(f);
  await f.watcher.revalidate({ force: true });
  const passes = f.watcher.passes;
  await f.watcher.revalidate();
  assert.equal(f.watcher.passes, passes, 'foco em sequência refez a varredura');
  await f.watcher.revalidate({ force: true });
  assert.equal(f.watcher.passes, passes + 1);
  assert.deepEqual(f.changes, []);
});

test('fonte grande é revalidada com menos frequência que fonte pequena', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }, { passGapMs: 0 });
  await openSource(f);
  const entry = f.watcher.roots.get(f.root),
    now = Date.now;
  await f.watcher.revalidate({ force: true });
  const small = entry.nextPass - Date.now();
  let shifted = 0;
  Date.now = () => now() + (shifted += 500);
  t.after(() => (Date.now = now));
  await f.watcher.revalidate({ force: true });
  assert.ok(entry.nextPass - Date.now() > small, 'o intervalo não acompanhou o custo da varredura');
});

test('estouro do buffer do sistema de arquivos vira uma varredura, e nada se perde', async t => {
  let emit;
  const watch = (_root, _options, listener) => {
    emit = listener;
    return Object.assign(new EventEmitter(), { close() {} });
  };
  const f = await fixture(t, { 'textures/a.png': 'a' }, { watch });
  await openSource(f);
  await put(f.root, 'textures/b.png', 'b');
  emit('rename', null);
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['created textures/b.png']);
});

test('tempestade de eventos também vira uma varredura, sem acumular nomes', async t => {
  let emit;
  const watch = (_root, _options, listener) => {
    emit = listener;
    return Object.assign(new EventEmitter(), { close() {} });
  };
  const f = await fixture(t, { 'textures/a.png': 'a' }, { watch, pendingLimit: 16 });
  await openSource(f);
  await put(f.root, 'textures/b.png', 'b');
  for (let i = 0; i < 100; i++) emit('rename', 'textures/f' + i + '.png');
  assert.ok(f.watcher.roots.get(f.root).dirty.size <= 16);
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['created textures/b.png']);
});

test('um watcher por raiz: repetir sync não abre outro, e fechar a fonte fecha o watcher', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' }),
    other = await fixture(t, { 'b.png': 'b' }),
    before = handles();
  await openSource(f);
  assert.equal(handles(), before + 1);
  for (let i = 0; i < 20; i++) f.watcher.sync([{ root: f.root }]);
  assert.equal(handles(), before + 1);
  f.watcher.sync([{ root: f.root }, { root: other.root }]);
  assert.equal(handles(), before + 2);
  // O Node solta o handle na volta seguinte do laço de eventos.
  f.watcher.sync([{ root: other.root }]);
  assert.ok(await until(() => handles() === before + 1), 'fechar a fonte não soltou o watcher');
  assert.equal(f.watcher.status().directories, 1);
  f.watcher.close();
  assert.ok(await until(() => handles() === before), 'close não soltou o watcher');
  assert.equal(f.watcher.status().roots, 0);
});

test('a pasta vigiada pode ser renomeada por outro processo', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  const root = path.join(f.root, 'pack');
  await put(root, 'textures/b.png', 'b');
  const watcher = new ResourceWatcher({ emit: () => {} });
  t.after(() => watcher.close());
  watcher.listen({ root });
  watcher.sync([{ root }]);
  await fs.rename(root, root + '_movido');
  await fs.rename(root + '_movido', root);
});

test('raiz apagada não entra em laço: o watcher fecha e os arquivos viram deleted', async t => {
  const f = await fixture(t, { 'a.png': 'a' }),
    root = path.join(f.root, 'pack'),
    changes = [];
  await put(root, 'textures/b.png', 'b');
  let notices = 0;
  const watcher = new ResourceWatcher({ emit: rows => changes.push(...rows) }),
    notice = watcher.notice.bind(watcher);
  watcher.notice = (...args) => (notices++, notice(...args));
  t.after(() => watcher.close());
  await openSource({ root, watcher });
  await fs.rm(root, { recursive: true });
  assert.ok(await until(() => changes.length));
  await sleep(200);
  assert.deepEqual(names(changes), ['deleted textures/b.png']);
  assert.ok(notices < 50, 'laço de eventos: ' + notices);
  assert.equal(watcher.status().directories, 0);
});

test('raiz recriada volta a ser vigiada ao revalidar', async t => {
  const f = await fixture(t, { 'a.png': 'a' }),
    root = path.join(f.root, 'pack'),
    changes = [];
  await put(root, 'textures/b.png', 'b');
  const watcher = new ResourceWatcher({ emit: rows => changes.push(...rows) });
  t.after(() => watcher.close());
  await openSource({ root, watcher });
  await fs.rm(root, { recursive: true });
  assert.ok(await until(() => changes.length));
  changes.length = 0;
  await put(root, 'textures/b.png', 'b2');
  await watcher.revalidate({ force: true });
  assert.deepEqual(names(changes), ['created textures/b.png']);
  assert.equal(watcher.status().directories, 1);
  changes.length = 0;
  await put(root, 'textures/c.png', 'c');
  assert.ok(await until(() => changes.length), 'o watcher não voltou');
});

test('pasta nova no mesmo caminho troca o watcher, que apontava para a pasta antiga', async t => {
  const f = await fixture(t, { 'a.png': 'a' }),
    root = path.join(f.root, 'pack'),
    changes = [];
  await put(root, 'textures/b.png', 'b');
  const watcher = new ResourceWatcher({ emit: rows => changes.push(...rows) });
  t.after(() => watcher.close());
  await openSource({ root, watcher });
  await watcher.revalidate({ force: true });
  await fs.rename(root, root + '_antiga');
  await put(root, 'textures/b.png', 'bb');
  await watcher.revalidate({ force: true });
  changes.length = 0;
  await put(root, 'textures/c.png', 'c');
  assert.ok(await until(() => changes.length), 'o watcher seguiu na pasta antiga');
  assert.deepEqual(names(changes), ['created textures/c.png']);
});

test('sem watcher disponível a fonte abre e segue atualizando ao revalidar', async t => {
  const watch = () => {
    throw Object.assign(Error('not supported'), { code: 'ENOSYS' });
  };
  const errors = [];
  const f = await fixture(t, { 'a.png': 'a' }, { watch, report: error => errors.push(error.message) });
  await openSource(f);
  assert.deepEqual(errors, ['not supported']);
  await put(f.root, 'b.png', 'b');
  await f.watcher.revalidate({ force: true });
  assert.deepEqual(names(f.changes), ['created b.png']);
});

test('revalidar não toca fonte ainda não confirmada: o que ela achar não teria quem ler', async t => {
  const f = await fixture(t, { 'textures/a.png': 'a' });
  await clockMargin();
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  await f.watcher.revalidate({ force: true });
  assert.equal(f.watcher.passes, 0);
  assert.deepEqual(f.changes, []);
});

test('mudança cujo evento ainda não chegou, durante a abertura, é reportada pela data', async t => {
  const watch = () => Object.assign(new EventEmitter(), { close() {} });
  const f = await fixture(t, { 'textures/a.png': 'a', 'textures/b.png': 'b' }, { watch });
  await clockMargin();
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  await clockMargin();
  await fs.writeFile(path.join(f.root, 'textures/a.png'), 'mudou');
  f.watcher.sync([{ root: f.root, files: rows.map(row => ({ path: row.path })) }]);
  assert.ok(await until(() => f.changes.length));
  await sleep(200);
  assert.deepEqual(names(f.changes), ['changed textures/a.png']);
});

test('arquivo trocado por rename durante a abertura, com data antiga, também é reportado', async t => {
  const watch = () => Object.assign(new EventEmitter(), { close() {} });
  const f = await fixture(t, { 'textures/a.png': 'a' }, { watch }),
    file = path.join(f.root, 'textures/a.png'),
    old = new Date(Date.now() - 60000);
  await put(f.root, 'novo.tmp', 'conteúdo novo');
  await fs.utimes(path.join(f.root, 'novo.tmp'), old, old);
  await clockMargin();
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  await clockMargin();
  await fs.rename(path.join(f.root, 'novo.tmp'), file);
  assert.equal((await fs.stat(file)).mtimeMs, old.getTime(), 'o teste precisa de uma data antiga');
  f.watcher.sync([{ root: f.root, files: rows.map(row => ({ path: row.path })) }]);
  assert.ok(await until(() => f.changes.length));
  assert.deepEqual(names(f.changes), ['changed textures/a.png']);
});

test('evento atrasado de gravação anterior à abertura não vira mudança', async t => {
  let emit;
  const watch = (_root, _options, listener) => {
    emit = listener;
    return Object.assign(new EventEmitter(), { close() {} });
  };
  const f = await fixture(t, { 'textures/a.png': 'a' }, { watch }),
    file = path.join(f.root, 'textures/a.png'),
    old = new Date(Date.now() - 60000);
  await fs.utimes(file, old, old);
  await clockMargin();
  f.watcher.listen({ root: f.root });
  const rows = await scan(f.root);
  f.watcher.seed(f.root, rows);
  emit('change', 'textures/a.png');
  f.watcher.sync([{ root: f.root, files: rows.map(row => ({ path: row.path })) }]);
  await sleep(350);
  assert.deepEqual(f.changes, []);
});

test('pasta de arquivo solto que vira fonte passa a ser recursiva, e volta quando deixa de ser', async t => {
  const f = await fixture(t, { 'solto.json': '{}', 'textures/a.png': 'a' }),
    loose = path.join(f.root, 'solto.json'),
    modes = [];
  const spy = (root, options, listener) => (modes.push(options.recursive), watch(root, options, listener));
  const watcher = new ResourceWatcher({ emit: rows => f.changes.push(...rows), watch: spy });
  t.after(() => watcher.close());
  await clockMargin();
  watcher.sync([], [loose]);
  assert.deepEqual(modes, [false]);
  await openSource({ root: f.root, watcher });
  assert.deepEqual(modes, [false, true]);
  assert.equal(watcher.status().roots, 1);
  await put(f.root, 'textures/novo.png', 'n');
  assert.ok(await until(() => f.changes.length), 'a fonte continuou limitada aos arquivos soltos');
  assert.deepEqual(names(f.changes), ['created textures/novo.png']);
  watcher.sync([], [loose]);
  assert.deepEqual(modes, [false, true, false]);
});

test('arquivo aberto fora das fontes é vigiado sozinho, sem criar raiz recursiva', async t => {
  const f = await fixture(t, { 'solto.json': '{}', 'vizinho.json': '{}', 'pack/textures/a.png': 'a' }),
    pack = path.join(f.root, 'pack'),
    loose = path.join(f.root, 'solto.json'),
    inside = path.join(pack, 'textures/a.png');
  const rows = await scan(pack);
  await clockMargin();
  f.watcher.listen({ root: pack });
  f.watcher.seed(pack, rows);
  const status = f.watcher.sync([{ root: pack, files: rows.map(row => ({ path: row.path })) }], [loose, inside]);
  assert.equal(status.roots, 2, 'só o arquivo fora da fonte ganha watcher próprio');
  await f.watcher.roots.get(f.root).queue;
  await fs.writeFile(path.join(f.root, 'vizinho.json'), '{"a":1}');
  await fs.writeFile(loose, '{"mudou":true}');
  assert.ok(await until(() => f.changes.length));
  await sleep(200);
  assert.deepEqual(names(f.changes), ['changed solto.json']);
  assert.equal(f.changes[0].source, null);
  assert.equal(f.changes[0].path, loose);
  f.watcher.sync([{ root: pack }], []);
  assert.equal(f.watcher.status().roots, 1, 'documento fechado solta o watcher da pasta');
});

test('mudança só de caixa no nome não duplica o arquivo', { skip: process.platform !== 'win32' }, async t => {
  const f = await fixture(t, { 'textures/Nome.png': 'a' });
  await openSource(f);
  await fs.rename(path.join(f.root, 'textures/Nome.png'), path.join(f.root, 'textures/nome.png'));
  await sleep(300);
  assert.equal(rowsOf(f.changes, 'created').length, 0, 'o mesmo arquivo foi contado de novo');
  await f.watcher.revalidate({ force: true });
  assert.deepEqual(names(f.changes), ['created textures/nome.png', 'deleted textures/Nome.png']);
  assert.equal(f.watcher.status().files, 1);
});

test('erro na entrega de um lote é relatado e não derruba o watcher', async t => {
  const errors = [];
  let calls = 0;
  const f = await fixture(t, { 'a.png': 'a' }, {
    emit: () => {
      calls++;
      throw Error('janela fechada');
    },
    report: error => errors.push(error.message),
  });
  await openSource(f);
  await put(f.root, 'b.png', 'b');
  assert.ok(await until(() => errors.length));
  await put(f.root, 'c.png', 'c');
  assert.ok(await until(() => calls >= 2));
  assert.equal(errors[0], 'janela fechada');
});
