// Cada frase nova sobre imagens e links tem tradução. A frase nasce em um módulo e o inglês em
// outro, então só este teste percebe quando uma muda e a outra não.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InterfaceLanguage } from '../src/i18n.js';
import { Document } from '../src/model.js';
import { linkNote } from '../src/resource-links.js';
import { Resources, sourcePrecedence } from '../src/resources.js';
import { textureIssues } from '../src/texture-diagnostics.js';
import { imageFailure, readableError, undecodedImage } from '../src/texture-failure.js';

const english = text => InterfaceLanguage.prototype.t.call({ locale: 'en' }, text);
const portuguese = /\b(não|arquivo|imagem|textura|pasta|prévia|salve|corrompido|Confira)\b/i;
const where = { name: 'textures/ui/logo', file: 'C:/pack/textures/ui/logo.png' };

function translated(text) {
  const result = english(text);
  assert.notEqual(result, text, 'sem tradução: ' + text);
  assert.doesNotMatch(result, portuguese, result);
  // Nos Diagnósticos a frase vem depois do símbolo e da posição.
  assert.doesNotMatch(english('● 3:14  ' + text), portuguese, 'com prefixo: ' + text);
}

test('toda falha de imagem sai em inglês', () => {
  for (const error of [
    Error('ENOENT: no such file'),
    Error('EBUSY: resource busy'),
    undecodedImage,
    Error('Tipo TGA não suportado (use true-color ou grayscale, sem interleave).'),
    Error('Imagem maior que 32 MB.'),
    Error('EIO: i/o error'),
  ])
    translated(imageFailure(error, where));
});

test('todo erro de arquivo de uma ação sai em inglês', () => {
  // Estas vão para o aviso rápido, sem símbolo e posição na frente.
  for (const error of [Error('ENOENT: a'), Error('EEXIST: a'), Error('EBUSY: a'), undecodedImage]) {
    const text = readableError(error);
    assert.notEqual(english(text), text, 'sem tradução: ' + text);
    assert.doesNotMatch(english(text), portuguese);
  }
});

test('toda linha de Diagnósticos sobre textura sai em inglês', () => {
  const r = new Resources();
  r.sources.set('pack', {
    id: 'pack',
    root: '/pack',
    role: 'project',
    links: [{ relative: 'textures/ligada', kind: 'folder', target: '/fora' }],
    texts: [{ path: '/pack/textures/ui/nove.json', text: '{ "nineslice_size": 4, ' }],
    files: [
      ...['textures/ui/nove.png', 'textures/ui/k.png', 'textures/ui/k.tga', 'textures/ui/t.png'].map(relative => ({
        path: '/pack/' + relative,
        relative,
        image: true,
        role: 'project',
      })),
      { path: '/pack/textures/ui/nove.json', relative: 'textures/ui/nove.json', image: false, role: 'project' },
    ],
  });
  r.rebuild();
  const reason = 'O arquivo está em uso por outro programa ou sem permissão de leitura. A leitura será repetida sozinha.';
  r.imageStatus.set('textures/ui/t', { state: 'ready', retrying: true, stale: true, reason });
  r.imageStatus.set('textures/ligada/junc', { state: 'missing', reason: 'x' });
  const document = new Document({ text: '{"namespace":"a"}', name: 'a.json' }),
    rows = ['textures/ui/nove', 'textures/ui/k', 'textures/ui/t', 'textures/ligada/junc'].map(texture => ({
      name: texture,
      editable: false,
      path: [],
      value: { type: 'image', texture },
    })),
    messages = textureIssues(document, { items: rows, warnings: [] }, r)
      .map(issue => issue.message)
      // Esta já existia e só tem o começo traduzido, sem os sinais da posição.
      .filter(text => !text.startsWith('Textura não encontrada'));
  assert.equal(messages.length, 4, messages.join('\n'));
  for (const message of messages) translated(message);
  r.imageStatus.set('textures/ui/t', { state: 'error', retrying: true, reason });
  const [locked] = textureIssues(document, { items: [rows[2]], warnings: [] }, r);
  translated(locked.message);
});

test('todo aviso de link sai em inglês', () => {
  for (const kind of ['folder', 'inside', 'loop', 'file', 'broken'])
    translated(linkNote({ kind, relative: 'textures/ligada', target: 'C:/fora' }));
  assert.equal(
    english('Links não lidos: textures/a, textures/b. Veja em Recursos.'),
    'Unread links: textures/a, textures/b. See Resources.',
  );
  assert.equal(
    english('Links não lidos: textures/a e mais 2. Veja em Recursos.'),
    'Unread links: textures/a and 2 more. See Resources.',
  );
  assert.equal(english('Links não lidos · 3'), 'Unread links · 3');
  assert.equal(english('Adicionar esta pasta'), 'Add this folder');
});

// REV-texturas-11: frases do processo principal, que chegam à tela como foram escritas.
test('toda recusa de imagem, link e programa sai em inglês', () => {
  for (const text of [
    'Já existe um arquivo em textures/ui/a.png. Escolha outro nome: a importação não substitui imagens.',
    'Este rascunho foi salvo como cópia em textures/ui/a e é diferente deste arquivo.',
    'Use um caminho dentro de textures/, como textures/ui/minha_imagem.png.',
    'Este link não está mais disponível. Abra o pack de novo.',
    'Escolha o executável .exe do editor.',
    'O arquivo não é um executável Windows.',
  ])
    assert.notEqual(english(text), text, 'sem tradução: ' + text);
});

test('a frase da janela Recursos sai em inglês', () => {
  assert.match(english(sourcePrecedence()), /^Vanilla base → extra folders → open pack\./);
});
