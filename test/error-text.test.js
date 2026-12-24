// DADOS-22: o que a pessoa lê quando abrir, salvar ou exportar falha.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { allFailureSentences, isRawFailure, plainError } = require('../error-text.cjs');
const { TechnicalLog } = require('../technical-log.cjs');
const { extractArchive } = require('../archive.cjs');
const { atomicSave } = require('../io.cjs');

const system = (code, file, extra = {}) =>
  Object.assign(Error(`${code}: raw system text, open '${file}'`), {
    code,
    syscall: 'open',
    path: file,
    ...extra,
  });
const tmp = 'C:\\pack\\ui\\tela.json.8bb38f6c-da2c-43c2-a36a-d154d8995ec8.tmp';

test('erro do sistema vira frase com o que fazer, sem código nem temporário', () => {
  const message = plainError('save', system('ENOSPC', tmp));
  assert.equal(
    message,
    'Não salvo: o disco está sem espaço. Libere espaço e salve de novo, ou use Salvar como em outro disco. · tela.json',
  );
});

test('a mesma falha fala da ação que a pessoa estava fazendo', () => {
  const error = system('ENOENT', 'C:\\pack\\a.json');
  assert.match(plainError('read', error), /^Não foi possível abrir: o arquivo ou a pasta não está mais/);
  assert.match(plainError('vanillaBase', error), /^Não foi possível abrir: o arquivo ou a pasta não está mais/);
  assert.match(plainError('thirdPartyNotices', error), /^Não foi possível abrir: /);
  assert.match(plainError('save', error), /^Não salvo: a pasta deste arquivo não existe mais/);
  assert.match(plainError('saveTextureProject', error), /^Não salvo: a pasta deste arquivo não existe mais/);
  assert.match(plainError('saveProjectUi', error), /^Não salvo: a pasta deste arquivo não existe mais/);
  assert.match(plainError('createPack', error), /^Não salvo: /);
  assert.match(plainError('choosePackFolder', error), /^Não foi possível abrir: /);
  assert.match(plainError('exportFolder', error), /^Não exportado: um arquivo do pack/);
  assert.match(plainError('exportPreview', error), /^Não exportado: um arquivo do pack/);
  assert.match(plainError('archive', error), /^Não foi possível abrir: o arquivo não está mais/);
  assert.match(plainError('reindexProject', error), /^Não concluído: um arquivo necessário/);
  assert.match(plainError('imageSnapshot', error), /^Não foi possível abrir: o arquivo ou a pasta não está mais/);
  assert.match(plainError('imageHash', error), /^Não foi possível abrir: o arquivo ou a pasta não está mais/);
});

test('cada código conhecido tem texto próprio e nenhum deixa o texto cru passar', () => {
  for (const code of [
    'ENOENT',
    'ENOTDIR',
    'EACCES',
    'EPERM',
    'EBUSY',
    'ENOSPC',
    'EDQUOT',
    'EROFS',
    'ENAMETOOLONG',
    'EISDIR',
    'EEXIST',
    'EMFILE',
    'ENFILE',
    'EIO',
    'ENXIO',
    'ENODEV',
    'UNKNOWN',
    'ENOTFOUND',
    'ECONNRESET',
    'ETIMEDOUT',
    'EWHATEVER',
  ])
    for (const channel of ['read', 'save', 'exportZip', 'archive', 'outro']) {
      const message = plainError(channel, system(code, tmp));
      assert.doesNotMatch(message, /raw system text|\.tmp|E[A-Z]{3,}:/, code);
      assert.match(message, /^Não (salvo|exportado|concluído|foi possível abrir): /, code);
      assert.match(message, /\. · tela\.json$/, code);
    }
});

test('em cópia e renomeação o nome mostrado é o do destino, a não ser que a origem tenha sumido', () => {
  const copy = code =>
    Object.assign(Error(code + ": x, copyfile 'C:\\a\\origem.png' -> 'C:\\b\\destino.png'"), {
      code,
      syscall: 'copyfile',
      path: 'C:\\a\\origem.png',
      dest: 'C:\\b\\destino.png',
    });
  assert.match(plainError('importImage', copy('EEXIST')), / · destino\.png$/);
  assert.match(plainError('importImage', copy('ENOSPC')), / · destino\.png$/);
  assert.match(plainError('importImage', copy('ENOENT')), / · origem\.png$/);
});

test('mensagem escrita pelo aplicativo passa do jeito que está, mesmo com código', () => {
  const refusal = Object.assign(Error('Não salvo: o arquivo está marcado como somente leitura. · a.json'), {
    code: 'EPERM',
  });
  assert.equal(plainError('save', refusal), refusal.message);
  assert.equal(isRawFailure(refusal), false);
  const plain = Error('Abra um pack de projeto editável.');
  assert.equal(plainError('saveProjectText', plain), plain.message);
  assert.equal(isRawFailure(plain), false);
});

test('falha de ZIP, erro de programação e rede não mostram o texto em inglês', () => {
  const zip = Object.assign(Error('invalid zip data'), { code: 'EBADZIP', path: 'C:\\x\\ruim.mcpack' });
  assert.equal(
    plainError('archive', zip),
    'Não foi possível abrir: este arquivo não é um ZIP válido ou está danificado. Gere o pacote de novo ou baixe outra cópia. · ruim.mcpack',
  );
  assert.equal(isRawFailure(zip), true);
  for (const bug of [TypeError('x is not a function'), RangeError('Maximum call stack size exceeded')]) {
    assert.match(plainError('read', bug), /^Não foi possível abrir: aconteceu um erro inesperado/);
    assert.equal(isRawFailure(bug), true);
  }
  assert.match(plainError('save', TypeError('boom')), /O texto continua na aba/);
  // Código numérico é saída de programa ou falha ao gerar ZIP: não diz que o arquivo está danificado.
  const program = Object.assign(Error('Command failed: powershell -File x.ps1'), { code: 1 });
  assert.match(plainError('vanillaSound', program), /erro inesperado/);
  assert.equal(isRawFailure(program), true);
  const internal = Object.assign(Error('Worker terminated'), { code: 'ERR_WORKER_OUT_OF_MEMORY' });
  assert.match(plainError('archive', internal), /erro inesperado/);
  assert.match(plainError('paletteResource', TypeError('fetch failed')), /sem conexão com a internet/);
  const timeout = Object.assign(Error('The operation was aborted'), { name: 'TimeoutError' });
  assert.match(plainError('vanillaLibrary', timeout), /sem conexão com a internet/);
});

test('ZIP inválido chega do worker com o código e o nome do arquivo', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-erro-zip-'));
  try {
    const file = path.join(temp, 'naozip.mcpack');
    await fs.writeFile(file, 'isto nao e um zip');
    const failure = await extractArchive(file, path.join(temp, 'imports')).catch(error => error);
    assert.equal(failure.code, 'EBADZIP');
    assert.match(plainError('archive', failure), /não é um ZIP válido.*· naozip\.mcpack$/);
    const missing = await extractArchive(path.join(temp, 'sumiu.zip'), temp).catch(error => error);
    assert.equal(missing.code, 'ENOENT');
    assert.match(plainError('archive', missing), /^Não foi possível abrir: o arquivo não está mais.*· sumiu\.zip$/);
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
});

test('arquivo apagado não é descrito como alterado', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-erro-apagado-'));
  try {
    const file = path.join(temp, 'a.lang');
    const deleted = await atomicSave(file, 'novo', 'antigo').catch(error => error);
    assert.equal(deleted.code, 'EXTERNAL_CHANGE');
    assert.equal(deleted.disk.missing, true);
    assert.match(deleted.message, /^O arquivo foi apagado ou movido fora do editor/);
    assert.equal(plainError('saveProjectText', deleted), deleted.message);
    await fs.writeFile(file, 'outro');
    const changed = await atomicSave(file, 'novo', 'antigo').catch(error => error);
    assert.match(changed.message, /^O arquivo foi alterado fora do editor/);
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
});

test('toda frase tem tradução para o inglês, com o nome do arquivo no fim', async () => {
  globalThis.MutationObserver ??= class {
    observe() {}
  };
  globalThis.document ??= { body: {} };
  const { InterfaceLanguage } = await import('../src/i18n.js');
  const { failureText } = await import('../src/toast-area.js');
  const language = new InterfaceLanguage('en');
  const sentences = [
    ...allFailureSentences(),
    ...Object.values(failureText).map(reason => 'Não concluído: ' + reason),
    'Não foi possível abrir: este arquivo não está mais neste caminho. Se foi movido, abra pelo novo local. Para tirar da lista, use o ✕ da entrada.',
  ];
  assert(sentences.length > 40);
  for (const sentence of sentences) {
    const shown = language.t(sentence + ' · a.json');
    assert.match(shown, /^(Not saved|Not exported|Not completed|Could not open): .+\. · a\.json$/, sentence);
    assert.doesNotMatch(shown, /[ãçõé]|\b(arquivo|disco|pasta|caminho)\b/i, sentence);
  }
});

test('o registro técnico guarda código e texto, sem a pasta da pessoa, e não cresce sem limite', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-registro-'));
  try {
    const file = path.join(temp, 'logs', 'erros.log'),
      home = 'C:\\Perfis\\Alguem',
      log = new TechnicalLog(file, { home, limit: 600 }),
      error = system('ENOSPC', home + '\\Documents\\a.json');
    error.stack = 'Error: x\n    at c:/perfis/alguem/projeto/a.js:1:1';
    await log.write('save', error);
    const row = JSON.parse((await fs.readFile(file, 'utf8')).trim());
    assert.equal(row.area, 'save');
    assert.equal(row.code, 'ENOSPC');
    assert.equal(row.syscall, 'open');
    assert.match(row.message, /raw system text, open '~\\Documents\\a\.json'/);
    assert.doesNotMatch(row.message + row.stack, /alguem/i);
    for (let i = 0; i < 5; i++) await log.write('save', error);
    assert((await fs.stat(file)).size <= 600);
    assert((await fs.stat(file + '.1')).size <= 600);
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
});

test('falha ao gravar o registro não chega a quem pediu', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-registro-'));
  try {
    const blocked = path.join(temp, 'arquivo');
    await fs.writeFile(blocked, '');
    await new TechnicalLog(path.join(blocked, 'logs', 'erros.log')).write('save', Error('x'));
  } finally {
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
  }
});
