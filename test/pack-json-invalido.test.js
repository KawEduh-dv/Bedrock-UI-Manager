// JSON quebrado dentro do pack fica fora da indexação, mas nunca em silêncio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { packJsonIssue, parseUI } from '../src/model.js';
import { Resources } from '../src/resources.js';
import { uiRegistration } from '../src/native-audit.js';
import { InterfaceLanguage } from '../src/i18n.js';

const english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value);
const open = async (assets, root, role, texts) => {
  const previous = globalThis.window;
  globalThis.window = {
    studio: { index: async paths => paths.map(path => ({ path, text: texts[path] })) },
  };
  try {
    await assets.add({
      id: root,
      root,
      role,
      files: Object.keys(texts).map(path => ({ path, relative: path.slice(root.length + 1) })),
    });
  } finally {
    globalThis.window = previous;
  }
};

test('arquivo quebrado do pack entra na lista, com linha, coluna e caminho', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', {
    '/rp/ui/bom.json': '{"namespace":"bom","a":{"type":"panel"}}',
    '/rp/ui/quebrado.json': '{\n  "namespace": "z",\n',
  });
  assert.equal(assets.documents.length, 1);
  assert.deepEqual(
    assets.invalidFiles.map(({ relative, line, message }) => ({ relative, line, message })),
    [
      {
        relative: 'ui/quebrado.json',
        line: 3,
        message: 'JSON inválido na linha 3, coluna 1: ui/quebrado.json',
      },
    ],
  );
  assert.equal(assets.invalidFiles[0].path, '/rp/ui/quebrado.json');
  assert.equal(typeof assets.invalidFiles[0].offset, 'number');
});

test('pack importado e arquivo em ui/ com raiz que não é objeto também entram', async () => {
  const assets = new Resources();
  await open(assets, '/copia', 'archive', { '/copia/ui/lista.json': '[1, 2]' });
  assert.deepEqual(
    assets.invalidFiles.map(row => row.message),
    ['JSON inválido na linha 1, coluna 1: ui/lista.json'],
  );
});

test('fora de ui/ uma lista é válida, e .lang não é JSON', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', {
    '/rp/texts/languages.json': '["pt_BR"]',
    '/rp/texts/pt_BR.lang': 'isto nao e json',
    '/rp/textures/textures_list.json': '["textures/ui/a"]',
  });
  assert.deepEqual(assets.invalidFiles, []);
});

test('JSON com BOM e comentário é válido', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', { '/rp/ui/a.json': '﻿// nota\n{"namespace":"a"}' });
  assert.deepEqual(assets.invalidFiles, []);
});

test('texto que veio de outra codificação fica para o processo principal conferir', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', { '/rp/ui/utf16.json': '��{\0"\0' });
  assert.deepEqual(assets.invalidFiles, []);
});

test('base vanilla e fonte extra não entram na lista do pack', async () => {
  const assets = new Resources();
  await open(assets, '/vanilla', 'vanilla', { '/vanilla/ui/quebrado.json': '{' });
  await open(assets, '/extra', 'extra', { '/extra/ui/outro.json': '{' });
  await open(assets, '/rp', 'project', { '/rp/ui/a.json': '{"namespace":"a"}' });
  assert.deepEqual(assets.invalidFiles, []);
});

test('corrigir o arquivo tira ele da lista e devolve o documento à indexação', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', { '/rp/ui/a.json': '{ "namespace": "a", ' });
  assert.equal(assets.invalidFiles.length, 1);
  assets.updateTexts([{ path: '/rp/ui/a.json', text: '{"namespace":"a"}' }]);
  assert.deepEqual(assets.invalidFiles, []);
  assert.equal(assets.documents.length, 1);
});

test('a lista segue a ordem dos caminhos, para o aviso sair sempre igual', async () => {
  const assets = new Resources();
  await open(assets, '/rp', 'project', { '/rp/ui/z.json': '{', '/rp/ui/a.json': '{' });
  assert.deepEqual(
    assets.invalidFiles.map(row => row.relative),
    ['ui/a.json', 'ui/z.json'],
  );
});

test('exportação e índice concordam sobre o que é JSON inválido', () => {
  for (const [relative, text, expected] of [
    ['ui/a.json', '[1]', true],
    ['ui/a.json', '{', true],
    ['texts/languages.json', '[1]', false],
    ['texts/languages.json', '[', true],
    ['ui/a.json', '{"namespace":"a"}', false],
  ])
    assert.equal(!!packJsonIssue(relative, parseUI(text)), expected, relative + ' ' + text);
});

test('arquivo quebrado não aparece como UI a registrar', () => {
  const files = [
      { path: 'a', relative: 'ui/a.json' },
      { path: 'b', relative: 'ui/b.json' },
    ],
    rows = [
      { path: 'a', text: '{"namespace":"a"}' },
      { path: 'b', text: '{ "namespace": "b", ' },
    ];
  assert.deepEqual(
    uiRegistration(files, rows).missing.map(file => file.relative),
    ['ui/a.json'],
  );
});

test('aviso de indexação tem versão em inglês, com e sem arquivo quebrado', () => {
  assert.equal(english('Pack aberto: RP · 2 arquivos.'), 'Pack opened: RP · 2 files.');
  assert.equal(
    english(
      'Pack aberto: RP · 7 arquivos. Para começar, abra ui/a.json. Arquivos com JSON inválido ficaram de fora: ui/a.json, ui/b.json, ui/c.json e mais 2.',
    ),
    'Pack opened: RP · 7 files. To start, open ui/a.json. Files with invalid JSON were left out: ui/a.json, ui/b.json, ui/c.json and 2 more.',
  );
});
