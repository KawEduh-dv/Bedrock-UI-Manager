import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { RecoveryStore, RecoveryService } = createRequire(import.meta.url)('../recovery-store.cjs');

async function folder(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bui-recovery-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return path.join(root, 'recovery');
}
const draft = (id = 'a', extra = {}) => ({
  id,
  kind: 'document',
  name: 'x.json',
  text: 'novo',
  saved: 'base',
  ...extra,
});

test('guarda caminho, nome, texto e hora em um arquivo por rascunho', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root),
    before = Date.now();
  await store.write(draft('a', { path: 'C:\\pack\\ui\\x.json' }));
  const saved = JSON.parse(await fs.readFile(path.join(root, 'a.json'), 'utf8'));
  assert.equal(saved.path, 'C:\\pack\\ui\\x.json');
  assert.equal(saved.name, 'x.json');
  assert.equal(saved.text, 'novo');
  assert(new Date(saved.time).getTime() >= before - 1000);
  assert.deepEqual(await fs.readdir(root), ['a.json']);
});

test('escrita interrompida deixa a versão anterior inteira', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await store.write(draft('a', { text: 'versão boa' }));
  // O que a queda deixa para trás: o temporário pela metade, nunca o arquivo final.
  await fs.writeFile(path.join(root, 'a.json.0d6c.tmp'), '{"id":"a","text":"pela me');
  const { drafts, damaged } = await store.list();
  assert.deepEqual(damaged, []);
  assert.equal(drafts[0].text, 'versão boa');
  await store.sweep();
  assert.deepEqual(await fs.readdir(root), ['a.json']);
});

test('falha ao gravar mantém o rascunho anterior e explica sem jargão', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await store.write(draft('a', { text: 'versão boa' }));
  const open = t.mock.method(fs, 'open', async () => {
    throw Object.assign(Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
  });
  await assert.rejects(store.write(draft('a', { text: 'versão nova' })), {
    message: 'Rascunho não guardado: o disco está cheio. Salve seus arquivos.',
  });
  open.mock.restore();
  assert.equal((await store.read('a')).text, 'versão boa');
});

test('sem permissão ou com a pasta ocupada, a mensagem diz o que aconteceu', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await fs.writeFile(root, 'não é pasta');
  await assert.rejects(store.write(draft()), {
    message: 'Rascunho não guardado: não foi possível gravar na pasta de rascunhos. Salve seus arquivos.',
  });
  await fs.rm(root);
  const open = t.mock.method(fs, 'open', async () => {
    throw Object.assign(Error('EACCES'), { code: 'EACCES' });
  });
  await assert.rejects(store.write(draft()), {
    message: 'Rascunho não guardado: sem permissão para gravar na pasta de rascunhos. Salve seus arquivos.',
  });
  open.mock.restore();
});

test('o Windows segurando o arquivo por um instante não custa o rascunho', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await store.write(draft('a', { text: 'um' }));
  const rename = fs.rename;
  let refused = 0;
  const mocked = t.mock.method(fs, 'rename', async (...args) => {
    if (refused++ < 2) throw Object.assign(Error('EPERM'), { code: 'EPERM' });
    return rename(...args);
  });
  await store.write(draft('a', { text: 'dois' }));
  mocked.mock.restore();
  assert.equal((await store.read('a')).text, 'dois');
  assert.equal(refused, 3);
});

test('identificador nunca sai da pasta de rascunhos', async t => {
  const store = new RecoveryStore(await folder(t));
  for (const id of ['../fora', 'a/b', 'a\\b', '', 'c:', 'a.b', null, 7]) {
    assert.throws(() => store.write(draft(id)), /Rascunho inválido/, String(id));
    assert.throws(() => store.remove(id), /Rascunho inválido/, String(id));
  }
  assert.throws(() => store.write({ id: 'a', kind: 'outro' }), /Rascunho inválido/);
});

test('pixels voltam iguais e texto parecido com o formato continua texto', async t => {
  const store = new RecoveryStore(await folder(t)),
    pixels = Uint8Array.from({ length: 1024 }, (_, index) => index % 256);
  await store.write({
    id: 't',
    kind: 'texture',
    name: 'Nova textura',
    key: 'new:1',
    project: { layers: [{ pixels }], metadata: {} },
  });
  const text = JSON.stringify({ $bytes: 'AAAA' });
  await store.write(draft('d', { text }));
  const stored = await store.read('t');
  assert(stored.project.layers[0].pixels instanceof Uint8Array);
  assert.deepEqual([...stored.project.layers[0].pixels], [...pixels]);
  assert.equal((await store.read('d')).text, text);
});

test('arquivo danificado sai da lista sem apagar nada e sem derrubar os outros', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await store.write(draft('bom'));
  await fs.writeFile(path.join(root, 'quebrado.json'), '{"id":"quebrado","te');
  await fs.writeFile(path.join(root, 'estranho.json'), JSON.stringify({ id: 'outro', kind: 'document' }));
  const { drafts, damaged } = await store.list();
  assert.deepEqual(
    drafts.map(row => row.id),
    ['bom'],
  );
  assert.deepEqual(damaged.sort(), ['estranho.json', 'quebrado.json']);
  assert.deepEqual((await fs.readdir(path.join(root, 'damaged'))).sort(), ['estranho.json', 'quebrado.json']);
  assert.equal((await store.list()).damaged.length, 0);
});

test('remoção não passa na frente da gravação do mesmo rascunho', async t => {
  const root = await folder(t),
    store = new RecoveryStore(root);
  await Promise.all([store.write(draft('a')), store.remove('a')]);
  assert.deepEqual(await store.names(), []);
});

test('pasta de rascunhos ruim não impede o app de abrir', async t => {
  const root = await folder(t);
  await fs.writeFile(root, 'não é pasta');
  await new RecoveryStore(root).sweep();
  await assert.rejects(new RecoveryStore(root).list(), { message: 'a pasta de rascunhos não pôde ser aberta.' });
});

test('sem pasta ainda, não há rascunhos', async t => {
  assert.deepEqual((await new RecoveryStore(await folder(t)).list()).drafts, []);
});

async function service(t, { disk = {}, allowed = [], projects = [] } = {}) {
  const store = new RecoveryStore(await folder(t)),
    linked = [],
    known = new Set(allowed);
  return {
    store,
    linked,
    service: new RecoveryService({
      store,
      allowed: file => known.has(file),
      project: root => projects.includes(root),
      inspect: async file => {
        if (!(file in disk)) throw Object.assign(Error('ENOENT'), { code: 'ENOENT' });
        return { path: file, text: disk[file] };
      },
      link: (file, text) => linked.push([file, text]),
      readOnly: file => file.includes('samples'),
      folder: async root => ({ id: root, root }),
    }),
  };
}

test('caminho que a sessão não autorizou fica só como sugestão', async t => {
  const { service: recovery, store } = await service(t, { allowed: ['C:\\ok.json'], projects: ['C:\\pack'] });
  await recovery.handle({
    action: 'write',
    drafts: [
      draft('a', { path: 'C:\\ok.json', contextProject: 'C:\\pack' }),
      draft('b', { path: 'C:\\Windows\\win.ini', contextProject: 'C:\\Windows' }),
    ],
  });
  const a = await store.read('a'),
    b = await store.read('b');
  assert.deepEqual([a.path, a.origin, a.contextProject], ['C:\\ok.json', null, 'C:\\pack']);
  assert.deepEqual([b.path, b.origin, b.contextProject], [null, 'C:\\Windows\\win.ini', null]);
});

test('compara o rascunho com o disco para dizer como ele volta', async t => {
  const files = { 'C:\\igual.json': 'base', 'C:\\mudou.json': 'outro', 'C:\\salvo.json': 'novo' },
    { service: recovery, store } = await service(t, {
      disk: files,
      allowed: Object.keys(files).concat('C:\\sumiu.json'),
    });
  await recovery.handle({
    action: 'write',
    drafts: [
      draft('igual', { path: 'C:\\igual.json', order: 0 }),
      draft('mudou', { path: 'C:\\mudou.json', order: 1 }),
      draft('sumiu', { path: 'C:\\sumiu.json', order: 2 }),
      draft('novo', { order: 3 }),
      draft('salvo', { path: 'C:\\salvo.json', order: 4 }),
    ],
  });
  const { drafts } = await recovery.handle({ action: 'list' });
  assert.deepEqual(
    drafts.map(row => [row.id, row.disk]),
    [
      ['igual', 'same'],
      ['mudou', 'changed'],
      ['sumiu', 'missing'],
      ['novo', 'none'],
    ],
  );
  assert.equal(Object.hasOwn(drafts[0], 'text'), false, 'a lista carrega o texto inteiro');
  await assert.rejects(store.read('salvo'), { code: 'ENOENT' });
});

test('membro de projeto de formulário igual ao disco continua, para o projeto voltar inteiro', async t => {
  const { service: recovery } = await service(t, {
    disk: { 'C:\\r.json': 'novo' },
    allowed: ['C:\\r.json'],
  });
  await recovery.handle({ action: 'write', drafts: [draft('r', { path: 'C:\\r.json', formBundle: 'f' })] });
  assert.equal((await recovery.handle({ action: 'list' })).drafts[0].disk, 'identical');
});

test('restaurar liga o arquivo mantendo a base do rascunho, para o conflito aparecer ao salvar', async t => {
  const { service: recovery, linked } = await service(t, {
    disk: { 'C:\\mudou.json': 'outro', 'C:\\samples\\x.json': 'base' },
    allowed: ['C:\\mudou.json', 'C:\\samples\\x.json'],
    projects: ['C:\\pack'],
  });
  await recovery.handle({
    action: 'write',
    drafts: [
      draft('a', { path: 'C:\\mudou.json', contextProject: 'C:\\pack' }),
      draft('b', { path: 'C:\\samples\\x.json' }),
      draft('c', { path: 'C:\\sumiu.json' }),
    ],
  });
  const a = await recovery.handle({ action: 'restore', id: 'a' });
  assert.deepEqual([a.disk, a.linked, a.readOnly, a.text, a.saved], ['changed', true, false, 'novo', 'base']);
  assert.deepEqual(a.projectFolder, { id: 'C:\\pack', root: 'C:\\pack' });
  assert.deepEqual(linked, [['C:\\mudou.json', 'base']]);
  assert.equal((await recovery.handle({ action: 'restore', id: 'b' })).readOnly, true);
  const c = await recovery.handle({ action: 'restore', id: 'c' });
  assert.deepEqual([c.linked, c.path, c.origin], [false, null, 'C:\\sumiu.json']);
  assert.equal(linked.length, 2);
  const busy = await recovery.handle({ action: 'restore', id: 'a', link: false });
  assert.deepEqual([busy.linked, busy.path], [false, 'C:\\mudou.json']);
  assert.equal(linked.length, 2, 'outra aba alterada no arquivo perdeu a base');
});

test('rascunho de textura guarda o projeto de pixels, separado da pasta do pack', async t => {
  const { service: recovery } = await service(t);
  await recovery.handle({
    action: 'write',
    drafts: [{ id: 't', kind: 'texture', name: 'T', project: { layers: [] } }],
  });
  assert.deepEqual((await recovery.handle({ action: 'restore', id: 't' })).project, { layers: [] });
});

test('rascunho antigo entra sem autorizar arquivo e migrar duas vezes não duplica', async t => {
  const { service: recovery, store } = await service(t, { allowed: [] }),
    drafts = [
      { kind: 'language', name: 'pt_BR.lang', origin: 'C:\\a.lang', text: 'a=b', saved: '', locale: 'pt_BR' },
    ];
  await recovery.handle({ action: 'import', drafts });
  await recovery.handle({ action: 'import', drafts });
  const { drafts: rows } = await store.list();
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].path, rows[0].origin], [null, 'C:\\a.lang']);
  assert.match(rows[0].id, /^legacy-/);
});

test('descartar apaga só o que foi pedido', async t => {
  const { service: recovery, store } = await service(t);
  await recovery.handle({ action: 'write', drafts: [draft('a'), draft('b')] });
  await recovery.handle({ action: 'remove', ids: ['a'] });
  assert.deepEqual(
    (await store.list()).drafts.map(row => row.id),
    ['b'],
  );
});

test('pedido desconhecido é recusado', async t => {
  const { service: recovery } = await service(t);
  assert.throws(() => recovery.handle({ action: 'constructor' }), /Pedido de recuperação inválido/);
  assert.throws(() => recovery.handle(), /Pedido de recuperação inválido/);
});
