// Perfil de recursos (resource-sources.json). Um arquivo danificado por queda de energia ou
// edição manual não pode impedir o aplicativo de abrir, nem sumir com as pastas em silêncio.
const fs = require('node:fs/promises');
const path = require('node:path');
const { atomicSave } = require('./io.cjs');
const { decodeText } = require('./text-encoding.cjs');
const { isRawFailure, plainError } = require('./error-text.cjs');

const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const isPath = value => typeof value === 'string' && value.trim() !== '';

// Mantém o que é válido, inclusive campos que esta versão não conhece, e conta o que precisou sair.
function normalizeResourceSettings(value) {
  if (!isObject(value)) return { settings: { sources: [] }, damaged: true };
  const settings = { ...value };
  let damaged = false;
  const stored = value.sources ?? [];
  if (!Array.isArray(stored)) damaged = true;
  settings.sources = (Array.isArray(stored) ? stored : []).filter(source => {
    const valid =
      isObject(source) &&
      isPath(source.root) &&
      (source.mount === undefined || typeof source.mount === 'string');
    if (!valid) damaged = true;
    return valid;
  });
  for (const key of ['vanillaPath', 'vanillaId'])
    if (settings[key] !== undefined && !isPath(settings[key])) {
      delete settings[key];
      damaged = true;
    }
  return { settings, damaged };
}

async function readSettingsFile(file) {
  let text;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { missing: true, settings: { sources: [] }, damaged: false };
    return { settings: { sources: [] }, damaged: true };
  }
  try {
    return normalizeResourceSettings(JSON.parse(text.replace(/^﻿/, '')));
  } catch {
    return { settings: { sources: [] }, damaged: true };
  }
}

// O .bak é a versão anterior guardada por atomicSave. Sem ele, o arquivo danificado é preservado
// ao lado para a pessoa poder recuperar as pastas, porque o próximo salvamento o substituiria.
async function loadResourceSettings(file) {
  const current = await readSettingsFile(file);
  if (!current.damaged) return { settings: current.settings, warning: null };
  const damagedCopy = file + '.danificado';
  await fs.copyFile(file, damagedCopy).catch(() => {});
  const backup = await readSettingsFile(file + '.bak');
  if (!backup.missing && !backup.damaged) {
    await fs.copyFile(file + '.bak', file).catch(() => {});
    return {
      settings: backup.settings,
      warning:
        'O arquivo com as pastas de recursos salvas estava danificado. A última cópia boa foi restaurada. Confira a lista em Recursos.',
    };
  }
  await saveResourceSettings(file, current.settings).catch(() => {});
  return {
    settings: current.settings,
    warning:
      'O arquivo com as pastas de recursos salvas estava danificado, e parte da lista se perdeu. Adicione de novo em Recursos as pastas que faltarem. O arquivo original foi guardado em: ' +
      damagedCopy,
  };
}

async function saveResourceSettings(file, settings) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  // O arquivo é do aplicativo, e ele só lê UTF-8: um perfil danificado precisa ser substituído.
  await atomicSave(file, JSON.stringify(settings, null, 2), undefined, {
    encoding: 'utf-8',
    replaceUnreadable: true,
  });
}

// Pasta salva que não abriu. Quase sempre é disco externo desconectado ou pasta movida, e o texto do sistema
// não diz isso para a pessoa.
function sourceProblem(root, error) {
  if (['ENOENT', 'ENOTDIR'].includes(error.code))
    return (
      'Uma pasta de recursos salva não foi encontrada. Se ela fica em um disco externo, conecte o disco e abra o aplicativo de novo. Se não usa mais, remova em Recursos. Pasta: ' +
      root
    );
  return isRawFailure(error)
    ? plainError('defaults', error)
    : 'Não foi possível ler a pasta de recursos ' + root + ': ' + error.message;
}

// Biblioteca de layouts (editor-library.json). As telas usam estas listas sem conferir: com outra forma, a
// janela de layouts nem abria. Campos que esta versão não conhece continuam no arquivo.
function normalizeEditorLibrary(value) {
  const library = isObject(value) ? { ...value } : {};
  for (const key of ['presets', 'templates'])
    library[key] = Array.isArray(library[key]) ? library[key].filter(isObject) : [];
  if (Array.isArray(library.inventories)) library.inventories = library.inventories.filter(isObject);
  else delete library.inventories;
  return library;
}

async function loadEditorLibrary(file) {
  try {
    return normalizeEditorLibrary(
      JSON.parse(decodeText(await fs.readFile(file)).text.replace(/^\uFEFF/, '')),
    );
  } catch {
    return normalizeEditorLibrary(null);
  }
}

// atomicSave mant\u00E9m a codifica\u00E7\u00E3o do arquivo que est\u00E1 no disco. Este arquivo \u00E9 do aplicativo e sai sempre em
// UTF-8: uma biblioteca antiga em UTF-16 n\u00E3o pode continuar assim e sumir com o que foi salvo.
async function saveEditorLibrary(file, library) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await atomicSave(file, JSON.stringify(library, null, 2), undefined, {
    encoding: 'utf-8',
    replaceUnreadable: true,
  });
}

module.exports = {
  loadEditorLibrary,
  loadResourceSettings,
  normalizeEditorLibrary,
  normalizeResourceSettings,
  saveEditorLibrary,
  saveResourceSettings,
  sourceProblem,
};
