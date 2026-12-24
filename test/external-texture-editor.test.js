import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url),
  { ExternalTextureEditor } = require('../external-texture-editor.cjs');

const fakeSpawn = launches => (exe, args, options) => {
  launches.push({ exe, args, options });
  const child = new EventEmitter();
  child.pid = 123;
  child.unref = () => {};
  queueMicrotask(() => child.emit('spawn'));
  return child;
};
const editable = (file, relative = 'textures/x.png') => ({ file, relative, editable: true });
async function sandbox(t, name = 'studio-external-editor-') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), name));
  t.after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 5 }));
  return fs.realpath(root);
}
async function fixture(t) {
  const root = await sandbox(t),
    exe = path.join(root, 'Editor & image.exe'),
    image = path.join(root, 'textures', 'my image & 1.png');
  await fs.mkdir(path.dirname(image));
  await fs.writeFile(exe, 'MZfixture');
  await fs.writeFile(image, 'image');
  return { root, exe, image };
}

test('abre o arquivo pedido como um argumento literal, sem shell', async t => {
  const { exe, image } = await fixture(t),
    launches = [],
    service = new ExternalTextureEditor({ spawn: fakeSpawn(launches) });
  await assert.rejects(() => service.open({ file: image }), /primeiro/);
  await service.choose(exe);
  const result = await service.open(await service.prepare(editable(image)));
  assert.equal(launches[0].exe, await fs.realpath(exe));
  assert.deepEqual(launches[0].args, [await fs.realpath(image)]);
  assert.equal(launches[0].options.shell, false);
  assert.equal(launches[0].options.windowsHide, false);
  assert.equal(result.label, 'Editor & image.exe');
  assert.equal(result.file, await fs.realpath(image));
  assert.equal(result.copied, false);
});

test('só aceita um .exe de verdade', async t => {
  const { root } = await fixture(t),
    service = new ExternalTextureEditor();
  await fs.writeFile(path.join(root, 'wrong.exe'), 'script');
  await assert.rejects(() => service.choose(path.join(root, 'wrong.exe')), /executável Windows/);
  await assert.rejects(() => service.choose(path.join(root, 'x.cmd')), /executável .exe/);
  assert.equal(service.status(), null);
});

test('aceita o alias de execução de um app da loja, como o Paint, sem conseguir abri-lo', async t => {
  const { root } = await fixture(t),
    alias = path.join(root, 'mspaint.exe'),
    denied = call => {
      throw Object.assign(Error('EACCES: permission denied, ' + call), { code: 'EACCES' });
    };
  const files = {
    ...fs,
    realpath: async file => (file === alias ? denied('realpath') : fs.realpath(file)),
    stat: async file => (file === alias ? denied('stat') : fs.stat(file)),
    open: async file => (file === alias ? denied('open') : fs.open(file)),
    lstat: async file =>
      file === alias ? { isSymbolicLink: () => true, isFile: () => false } : fs.lstat(file),
    readlink: async () => 'C:\\Program Files\\WindowsApps\\Microsoft.Paint_11\\PaintApp\\mspaint.exe',
  };
  const launches = [],
    service = new ExternalTextureEditor({ spawn: fakeSpawn(launches), files }),
    image = path.join(root, 'textures', 'my image & 1.png');
  assert.equal((await service.choose(alias)).label, 'mspaint.exe');
  assert.equal(await service.ready(), true);
  await service.open(await service.prepare(editable(image)));
  assert.equal(launches[0].exe, alias, 'o alias é lançado como foi escolhido');

  // Um arquivo negado que não é link continua recusado.
  const plain = new ExternalTextureEditor({
    files: { ...files, lstat: async () => ({ isSymbolicLink: () => false }) },
  });
  await assert.rejects(() => plain.choose(alias), /EACCES/);
});

test('o alias real do Paint é aceito nesta máquina, quando existe', async t => {
  const alias = path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WindowsApps', 'mspaint.exe');
  const exists = await fs.lstat(alias).catch(() => null);
  if (!exists) return t.skip('Bloqueado pelo ambiente: esta máquina não tem o alias do Paint.');
  const service = new ExternalTextureEditor();
  assert.equal((await service.choose(alias)).label, 'mspaint.exe');
});

test('lembra o programa entre execuções e esquece o que sumiu', async t => {
  const { root, exe, image } = await fixture(t),
    store = path.join(root, 'perfil', 'external-editor.json');
  const first = await new ExternalTextureEditor({ store }).load();
  assert.equal(first.status(), null);
  assert.equal(await first.ready(), false);
  await first.choose(exe);

  const launches = [],
    second = await new ExternalTextureEditor({ store, spawn: fakeSpawn(launches) }).load();
  assert.equal(second.status().label, 'Editor & image.exe');
  assert.equal(await second.ready(), true);
  await second.open(await second.prepare(editable(image)));
  assert.equal(launches[0].exe, await fs.realpath(exe));

  await fs.rm(exe);
  assert.equal(await second.ready(), false);
  assert.equal(second.status(), null);
  const third = await new ExternalTextureEditor({ store }).load();
  assert.equal(third.status(), null, 'o esquecimento também é gravado');
});

test('arquivo de configuração danificado vale como nada lembrado', async t => {
  const root = await sandbox(t),
    store = path.join(root, 'external-editor.json');
  await fs.writeFile(store, '{nada');
  assert.equal((await new ExternalTextureEditor({ store }).load()).status(), null);
  await fs.writeFile(store, JSON.stringify({ editor: 7, copies: [{ source: 1 }, null] }));
  const service = await new ExternalTextureEditor({ store }).load();
  assert.equal(service.status(), null);
  assert.deepEqual(service.copies, []);
});

test('programa que não inicia é esquecido e a mensagem diz o que fazer', async t => {
  const { exe, image } = await fixture(t),
    service = new ExternalTextureEditor({
      spawn: () => {
        const child = new EventEmitter();
        queueMicrotask(() => child.emit('error', Error('spawn UNKNOWN')));
        return child;
      },
    });
  await service.choose(exe);
  await assert.rejects(
    () => service.open({ file: image }),
    /Editor & image\.exe não abriu \(spawn UNKNOWN\)\. Clique de novo/,
  );
  assert.equal(service.status(), null);
});

test('fonte protegida vira uma cópia só, lembrada pelo caminho físico e por pack', async t => {
  const root = await sandbox(t),
    vanilla = path.join(root, 'vanilla'),
    pack = path.join(root, 'Pacote Ação'),
    other = path.join(root, 'outro'),
    store = path.join(root, 'external-editor.json'),
    image = path.join(vanilla, 'textures', 'ui', 'botão.png'),
    relative = 'textures/ui/botão.png';
  await fs.mkdir(path.dirname(image), { recursive: true });
  await fs.mkdir(pack);
  await fs.mkdir(other);
  await fs.writeFile(image, 'pixels');
  await fs.writeFile(image.replace('.png', '.json'), '{"nineslice_size":2}');
  const request = { file: image, relative, editable: false, pack: { root: pack, mount: '' } },
    service = await new ExternalTextureEditor({ store }).load();

  const first = await service.prepare(request),
    copy = path.join(pack, 'textures', 'ui', 'botão.png');
  assert.equal(first.file, copy);
  assert.equal(first.copied, true);
  assert.equal(first.relative, relative);
  assert.equal(await fs.readFile(copy, 'utf8'), 'pixels');
  assert.equal(await fs.readFile(copy.replace('.png', '.json'), 'utf8'), '{"nineslice_size":2}');

  // A segunda vez, mesmo com o original mudado e em outra execução, é a mesma cópia.
  await fs.writeFile(copy, 'editado');
  await fs.writeFile(image, 'pixels novos');
  const again = await (await new ExternalTextureEditor({ store }).load()).prepare(request);
  assert.equal(again.file, copy);
  assert.equal(again.copied, false);
  assert.equal(again.reused, true);
  assert.equal(await fs.readFile(copy, 'utf8'), 'editado', 'a cópia não pode ser sobrescrita');

  // Cada pack tem a sua.
  const elsewhere = await service.prepare({ ...request, pack: { root: other, mount: '' } });
  assert.equal(elsewhere.file, path.join(other, 'textures', 'ui', 'botão.png'));
  assert.equal(elsewhere.copied, true);

  // Cópia apagada: nasce de novo.
  await fs.rm(copy);
  const recreated = await service.prepare(request);
  assert.equal(recreated.copied, true);
  assert.equal(await fs.readFile(copy, 'utf8'), 'pixels novos');
});

test('arquivo do pack no caminho da cópia nunca é sobrescrito', async t => {
  const root = await sandbox(t),
    image = path.join(root, 'vanilla', 'a.png'),
    pack = path.join(root, 'pack'),
    own = path.join(pack, 'textures', 'a.png');
  await fs.mkdir(path.dirname(image), { recursive: true });
  await fs.mkdir(path.dirname(own), { recursive: true });
  await fs.writeFile(image, 'original');
  await fs.writeFile(own, 'meu');
  const result = await new ExternalTextureEditor().prepare({
    file: image,
    relative: 'textures/a.png',
    editable: false,
    pack: { root: pack, mount: '' },
  });
  assert.equal(result.file, own);
  assert.equal(result.copied, false);
  assert.equal(await fs.readFile(own, 'utf8'), 'meu');
});

test('sem pack editável, fonte protegida explica o que fazer e nada é criado', async t => {
  const { image } = await fixture(t);
  await assert.rejects(
    () => new ExternalTextureEditor().prepare({ file: image, relative: 'textures/x.png', editable: false }),
    /protegida.*Abra o seu pack/,
  );
});

test('pack aberto numa subpasta recebe a cópia sem repetir a pasta', async t => {
  const root = await sandbox(t),
    image = path.join(root, 'vanilla', 'b.png'),
    pack = path.join(root, 'textures');
  await fs.mkdir(path.dirname(image));
  await fs.mkdir(pack);
  await fs.writeFile(image, 'b');
  const service = new ExternalTextureEditor(),
    request = { file: image, editable: false, pack: { root: pack, mount: 'textures' } };
  const result = await service.prepare({ ...request, relative: 'textures/ui/b.png' });
  assert.equal(result.file, path.join(pack, 'ui', 'b.png'));
  await assert.rejects(
    () => new ExternalTextureEditor().prepare({ ...request, relative: 'ui/c.png' }),
    /pack certo/,
  );
});

test('a cópia não atravessa link para fora do pack', async t => {
  const root = await sandbox(t),
    image = path.join(root, 'vanilla', 'c.png'),
    pack = path.join(root, 'pack'),
    outside = path.join(root, 'fora');
  await fs.mkdir(path.dirname(image));
  await fs.mkdir(path.join(pack, 'textures'), { recursive: true });
  await fs.mkdir(outside);
  await fs.writeFile(image, 'c');
  await fs.symlink(
    outside,
    path.join(pack, 'textures', 'ui'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await assert.rejects(
    () =>
      new ExternalTextureEditor().prepare({
        file: image,
        relative: 'textures/ui/c.png',
        editable: false,
        pack: { root: pack, mount: '' },
      }),
    /externo/,
  );
  assert.deepEqual(await fs.readdir(outside), []);
});
