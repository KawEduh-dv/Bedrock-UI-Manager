// TEX-16: o que deu errado com uma imagem vira frase para a pessoa, e os Diagnósticos mostram.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Document } from '../src/model.js';
import { Resources } from '../src/resources.js';
import { textureIssues } from '../src/texture-diagnostics.js';
import { imageFailure, readErrorCode, readableError, undecodedImage } from '../src/texture-failure.js';

const where = { name: 'textures/ui/logo', file: 'C:/pack/textures/ui/logo.png' };
const technical = /ENOENT|EBUSY|cannot be decoded|TGA truncado|Pixels TGA|no such file/;

test('cada erro de leitura vira uma frase com o que fazer', () => {
  const cases = [
    [Error('ENOENT: no such file or directory, open logo.png'), /não encontrado no disco/, /Recarregar recursos/],
    [Error('EBUSY: resource busy or locked'), /em uso por outro programa/, /Feche esse programa/],
    [Error('The source image cannot be decoded.'), /corrompido ou não é uma imagem/, /salve de novo em PNG ou TGA/],
    [undecodedImage, /corrompido ou não é uma imagem/, /salve de novo/],
    [Error('TGA truncado.'), /corrompido ou não é uma imagem/, /salve de novo/],
    [Error('Pixels TGA truncados.'), /corrompido ou não é uma imagem/, /salve de novo/],
    [Error('Dimensões ou profundidade TGA inválidas.'), /corrompido ou não é uma imagem/, /salve de novo/],
    [Error('Tipo TGA não suportado (use true-color ou grayscale, sem interleave).'), /formato que a prévia não lê/, /24 ou 32 bits/],
    [Error('Imagem maior que 32 MB.'), /limite de 32 MB/, /Reduza o arquivo/],
    [Error('EIO: i/o error, read'), /não abriu/, /Recarregar recursos/],
  ];
  for (const [error, what, action] of cases) {
    const text = imageFailure(error, where);
    assert.match(text, what, text);
    assert.match(text, action, text);
    assert.match(text, /textures\/ui\/logo/, 'a frase diz qual imagem');
    assert.doesNotMatch(text, technical);
    assert.doesNotMatch(text, /EIO/);
  }
});

test('mensagem já escrita para a tela passa como está', () => {
  const error = Object.assign(Error('O arquivo desta imagem está em uso por outro programa.'), { friendly: true });
  assert.equal(imageFailure(error, where), error.message);
});

test('erro de arquivo de qualquer ação vira frase, e texto do app fica como está', () => {
  assert.match(readableError(Error('ENOENT: no such file or directory, lstat a.json')), /não encontrado no disco/);
  assert.match(readableError(Error('EEXIST: file already exists, copyfile a b')), /Já existe um arquivo/);
  assert.match(readableError(Error('EBUSY: resource busy or locked, open a')), /em uso por outro programa/);
  assert.match(readableError(Error('EACCES: permission denied, open a')), /sem permissão/);
  assert.match(readableError(undecodedImage), /corrompido ou não é uma imagem/);
  for (const text of ['Selecione um controle primeiro.', 'JSON inválido: corrija antes de salvar.', 'TGA truncado.'])
    assert.equal(readableError(Error(text)), text);
});

test('o código do erro continua legível depois de passar pelo IPC', () => {
  assert.equal(readErrorCode(Error('EBUSY: resource busy')), 'EBUSY');
  assert.equal(readErrorCode({ code: 'ENOENT' }), 'ENOENT');
  assert.equal(readErrorCode(Error('falhou')), undefined);
});

function scene(document, ...rows) {
  return {
    items: rows.map(([name, texture, editable = true]) => ({
      name,
      editable,
      path: ['main', 'controls', 0, name],
      value: { type: 'image', texture },
    })),
    warnings: [],
  };
}
function assets(files = [], texts = []) {
  const r = new Resources();
  r.sources.set('pack', {
    id: 'pack',
    root: '/pack',
    role: 'project',
    texts: texts.map(([relative, text]) => ({ path: '/pack/' + relative, text })),
    files: files.map(relative => ({
      path: '/pack/' + relative,
      relative,
      image: /\.(png|jpe?g|tga)$/i.test(relative),
      role: 'project',
    })),
  });
  r.rebuild();
  return r;
}
const page = new Document({
  text: '{\n  "namespace": "a",\n  "main": { "controls": [ { "alvo": { "type": "image",\n    "texture": "textures/ui/k" } } ] }\n}',
  name: 'a.json',
});
const list = (r, ...rows) => textureIssues(page, scene(page, ...rows), r);

test('imagem corrompida é erro, aponta a linha e aparece uma vez por textura', () => {
  const r = assets(['textures/ui/k.png']);
  r.imageStatus.set('textures/ui/k', { state: 'error', reference: 'textures/ui/k', reason: 'O arquivo está corrompido.' });
  const rows = list(r, ['alvo', 'textures/ui/k'], ['outro', 'textures/ui/k.png'], ['terceiro', './textures/ui/K']);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].severity, 'error');
  assert.equal(rows[0].code, 'texture.unreadable');
  assert.equal(rows[0].message, 'O arquivo está corrompido.');
  assert.equal(rows[0].line, 4);
  assert.deepEqual(rows[0].path, ['main', 'controls', 0, 'alvo', 'texture']);
});

// REV-texturas-10: esta lista roda a cada aviso de imagem, e o texto pode ter centenas de quilobytes.
test('muitas imagens com problema custam uma só passada pelo texto', () => {
  const names = Array.from({ length: 50 }, (_, i) => 'imagem' + i),
    text = names.map(name => '  "' + name + '": 1,').join('\n'),
    r = assets([]);
  for (const name of names) r.imageStatus.set('textures/' + name, { state: 'error', reason: name + ' quebrada' });
  let reads = 0;
  const document = {
      get text() {
        reads++;
        return text;
      },
      offset: path => text.indexOf('"' + path.at(-2) + '"'),
    },
    rows = textureIssues(document, scene(document, ...names.map(name => [name, 'textures/' + name])), r);
  assert.equal(rows.length, 50);
  assert.equal(reads, 1, 'leu o texto inteiro uma vez por linha do painel');
  assert.deepEqual([rows[0].line, rows[0].column], [1, 3]);
  assert.deepEqual([rows[49].line, rows[49].column], [50, 3]);
  // Sem problema nenhum, o texto nem é lido.
  reads = 0;
  textureIssues(document, scene(document, ['ok', '#dinamica']), r);
  assert.equal(reads, 0);
});

test('a posição fica certa no começo do texto, depois da última linha e sem achar o controle', () => {
  const r = assets([]),
    text = 'a\n\nbc',
    at = offset => {
      r.imageStatus.set('textures/k', { state: 'error', reason: 'Quebrada.' });
      const document = { text, offset: () => offset },
        [row] = textureIssues(document, scene(document, ['k', 'textures/k']), r);
      return [row.line, row.column];
    };
  assert.deepEqual(at(0), [1, 1]);
  assert.deepEqual(at(1), [1, 2]);
  assert.deepEqual(at(2), [2, 1]);
  assert.deepEqual(at(3), [3, 1]);
  assert.deepEqual(at(5), [3, 3]);
  assert.deepEqual(at(undefined), [1, 1]);
});

test('controle de outro documento aparece sem apontar para este texto', () => {
  const r = assets(['textures/ui/k.png']);
  r.imageStatus.set('textures/ui/k', { state: 'error', reason: 'Corrompido.' });
  const [row] = list(r, ['herdado', 'textures/ui/k', false]);
  assert.deepEqual(row.path, []);
  assert.equal(row.offset, 0);
  assert.equal(row.line, undefined);
});

test('arquivo travado só avisa depois da paciência, e com imagem boa diz que ela é antiga', () => {
  const r = assets(['textures/ui/k.png']),
    reason = 'O arquivo está em uso.';
  r.imageStatus.set('textures/ui/k', { state: 'ready', retrying: true, stale: false, reason });
  assert.deepEqual(list(r, ['alvo', 'textures/ui/k']), []);
  r.imageStatus.set('textures/ui/k', { state: 'ready', retrying: true, stale: true, reason });
  let [row] = list(r, ['alvo', 'textures/ui/k']);
  assert.equal(row.severity, 'warning');
  assert.match(row.message, /última versão boa/);
  r.imageStatus.set('textures/ui/k', { state: 'error', retrying: true, reason });
  [row] = list(r, ['alvo', 'textures/ui/k']);
  assert.equal(row.severity, 'warning');
  assert.match(row.message, /não pôde ser lida/);
  r.imageStatus.set('textures/ui/k', { state: 'loading', retrying: true, reason });
  assert.deepEqual(list(r, ['alvo', 'textures/ui/k']), []);
});

test('caminho fora das fontes repete a mensagem da análise do texto, para não sair em dobro', () => {
  const r = assets([]);
  r.imageStatus.set('textures/ui/k', { state: 'missing', reason: 'Caminho não encontrado.' });
  assert.equal(list(r, ['alvo', 'textures/ui/k'])[0].message, 'Textura não encontrada nas fontes de recursos: textures/ui/k');
});

test('arquivo que está no índice e sumiu do disco mostra o motivo da leitura', () => {
  const r = assets(['textures/ui/k.png']);
  r.imageStatus.set('textures/ui/k', { state: 'missing', reason: 'O arquivo da imagem não existe mais.' });
  assert.equal(list(r, ['alvo', 'textures/ui/k'])[0].message, 'O arquivo da imagem não existe mais.');
});

test('textura atrás de um link ignorado explica o motivo', () => {
  const r = assets([]);
  r.sources.get('pack').links = [{ relative: 'textures/ligada', kind: 'folder', target: 'C:/fora' }];
  r.imageStatus.set('textures/ligada/junc', { state: 'missing', reason: 'x' });
  const rows = list(r, ['alvo', 'textures/ligada/junc']);
  assert.equal(rows.length, 2);
  assert.match(rows[1].message, /fica em textures\/ligada, que é um link para outra pasta/);
  assert.equal(r.linkFor('textures/ligadas/outra'), null, 'só a própria pasta do link conta');
});

test('sidecar com JSON quebrado avisa, e sidecar bom não', () => {
  const r = assets(
    ['textures/ui/k.png', 'textures/ui/k.json', 'textures/ui/j.png', 'textures/ui/j.json'],
    [
      ['textures/ui/k.json', '{ "nineslice_size": 4, '],
      ['textures/ui/j.json', '{ "nineslice_size": 4 }'],
    ],
  );
  const rows = list(r, ['alvo', 'textures/ui/k'], ['outro', 'textures/ui/j']);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].code, 'texture.sidecar');
  assert.match(rows[0].message, /erro de JSON/);
  assert.match(rows[0].message, /\/pack\/textures\/ui\/k\.json/);
  assert.deepEqual(r.textureMetadata('textures/ui/k'), {});
  assert.equal(r.textureMetadata('textures/ui/j').nineslice_size, 4);
});

test('nome com duas extensões na mesma fonte avisa qual a prévia abre', () => {
  const r = assets(['textures/ui/k.tga', 'textures/ui/k.png']);
  const [row] = list(r, ['alvo', 'textures/ui/k']);
  assert.equal(row.severity, 'warning');
  assert.equal(row.code, 'compatibility.texture-extensions');
  assert.match(row.message, /k\.png, k\.tga/);
  assert.match(row.message, /A prévia abre k\.png/);
  const [spelled] = list(r, ['alvo', 'textures/ui/k.tga']);
  assert.match(spelled.message, /A prévia abre k\.tga/);
});

test('textura dinâmica e controle sem textura não geram linha', () => {
  const r = assets([]);
  assert.deepEqual(list(r, ['a', '#textura'], ['b', '$icone'], ['c', ''], ['d', undefined]), []);
});
