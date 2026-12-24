const path = require('node:path');

// What a failed operation tells the person: what happened, with which file and what to do next.
// The code and the raw text of the system go to the technical log, never to the screen. A failure
// is kept in one sentence so the dictionary of the interface can translate it whole.
const leads = {
  open: 'Não foi possível abrir',
  import: 'Não foi possível abrir',
  save: 'Não salvo',
  export: 'Não exportado',
  other: 'Não concluído',
};
const reasons = {
  missing: {
    open: 'o arquivo ou a pasta não está mais neste caminho. Se foi movido ou renomeado, abra pelo novo local.',
    import: 'o arquivo não está mais neste caminho. Se foi movido ou renomeado, abra pelo novo local.',
    save: 'a pasta deste arquivo não existe mais. Use Salvar como e escolha outra pasta.',
    export: 'um arquivo do pack ou a pasta de destino não existe mais. Confira os dois e exporte de novo.',
    other: 'um arquivo necessário não está mais no lugar. Confira o caminho e tente de novo.',
  },
  denied: {
    open: 'falta permissão para ler este arquivo, ou outro programa está usando. Feche o outro programa e tente de novo.',
    import:
      'falta permissão para ler ou extrair este arquivo, ou outro programa está usando. Feche o outro programa e tente de novo.',
    save: 'outro programa está usando o arquivo, ou falta permissão para gravar nele. Feche o outro programa e salve de novo, ou use Exportar cópia.',
    export:
      'falta permissão para gravar neste destino, ou outro programa está usando. Escolha outra pasta e exporte de novo.',
    other:
      'falta permissão, ou outro programa está usando o arquivo. Feche o outro programa e tente de novo.',
  },
  full: {
    import: 'o disco está sem espaço para extrair o pacote. Libere espaço e abra de novo.',
    save: 'o disco está sem espaço. Libere espaço e salve de novo, ou use Salvar como em outro disco.',
    export: 'o disco de destino está sem espaço. Libere espaço ou escolha outra pasta e exporte de novo.',
    other: 'o disco está sem espaço. Libere espaço e tente de novo.',
  },
  readOnlyDisk: {
    save: 'este disco só permite leitura. Use Salvar como e escolha outro disco.',
    export: 'o disco de destino só permite leitura. Escolha outro disco e exporte de novo.',
    other: 'este disco só permite leitura. Escolha outro disco e tente de novo.',
  },
  tooLong: {
    open: 'o caminho do arquivo é longo demais. Mova o arquivo para uma pasta mais curta e abra de novo.',
    save: 'o caminho do arquivo é longo demais. Use Salvar como com um nome ou uma pasta mais curtos.',
    export: 'o caminho do destino é longo demais. Escolha uma pasta mais curta e exporte de novo.',
    other: 'o caminho é longo demais. Use uma pasta mais curta e tente de novo.',
  },
  isFolder: {
    open: 'este caminho é uma pasta, não um arquivo. Para abrir uma pasta, use Abrir pack.',
    save: 'já existe uma pasta com este nome. Use Salvar como com outro nome.',
    other: 'este caminho é uma pasta, não um arquivo. Confira o caminho e tente de novo.',
  },
  exists: {
    save: 'já existe um arquivo com este nome. Use Salvar como com outro nome.',
    export: 'já existe um arquivo com este nome no destino. Escolha outra pasta e exporte de novo.',
    other: 'já existe um arquivo com este nome. Use outro nome e tente de novo.',
  },
  tooMany: {
    other: 'o sistema atingiu o limite de arquivos abertos. Feche outros programas e tente de novo.',
  },
  device: {
    save: 'o disco não respondeu. Confira se ele continua conectado e salve de novo, ou use Salvar como em outro disco.',
    export: 'o disco não respondeu. Confira se ele continua conectado e exporte de novo.',
    other: 'o disco não respondeu. Confira se ele continua conectado e tente de novo.',
  },
  damaged: {
    other: 'este arquivo não é um ZIP válido ou está danificado. Gere o pacote de novo ou baixe outra cópia.',
  },
  network: {
    other: 'sem conexão com a internet, ou o servidor não respondeu. Confira a conexão e tente de novo.',
  },
  unexpected: {
    save: 'aconteceu um erro inesperado. O texto continua na aba. Tente de novo ou use Salvar como.',
    other: 'aconteceu um erro inesperado. Tente de novo. Se continuar, reinicie o aplicativo.',
  },
};
const reasonOfCode = {
  ENOENT: 'missing',
  ENOTDIR: 'missing',
  EACCES: 'denied',
  EPERM: 'denied',
  EBUSY: 'denied',
  ENOSPC: 'full',
  EDQUOT: 'full',
  EROFS: 'readOnlyDisk',
  ENAMETOOLONG: 'tooLong',
  EISDIR: 'isFolder',
  EEXIST: 'exists',
  EMFILE: 'tooMany',
  ENFILE: 'tooMany',
  EIO: 'device',
  ENXIO: 'device',
  ENODEV: 'device',
  UNKNOWN: 'device',
  ENOTFOUND: 'network',
  EAI_AGAIN: 'network',
  ECONNREFUSED: 'network',
  ECONNRESET: 'network',
  ETIMEDOUT: 'network',
  ENETUNREACH: 'network',
  EHOSTUNREACH: 'network',
};
const kindOfChannel = {
  open: 'open',
  openRecent: 'open',
  openRequested: 'open',
  read: 'open',
  inspectFile: 'open',
  index: 'open',
  diskState: 'open',
  image: 'open',
  imageSnapshot: 'open',
  imageHash: 'open',
  context: 'open',
  entityAsset: 'open',
  clickSound: 'open',
  folder: 'open',
  samples: 'open',
  choosePackFolder: 'open',
  vanillaBase: 'open',
  thirdPartyNotices: 'open',
  defaults: 'open',
  addSource: 'open',
  behaviorSource: 'open',
  archive: 'import',
  save: 'save',
  saveProjectText: 'save',
  saveProjectUi: 'save',
  createPack: 'save',
  saveTextureProject: 'save',
  registerUi: 'save',
  renderExport: 'save',
  derivedTexture: 'save',
  importImage: 'save',
  copyResources: 'save',
  library: 'save',
  exportZip: 'export',
  exportFolder: 'export',
  exportPreview: 'export',
};
// A message the app wrote itself is already meant for the person, even when it keeps the code of
// the failure. Only what comes straight from the system or from a bug has to be replaced.
function reasonOf(error) {
  const code = error?.code;
  if (code === 'EBADZIP') return 'damaged';
  // A number is the exit status of a program or a failure of the ZIP library when writing.
  if (typeof code === 'number') return 'unexpected';
  if (['AbortError', 'TimeoutError'].includes(error?.name) || /^fetch failed/.test(error?.message))
    return 'network';
  if (typeof code === 'string' && (error.syscall !== undefined || error.message?.startsWith(code + ':')))
    return reasonOfCode[code] || 'unexpected';
  if (typeof code === 'string' && code.startsWith('ERR_')) return 'unexpected';
  return error?.name === 'Error' ? null : 'unexpected';
}
const isRawFailure = error => reasonOf(error) !== null;
// A temporary name means nothing to the person: the file is the one it stands for.
const shownName = file =>
  file
    ? path
        .basename(String(file))
        .replace(/\.[0-9a-f-]{36}\.tmp$/i, '')
        .replace(/\.tmp$/i, '')
    : '';
function failureSentence(kind, reason) {
  const texts = reasons[reason];
  return leads[kind] + ': ' + (texts[kind] ?? texts.other);
}
function plainError(channel, error) {
  const reason = reasonOf(error);
  if (reason === null) return error.message;
  // In a copy or a rename it is the destination that refused, unless the source is what is missing.
  const name = shownName((error?.code !== 'ENOENT' && error?.dest) || error?.path);
  return failureSentence(kindOfChannel[channel] || 'other', reason) + (name ? ' · ' + name : '');
}
// One file of a partial index that did not read. The sentence is what the screen shows; the renderer decides
// between retrying and reporting by the code, never by the system's text.
function indexFailure(file, error) {
  return {
    path: file,
    error: plainError('index', error),
    ...(typeof error?.code === 'string' ? { code: error.code } : {}),
  };
}
// Every sentence the screen can show, for the dictionary check.
const allFailureSentences = () =>
  [
    ...new Set(
      Object.keys(leads).flatMap(kind => Object.keys(reasons).map(reason => failureSentence(kind, reason))),
    ),
  ].sort();
module.exports = { allFailureSentences, indexFailure, isRawFailure, plainError };
