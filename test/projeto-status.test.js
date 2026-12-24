// O que o aplicativo diz da pasta aberta e como as abas de vários packs aparecem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InterfaceLanguage } from '../src/i18n.js';
import { firstUiFile, packStatus, tabCaptions } from '../src/project-status.js';

const file = relative => ({ path: 'C:/pack/' + relative, relative }),
  english = value => InterfaceLanguage.prototype.t.call({ locale: 'en-US' }, value),
  folder = (...relatives) => ({ label: 'RP', files: relatives.map(file) });

test('aba só ganha o nome do pack quando o nome do arquivo se repete', () => {
  const label = id => id.toUpperCase();
  assert.deepEqual(
    tabCaptions(
      [
        { name: 'tela.json', contextProject: 'a' },
        { name: 'tela.json', contextProject: 'b' },
        { name: 'bem_vindo.json', contextProject: null },
        { name: 'outra.json', contextProject: 'a' },
      ],
      label,
    ),
    ['tela.json · A', 'tela.json · B', 'bem_vindo.json', 'outra.json'],
  );
});

test('nome repetido no mesmo pack continua só com o nome', () => {
  assert.deepEqual(
    tabCaptions(
      [
        { name: 'sem_titulo.json', contextProject: 'a' },
        { name: 'sem_titulo.json', contextProject: 'a' },
      ],
      () => 'x',
    ),
    ['sem_titulo.json', 'sem_titulo.json'],
  );
});

test('nome repetido sem pack continua só com o nome', () => {
  assert.deepEqual(
    tabCaptions(
      [
        { name: 'sem_titulo.json', contextProject: null },
        { name: 'sem_titulo.json', contextProject: undefined },
      ],
      () => 'x',
    ),
    ['sem_titulo.json', 'sem_titulo.json'],
  );
});

test('primeira UI vem do catálogo, na ordem dele', () => {
  const files = [file('ui/_ui_defs.json'), file('ui/a.json'), file('ui/z.json')],
    source = {
      files,
      texts: [{ path: files[0].path, text: '{ // lista\n "ui_defs": ["ui/nao_existe.json", "ui/z.json"] }' }],
    };
  assert.equal(firstUiFile(source).relative, 'ui/z.json');
});

test('sem catálogo vale a primeira UI da pasta ui/, sem contar arquivos de apoio', () => {
  const source = {
    files: [file('ui/_global_variables.json'), file('ui/_ui_defs.json'), file('ui/b.json'), file('ui/a.json')],
  };
  assert.equal(firstUiFile(source).relative, 'ui/a.json');
});

test('pack sem UI não sugere nada', () => {
  assert.equal(firstUiFile({ files: [file('manifest.json'), file('textures/ui/a.png')] }), undefined);
  assert.equal(firstUiFile({}), undefined);
});

test('pasta sem arquivo de pack diz que nada mudou e o que escolher', () => {
  const status = packStatus(folder());
  assert.equal(status.kind, 'empty');
  assert.match(status.message, /vazia/);
  assert.match(status.message, /nada mudou/);
  assert.match(status.message, /manifest\.json/);
  assert.match(status.message, /Novo pack/);
});

test('pasta só com imagens soltas diz o que falta', () => {
  const status = packStatus(folder('fotos/praia.png'));
  assert.equal(status.kind, 'warning');
  assert.match(status.message, /faltam manifest\.json, ui\/ e textures\//);
});

test('falta só o manifest: dá para editar, e a exportação cria um', () => {
  for (const [files, text] of [
    [['ui/a.json', 'textures/ui/a.png'], 'ui/ e textures/'],
    [['ui/a.json'], 'ui/,'],
    [['textures/ui/a.png'], 'textures/,'],
  ]) {
    const status = packStatus(folder(...files));
    assert.equal(status.kind, 'warning');
    assert(status.message.includes('Esta pasta tem ' + text), status.message);
    assert.match(status.message, /a exportação cria um manifest novo/);
  }
});

test('pasta com packs dentro aponta quais abrir, sem repetir pack dentro de pack', () => {
  const status = packStatus(
    folder('pack_um/manifest.json', 'pack_dois/manifest.json', 'pack_dois/sub/manifest.json', 'leia.json'),
  );
  assert.match(status.message, /tem packs dentro: pack_dois, pack_um\./);
  assert.doesNotMatch(status.message, /sub/);
  const many = packStatus(folder(...['a', 'b', 'c', 'd', 'e'].map(name => name + '/manifest.json')));
  assert.match(many.message, /a, b, c e mais 2\./);
});

test('abrir a pasta ui/ de um pack aponta a pasta de cima', () => {
  const status = packStatus({ ...folder('ui/a.json'), mount: 'ui' });
  assert.equal(status.kind, 'warning');
  assert.match(status.message, /só a pasta ui\/ de um pack/);
  assert.match(status.message, /pasta acima dela/);
});

test('manifest inválido é citado com linha e coluna', () => {
  const invalid = [{ relative: 'manifest.json', message: 'JSON inválido na linha 3, coluna 4: manifest.json' }],
    status = packStatus(folder('manifest.json', 'ui/a.json'), invalid);
  assert.equal(status.kind, 'warning');
  assert.match(status.message, /linha 3, coluna 4: manifest\.json/);
});

test('manifest de Behavior Pack manda abrir o RP', () => {
  const source = folder('manifest.json', 'scripts/a.json');
  source.texts = [{ path: source.files[0].path, text: '{"modules":[{"type":"data"}]}' }];
  const status = packStatus(source);
  assert.equal(status.kind, 'warning');
  assert.match(status.message, /Resource Pack \(RP\)/);
});

test('pack certo conta só os arquivos dele e sugere a primeira UI', () => {
  const status = packStatus(folder('manifest.json', 'ui/a.json', 'textures/ui/a.png'));
  assert.equal(status.kind, 'ok');
  assert.equal(status.message, 'Pack aberto: RP · 3 arquivos. Para começar, abra ui/a.json.');
});

test('pack sem UI diz como começar', () => {
  const status = packStatus(folder('manifest.json', 'textures/ui/a.png'));
  assert.equal(status.kind, 'ok');
  assert.match(status.message, /Ainda não há UI neste pack/);
});

test('todos os avisos de pasta têm versão em inglês', () => {
  const texts = [
    packStatus(folder()),
    packStatus(folder('fotos/praia.png')),
    packStatus(folder('ui/a.json', 'textures/ui/a.png')),
    packStatus(folder('ui/a.json')),
    packStatus(folder('a/manifest.json', 'b/manifest.json')),
    packStatus(folder(...['a', 'b', 'c', 'd'].map(name => name + '/manifest.json'))),
    packStatus({ ...folder('ui/a.json'), mount: 'ui' }),
    packStatus(folder('manifest.json', 'ui/a.json'), [
      { relative: 'manifest.json', message: 'JSON inválido na linha 3, coluna 4: manifest.json' },
    ]),
    packStatus(folder('manifest.json', 'ui/a.json')),
    packStatus(folder('manifest.json')),
  ].map(row => english(row.message));
  const source = folder('manifest.json');
  source.texts = [{ path: source.files[0].path, text: '{"modules":[{"type":"data"}]}' }];
  texts.push(english(packStatus(source).message));
  for (const text of texts)
    assert.doesNotMatch(text, /\b(?:pasta|arquivos|falta|abra|Esta|tem|neste)\b/i, text);
});
