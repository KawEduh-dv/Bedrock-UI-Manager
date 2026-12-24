import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Document, Registry, protectedTargetError } from '../src/model.js';
import { folderExportPlan } from '../src/folder-export-plan.js';

const require = createRequire(import.meta.url),
  { decodeText, encodeText, sameText } = require('../text-encoding.cjs'),
  { atomicSave } = require('../io.cjs'),
  { exportFolder } = require('../folder-export.cjs');

const text = '{\r\n  "main": { "text": "Ação §aé 日本語 🧪" }\r\n}\r\n',
  marked = (mark, data) => Buffer.concat([Buffer.from(mark), data]),
  samples = {
    'utf-8': Buffer.from(text),
    'utf-8-bom': marked([0xef, 0xbb, 0xbf], Buffer.from(text)),
    'utf-16le': marked([0xff, 0xfe], Buffer.from(text, 'utf16le')),
    'utf-16be': marked([0xfe, 0xff], Buffer.from(text, 'utf16le').swap16()),
  },
  latin1 = Buffer.from('{"main":{"text":"Ação §aé"}}', 'latin1'),
  png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const folder = async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-encoding-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
};
const put = async (dir, name, data) => {
  const file = path.join(dir, name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return file;
};

test('texto em UTF-8 e UTF-16 com marca decodifica sem a marca e volta aos mesmos bytes', () => {
  for (const [encoding, bytes] of Object.entries(samples)) {
    const decoded = decodeText(bytes);
    assert.deepEqual(decoded, { text, encoding, lossless: true });
    assert(encodeText(decoded.text, encoding).equals(bytes), encoding);
  }
  assert.deepEqual(decodeText(Buffer.alloc(0)), { text: '', encoding: 'utf-8', lossless: true });
});

test('o que não volta aos mesmos bytes nunca é tratado como texto gravável', () => {
  for (const bytes of [
    latin1,
    png,
    marked([0xff, 0xfe], Buffer.from('a')), // UTF-16 cortado no meio de um caractere
    marked([0xff, 0xfe], Buffer.from([0x00, 0xd8, 0x61, 0x00])), // surrogate sem par
    marked([0xfe, 0xff], Buffer.from([0xd8, 0x00, 0x00, 0x61])),
    Buffer.from([0xff, 0xfe, 0x00, 0x00, 0x61, 0x00, 0x00, 0x00]), // UTF-32
    Buffer.from([0x00, 0x00, 0xfe, 0xff, 0x00, 0x00, 0x00, 0x61]),
    marked([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf], Buffer.from('a')), // BOM duplicado
  ]) {
    const decoded = decodeText(bytes);
    assert.equal(decoded.lossless, false, bytes.toString('hex'));
    assert.equal(decoded.encoding, null);
    assert.equal(typeof decoded.text, 'string');
  }
});

test('a marca pertence ao arquivo: editor que a perde ou texto que a traz não mudam a codificação', () => {
  assert(encodeText(text, 'utf-8-bom').equals(samples['utf-8-bom']));
  assert(encodeText('﻿' + text, 'utf-8-bom').equals(samples['utf-8-bom']));
  assert(encodeText('﻿' + text, 'utf-8').equals(samples['utf-8']));
  assert(encodeText('﻿' + text, 'utf-16le').equals(samples['utf-16le']));
  assert(sameText('﻿abc', 'abc'));
  assert(!sameText('abc', 'abd'));
});

test('salvar preserva a codificação do arquivo e guarda a versão anterior no .bak', async t => {
  const dir = await folder(t);
  for (const [encoding, bytes] of Object.entries(samples)) {
    const file = await put(dir, encoding + '.json', bytes),
      edited = text.replace('Ação', 'Edição');
    assert.deepEqual(await atomicSave(file, edited, text), { written: true });
    assert((await fs.readFile(file)).equals(encodeText(edited, encoding)), encoding);
    assert((await fs.readFile(file + '.bak')).equals(bytes), encoding);
  }
});

test('texto igual ao do disco não grava nem troca o .bak', async t => {
  const dir = await folder(t);
  for (const [encoding, bytes] of Object.entries(samples)) {
    const file = await put(dir, encoding + '.json', bytes),
      old = new Date('2020-01-02T03:04:05Z');
    await fs.utimes(file, old, old);
    assert.deepEqual(await atomicSave(file, text, text), { written: false });
    assert.deepEqual(await atomicSave(file, text), { written: false });
    assert.equal((await fs.stat(file)).mtime.getTime(), old.getTime(), encoding);
    await assert.rejects(fs.stat(file + '.bak'), { code: 'ENOENT' });
  }
  const file = await put(dir, 'com_bak.json', 'um');
  await atomicSave(file, 'dois');
  await atomicSave(file, 'dois');
  assert.equal(await fs.readFile(file + '.bak', 'utf8'), 'um');
});

test('arquivo que não é texto recusa a gravação com ou sem versão esperada', async t => {
  const dir = await folder(t);
  for (const [name, bytes] of [
    ['latin1.json', latin1],
    ['binario.json', png],
  ]) {
    const file = await put(dir, name, bytes),
      decoded = decodeText(bytes).text;
    await assert.rejects(atomicSave(file, 'novo', decoded), /Exportar cópia/);
    await assert.rejects(atomicSave(file, 'novo'), /UTF-8/);
    await assert.rejects(atomicSave(file, decoded, decoded), /Exportar cópia/);
    assert((await fs.readFile(file)).equals(bytes));
    assert.deepEqual((await fs.readdir(dir)).filter(entry => entry.startsWith(name) && entry !== name), []);
  }
});

test('Exportar cópia grava UTF-8 sobre arquivo de texto e arquivo interno pode substituir conteúdo ilegível', async t => {
  const dir = await folder(t),
    copy = await put(dir, 'copia.json', samples['utf-16le']);
  await atomicSave(copy, text, undefined, { encoding: 'utf-8' });
  assert((await fs.readFile(copy)).equals(samples['utf-8']));
  const internal = await put(dir, 'biblioteca.json', latin1);
  await atomicSave(internal, '{}', undefined, { replaceUnreadable: true });
  assert.equal(await fs.readFile(internal, 'utf8'), '{}');
  assert((await fs.readFile(internal + '.bak')).equals(latin1));
});

test('conflito compara o texto: marca diferente não é conflito e mudança externa continua sendo', async t => {
  const dir = await folder(t),
    file = await put(dir, 'bom.json', samples['utf-8-bom']);
  await atomicSave(file, 'a', '﻿' + text);
  assert((await fs.readFile(file)).equals(encodeText('a', 'utf-8-bom')));
  await assert.rejects(atomicSave(file, 'b', 'outro'), /alterado/);
  const missing = path.join(dir, 'novo.json');
  await assert.rejects(atomicSave(missing, 'b', 'c'), /apagado ou movido/);
  await atomicSave(missing, 'b');
  assert.equal(await fs.readFile(missing, 'utf8'), 'b');
});

test('documento de arquivo que não volta aos mesmos bytes fica bloqueado até o disco mudar', () => {
  const d = new Document({ text: '{"namespace":"t"}', lossless: false });
  assert.equal(d.readOnly, true);
  assert.throws(() => d.setText('{}'), /Exportar cópia/);
  assert.throws(() => d.edit(['namespace'], 'u'), /Exportar cópia/);
  assert.equal(d.dirty, false);
  d.setText('{"namespace":"disco"}', { fromDisk: true });
  assert.equal(d.text, '{"namespace":"disco"}');
  d.saved = d.text;
  d.fileChanged({ lossless: true, readOnly: false });
  assert.equal(d.readOnly, false);
  d.edit(['namespace'], 'u');
  assert.equal(d.dirty, true);
  const reference = new Document({ text: '{}', readOnly: true });
  reference.fileChanged({ lossless: true, readOnly: false });
  assert.equal(reference.readOnly, true);
  assert.equal(new Document({ text: '{}' }).lossless, true);
});

test('gravação visual em arquivo travado pela codificação explica a trava, não a referência protegida', () => {
  const d = new Document({ name: 'latin.json', text: '{"namespace":"t"}', lossless: false });
  assert.throws(() => d.editMany([{ path: ['namespace'], value: 'u' }]), /Exportar cópia/);
  assert.equal(protectedTargetError(d).message.includes('referência protegida'), false);
  const reference = new Document({ name: 'ref.json', text: '{"namespace":"t"}', readOnly: true });
  assert.throws(() => reference.editMany([{ path: ['namespace'], value: 'u' }]), /referência protegida/);
});

test('exportar para pasta leva bytes do disco para abas limpas e só a edição para abas sujas', async t => {
  const dir = await folder(t),
    root = path.join(dir, 'pack'),
    out = path.join(dir, 'out');
  await fs.mkdir(out);
  const raw = { namespace: 'a', main: { type: 'label', text: 'é' } },
    mainText = JSON.stringify(raw),
    mainBytes = marked([0xff, 0xfe], Buffer.from(mainText, 'utf16le')),
    otherText = '{"namespace":"b","main":{"type":"label"}}',
    main = await put(root, 'ui/main.json', mainBytes),
    other = await put(root, 'ui/other.json', otherText),
    files = [
      { path: main, relative: 'ui/main.json', source: root, role: 'project' },
      { path: other, relative: 'ui/other.json', source: root, role: 'project' },
    ],
    clean = new Document({ path: main, name: 'main.json', text: mainText }),
    dirty = new Document({ path: other, name: 'other.json', text: otherText }),
    registry = new Registry();
  dirty.edit(['main', 'text'], 'só na aba');
  registry.set([clean.data, dirty.data]);
  const resources = {
    project: root,
    sources: new Map([[root, { id: root, root, role: 'project', files }]]),
    files,
    globals: {},
    documentSources: new WeakMap(),
    texturePath: () => null,
  };
  const plan = await folderExportPlan(clean, registry, resources, [clean, dirty]);
  assert.deepEqual(plan.changes, [{ path: other, text: dirty.text }]);
  assert.equal(plan.files.find(row => row.path === main).text, undefined);
  const result = await exportFolder({ sourceRoot: root, parent: out, ...plan });
  assert((await fs.readFile(path.join(result.path, 'ui/main.json'))).equals(mainBytes));
  assert.equal(await fs.readFile(path.join(result.path, 'ui/other.json'), 'utf8'), dirty.text);
  assert((await fs.readFile(main)).equals(mainBytes));

  clean.edit(['main', 'text'], 'mudou');
  const edited = await folderExportPlan(clean, registry, resources, [clean, dirty]);
  assert.equal(edited.files.find(row => row.path === main).text, clean.text);
  assert.equal(edited.changes.length, 2);
});
