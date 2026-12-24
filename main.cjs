const { app, BrowserWindow, ipcMain, dialog, protocol, session, shell } = require('electron');
const {
  appEntry,
  applyPermissionPolicy,
  guardIpc,
  isTrustedSender,
  rendererHandler,
  scheme,
  schemePrivileges,
} = require('./renderer-security.cjs');
const { titleMessageBoxes } = require('./dialog-title.cjs');
// Preserve the established user-data directory and installation identity.
app.setName('bedrock-ui-studio');
titleMessageBoxes(dialog);
protocol.registerSchemesAsPrivileged([schemePrivileges]);
guardIpc(ipcMain, event => isTrustedSender(event, win));
const { OpenRequests, focusWindow, requestedFiles } = require('./single-instance.cjs');
// One window per profile: two of them do not share drafts or history. A second run hands over
// what it was asked to open and leaves.
const askedFiles = requestedFiles(process.argv, { development: !!process.defaultApp });
const firstRun = app.requestSingleInstanceLock({ files: askedFiles });
if (!firstRun) app.quit();
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  atomicSave,
  atomicWrite,
  describeLinks,
  diskState,
  inFileLine,
  sameFile,
  saveRoute,
  scan,
  within,
} = require('./io.cjs');
const { decodeText } = require('./text-encoding.cjs');
const { extractArchive, exportZip } = require('./archive.cjs');
const { folderMount, packRootOf, parsePackJson, readPackJson } = require('./pack-json.cjs');
const {
  cleanCopies,
  copiesOf,
  copyPackOf,
  hashFile,
  openCopy,
  summarizeCopies,
} = require('./import-copies.cjs');
const { createPack } = require('./new-pack.cjs');
const { copyResources } = require('./resource-copy.cjs');
const { findResourcePack, resolveVanillaBase } = require('./vanilla-base.cjs');
const {
  loadEditorLibrary,
  loadResourceSettings,
  saveEditorLibrary,
  saveResourceSettings,
  sourceProblem,
} = require('./settings-store.cjs');
const { gameFontsHandler } = require('./game-fonts.cjs');
const { migrateRendererStorage } = require('./renderer-storage-migration.cjs');
const { indexFailure, isRawFailure, plainError } = require('./error-text.cjs');
const { TechnicalLog } = require('./technical-log.cjs');
const { RendererWatch } = require('./renderer-watch.cjs');
const { CloseGuard } = require('./close-guard.cjs');
const { RecoveryStore, RecoveryService } = require('./recovery-store.cjs');
const { textureFilePath } = require('./texture-output-path.mjs');
const { ResourceWatcher } = require('./resource-watcher.cjs');
const { TgaDecoder } = require('./tga-decoder.cjs');
const allowed = new Set();
const recent = new Set();
let recentFiles;
const sources = new Map();
const derivedRoots = new Set();
let externalTextureEditor;
const resourceWatcher = new ResourceWatcher({
  emit: changes => {
    applySourceChanges(changes);
    if (win && !win.isDestroyed() && !rendererWatch.down) win.webContents.send('resources-changed', changes);
  },
  report: error => console.warn('Vigilância de recursos: ' + error.message),
});
const tgaDecoder = new TgaDecoder();
app.on('before-quit', () => {
  resourceWatcher.close();
  tgaDecoder.close();
});
// The source list stays current, so anything that asks for it gets what is on disk.
function applySourceChanges(changes) {
  for (const root of new Set(changes.map(change => change.source))) {
    const source = sources.get(root);
    if (!source) continue;
    const files = new Map(source.files.map(file => [file.path, file]));
    for (const { type, ...file } of changes) {
      if (file.source !== root) continue;
      if (type === 'deleted') files.delete(file.path);
      else {
        allowed.add(file.path);
        files.set(file.path, file);
      }
    }
    source.files = [...files.values()];
  }
}
const readOnlyRoots = new Set();
let settings = { sources: [] };
let win;
const technicalLog = new TechnicalLog(path.join(app.getPath('userData'), 'logs', 'erros.log'));
const openRequests = new OpenRequests(files => {
  if (win && !win.isDestroyed()) win.webContents.send('open-files', files);
});
// Asked for by the person, as much as a file picked in a dialog.
function askToOpen(files) {
  for (const file of files) allowed.add(file);
  openRequests.add(files);
}
askToOpen(askedFiles);
app.on('second-instance', (_event, _argv, _directory, request) => {
  focusWindow(win);
  askToOpen(request?.files || []);
});
ipcMain.on('open-files-ready', () => openRequests.listen());
let codeFocused = false;
const closeGuard = new CloseGuard({
  window: () => win,
  dialog,
  save: send => rendererWatch.saveAndClose(send),
});
const rendererWatch = new RendererWatch({
  window: () => win,
  dialog,
  gone: ({ reason, exitCode }) => {
    void technicalLog.write('renderer', { message: 'Página encerrada: ' + reason, code: exitCode });
    openRequests.pause();
    // What the page left stored must survive whatever the person chooses next.
    win.webContents.session.flushStorageData();
  },
  // The new page reports what it has. Until then there is nothing to ask about.
  reload: () => {
    closeGuard.setDirty(false);
    codeFocused = false;
    win.webContents.reload();
  },
});
ipcMain.on('language', (_event, value) => {
  rendererWatch.language = value;
});
ipcMain.on('editor-focus', (_event, value) => {
  codeFocused = !!value;
});
ipcMain.on('dirty', (_event, value) => closeGuard.setDirty(value));
ipcMain.on('close-state', (_event, state) => closeGuard.answer(state));
ipcMain.on('log-failure', (_event, failure) => {
  void technicalLog.write('renderer', failure);
});
const protectedPath = file => [...readOnlyRoots].some(root => within(root, file));
const settingsFile = () => path.join(app.getPath('userData'), 'resource-sources.json');
// O Electron lança quando a pasta está redirecionada para um disco fora do ar. Sem isso o aplicativo nem abria.
function userFolder(name) {
  try {
    return app.getPath(name);
  } catch {
    return app.getPath('home');
  }
}
// A busca roda a cada uso porque a pessoa pode colocar os samples no lugar com o
// aplicativo aberto. A base encontrada é sempre referência protegida.
async function vanillaBase() {
  const base = await resolveVanillaBase({
    saved: settings.vanillaPath,
    documents: userFolder('documents'),
    home: require('node:os').homedir(),
  });
  if (base.root) readOnlyRoots.add(base.root);
  return base;
}
async function persist() {
  await saveResourceSettings(settingsFile(), settings);
}
async function inspectFile(file) {
  let physical;
  try {
    physical = await fs.realpath(file);
  } catch (error) {
    if (!allowed.has(file)) throw Error('Selecione o arquivo ou a pasta pelo diálogo do aplicativo.');
    throw error;
  }
  if (!allowed.has(file) && !allowed.has(physical))
    throw Error('Selecione o arquivo ou a pasta pelo diálogo do aplicativo.');
  const bytes = await fs.readFile(physical),
    stat = await fs.stat(physical),
    decoded = decodeText(bytes);
  let root = path.dirname(physical),
    pack = null;
  for (let i = 0; i < 8; i++) {
    try {
      const manifest = await readPackJson(path.join(root, 'manifest.json'));
      pack = {
        root,
        name: manifest.header?.name || path.basename(root),
        uuid: manifest.header?.uuid,
        version: manifest.header?.version,
      };
      break;
    } catch {}
    const parent = path.dirname(root);
    if (parent === root) break;
    root = parent;
  }
  return {
    path: physical,
    requestedPath: file,
    text: decoded.text,
    encoding: decoded.encoding,
    lossless: decoded.lossless,
    bytes: bytes.length,
    modified: stat.mtime.toISOString(),
    sha256: createHash('sha256').update(bytes).digest('hex'),
    pack,
    relative: pack ? path.relative(pack.root, physical).replaceAll('\\', '/') : null,
  };
}
// O texto precisa caber numa string e ainda passar pelo editor: recusa antes de ler, com explicação.
const maxOpenBytes = 128 * 1024 * 1024;
async function refuseOversized(file) {
  const size = await fs.stat(file).then(
    stat => stat.size,
    () => 0,
  );
  if (size > maxOpenBytes)
    throw Error('Arquivo grande demais para abrir: passa de 128 MB. Ele não foi alterado.');
}
async function read(file) {
  await refuseOversized(file);
  const identity = await inspectFile(file);
  allowed.add(identity.path);
  recent.add(identity.path);
  await recentFiles?.record(identity.path).catch(() => {});
  return {
    path: identity.path,
    name: path.basename(identity.path),
    text: identity.text,
    identity,
    lossless: identity.lossless,
    readOnly: protectedPath(identity.path) || !identity.lossless,
  };
}

async function folder(root, role = 'project', mount) {
  // Windows short (8.3) paths and their long form must have one identity.
  // read() already returns realpath; scanning a different spelling duplicated
  // sources and made the ZIP exporter miss edits to those opened files.
  root = await fs.realpath(root);
  mount ??= await folderMount(root);
  const watched = resourceWatcher.watching(root);
  resourceWatcher.listen({ root, mount, role });
  let scanned;
  const skipped = [];
  try {
    scanned = await scan(root, { links: skipped });
  } catch (error) {
    if (!watched) resourceWatcher.drop(root);
    throw error;
  }
  resourceWatcher.seed(root, scanned);
  const files = scanned.map(f => ({
    ...f,
    relative: (mount ? mount + '/' : '') + f.relative,
    source: root,
    role,
  }));
  files.forEach(f => allowed.add(f.path));
  if (!['project', 'archive'].includes(role)) readOnlyRoots.add(root);
  const previous = sources.get(root);
  const result = {
    id: root,
    root,
    files,
    links: (await describeLinks(root, skipped)).map(link => ({
      ...link,
      relative: (mount ? mount + '/' : '') + link.relative,
    })),
    role,
    mount,
    label: ((role === 'archive' || previous?.role === role) && previous?.label) || path.basename(root),
    ...(['project', 'archive'].includes(role)
      ? {
          behaviorPacks: previous?.behaviorPacks,
          itemSources: previous?.itemSources,
          warnings: previous?.warnings,
        }
      : {}),
  };
  if (['project', 'archive'].includes(role)) {
    result.packLinks = await require('./pack-linker.cjs').discoverLinkedPacks(root);
    const retained = (result.behaviorPacks || []).filter(
      pack => !previous?.packLinks?.links.some(link => link.root === pack.root),
    );
    result.behaviorPacks = [
      ...retained,
      ...result.packLinks.links.filter(link => !retained.some(pack => pack.root === link.root)),
    ];
  }
  sources.set(root, result);
  return result;
}
function handle(name, callback) {
  ipcMain.handle(name, async (_event, ...args) => {
    try {
      return { ok: true, value: await callback(...args) };
    } catch (error) {
      if (!isRawFailure(error)) return { ok: false, error: plainError(name, error) };
      void technicalLog.write(name, error);
      // The code goes along with the sentence: a file locked for a moment is read again, not
      // reported (TEX-06), and that decision is made on the page.
      const code = typeof error?.code === 'string' ? error.code : undefined;
      return { ok: false, error: plainError(name, error), ...(code ? { code } : {}) };
    }
  });
}
// Sem esta janela, o aplicativo abriria vazio e sem dizer o motivo.
function failToOpen(detail) {
  dialog.showErrorBox('O Bedrock UI Manager não conseguiu abrir', detail);
  app.exit(1);
}
app.setAppUserModelId('local.bedrock.ui.studio');
app.whenReady().then(async () => {
  if (!firstRun) return;
  const interfaceFolder = path.join(__dirname, 'dist');
  if (!existsSync(path.join(interfaceFolder, 'index.html')))
    return failToOpen(
      'Faltam os arquivos da interface nesta cópia do aplicativo.\n\n' +
        'Se você baixou o programa pronto, baixe de novo.\n' +
        'Se você está usando o código-fonte, rode pnpm install e pnpm build nesta pasta e abra de novo.',
    );
  protocol.handle(scheme, rendererHandler(interfaceFolder));
  applyPermissionPolicy(session.defaultSession);
  const { VanillaLibrary } = require('./vanilla-library.cjs'),
    vanillaLibrary = new VanillaLibrary(path.join(app.getPath('userData'), 'vanilla'));
  const managedVanilla = async id => {
    const stored = await vanillaLibrary.source(id),
      source = {
        ...stored,
        ...(await folder(stored.root, stored.role || 'vanilla', stored.mount)),
        label: stored.label,
      };
    for (const file of source.files) allowed.add(file.path);
    readOnlyRoots.add(source.root);
    sources.set(source.root, source);
    return source;
  };
  // Mesma prioridade de defaults: a biblioteca ativa vem antes da base. Quem instalou só a biblioteca não tem
  // samples, e ela traz as definições de som e os modelos.
  const vanillaRoots = async () => {
    const library = await vanillaLibrary.source(settings.vanillaId).catch(() => null),
      base = await vanillaBase();
    return [library?.root, base.root].filter(Boolean);
  };
  const stored = await loadResourceSettings(settingsFile());
  settings = stored.settings;
  await vanillaBase();
  recentFiles = await new (require('./recent-files.cjs').RecentFiles)(
    path.join(app.getPath('userData'), 'recent-files.json'),
  ).load();
  const importsFolder = path.join(app.getPath('userData'), 'imports');
  // Abertos nesta sessão, nos recentes ou nas fontes salvas: a cópia deles não é apagada.
  const copiesInUse = () => [
    ...recent,
    ...recentFiles.list().map(row => row.path),
    ...(settings.sources || []).map(source => source.root),
    ...sources.keys(),
  ];
  // Cópia importada reaberta em outra sessão continua cópia de trabalho, com o nome do arquivo de origem.
  async function openPackFolder(root, copy) {
    const value = await folder(root, copy ? 'archive' : 'project');
    return copy ? Object.assign(value, { label: copy.label, warnings: copy.warnings }) : value;
  }
  // Em segundo plano: abrir o aplicativo não espera a limpeza.
  void cleanCopies(importsFolder, { inUse: copiesInUse() }).catch(error => console.error(error));
  handle('importedCopies', async ({ action } = {}) => {
    if (action === 'summary') return summarizeCopies(importsFolder, { inUse: copiesInUse() });
    if (action === 'clean') return cleanCopies(importsFolder, { inUse: copiesInUse(), maxAge: 0 });
    if (action !== 'open') throw Error('Ação de cópias importadas inválida.');
    await fs.mkdir(importsFolder, { recursive: true });
    const failure = await shell.openPath(importsFolder);
    if (failure) throw Error(failure);
    return true;
  });
  externalTextureEditor = await new (require('./external-texture-editor.cjs').ExternalTextureEditor)({
    store: path.join(app.getPath('userData'), 'external-editor.json'),
  }).load();
  handle('renderExport', async ({ format, data }) => {
    if (!['png', 'gif'].includes(format) || typeof data !== 'string' || data.length > 48 * 1024 * 1024)
      throw Error('Render inválido ou muito grande.');
    const prefix = 'data:image/' + format + ';base64,';
    if (!data.startsWith(prefix)) throw Error('Formato de imagem incompatível.');
    const bytes = Buffer.from(data.slice(prefix.length), 'base64');
    if (
      format === 'png'
        ? !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : bytes.subarray(0, 6).toString() !== 'GIF89a'
    )
      throw Error('Cabeçalho de imagem inválido.');
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(userFolder('pictures'), 'ui-render.' + format),
      filters: [{ name: format.toUpperCase(), extensions: [format] }],
    });
    if (result.canceled) return null;
    if (!result.filePath.toLowerCase().endsWith('.' + format)) throw Error('Use a extensão .' + format);
    if ([...readOnlyRoots].some(root => within(root, result.filePath)))
      throw Error('Escolha um destino fora das referências protegidas.');
    await fs.writeFile(result.filePath, bytes);
    return { path: result.filePath, bytes: bytes.length };
  });
  handle('saveTextureProject', async ({ name, text }) => {
    if (typeof text !== 'string' || !text) throw Error('Projeto de textura inválido.');
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(
        userFolder('documents'),
        String(name || 'textura').replace(/[\\/:*?"<>|]/g, '_') + '.bedrock-ui-texture.json',
      ),
      filters: [{ name: 'Projeto de textura', extensions: ['json'] }],
    });
    if (result.canceled) return null;
    if (protectedPath(result.filePath))
      throw Error('As referências são somente leitura. Escolha outra pasta.');
    await atomicSave(result.filePath, text);
    return { path: result.filePath, name: path.basename(result.filePath) };
  });
  handle('derivedTexture', async request => {
    require('./derived-texture.cjs').validateTexture(request);
    let root = request.root,
      source = sources.get(root);
    const managed = source && ['project', 'archive'].includes(source.role);
    if (!root || (!managed && !derivedRoots.has(root))) {
      const choice = await dialog.showOpenDialog(win, {
        title: 'Pack de destino da textura derivada (original preservado)',
        properties: ['openDirectory'],
      });
      if (choice.canceled) return null;
      root = choice.filePaths[0];
      source = undefined;
    }
    root = await fs.realpath(root);
    if (source?.role !== 'archive' && protectedPath(root))
      throw Error('Escolha um pack próprio fora das referências protegidas.');
    derivedRoots.add(root);
    const result = await require('./derived-texture.cjs').writeDerivedTexture(root, request);
    return {
      ...result,
      folder: source
        ? await folder(root, source.role, source.mount)
        : await folder(
            path.dirname(path.join(root, result.texture + '.png')),
            'extra',
            path.posix.dirname(result.texture) === '.' ? '' : path.posix.dirname(result.texture),
          ),
    };
  });
  handle('clearRuntimeCache', async () => {
    await win.webContents.session.clearCache();
    return true;
  });
  async function chooseExternalEditor() {
    const selection = await dialog.showOpenDialog(win, {
      title: 'Escolher editor externo de imagens',
      properties: ['openFile'],
      filters: [{ name: 'Editor de imagens (.exe)', extensions: ['exe'] }],
    });
    return selection.canceled ? null : externalTextureEditor.choose(selection.filePaths[0]);
  }
  // A pack the person may write in. Same rule as Ctrl+S: an opened ZIP is a working copy.
  const writablePack = source =>
    !!source &&
    ['project', 'archive'].includes(source.role) &&
    (source.role === 'archive' || !protectedPath(source.root));
  // The renderer only names an image of an open source; the executable never comes from it.
  handle('externalTexture', async request => {
    if (request?.action === 'status') return externalTextureEditor.status();
    if (request?.action === 'choose') return chooseExternalEditor();
    if (request?.action !== 'edit') throw Error('Ação de editor externo inválida.');
    const provider = [...sources.values()].find(source =>
        source.files.some(file => file.path === request.file),
      ),
      file = provider?.files.find(row => row.path === request.file);
    if (!file?.image) throw Error('Esta imagem não faz parte das fontes abertas.');
    if (!(await externalTextureEditor.ready()) && !(await chooseExternalEditor())) return null;
    const pack = sources.get(request.project);
    return externalTextureEditor.open(
      await externalTextureEditor.prepare({
        file: file.path,
        relative: file.relative,
        editable: writablePack(provider),
        pack: writablePack(pack) ? pack : null,
      }),
    );
  });
  handle('recipeLibrary', async () => {
    const base = await vanillaBase();
    if (!base.root) return [];
    const files = await scan(path.join(base.root, '..', 'behavior_pack', 'recipes')).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const rows = [],
      selected = files.filter(f => /\.json$/i.test(f.path)).slice(0, 3000);
    for (let i = 0; i < selected.length; i += 64)
      rows.push(
        ...(
          await Promise.all(
            selected.slice(i, i + 64).map(async f => {
              try {
                return { name: f.relative, text: await fs.readFile(f.path, 'utf8') };
              } catch {
                return null;
              }
            }),
          )
        ).filter(Boolean),
      );
    return rows;
  });
  handle('entityDefaults', async () => {
    const files = [
      'models/entity/horse_v3.geo.json',
      'models/entity/horse_v2.geo.json',
      'models/entity/horse_v1.geo.json',
    ];
    for (const root of await vanillaRoots())
      for (const relative of files) {
        try {
          return {
            horse: JSON.parse(await fs.readFile(path.join(root, relative), 'utf8')),
            source: relative,
          };
        } catch {}
      }
    return { horse: null, source: null };
  });
  handle('entityAsset', async kind => {
    if (!['model', 'skin', 'reference', 'recipes'].includes(kind)) throw Error('Tipo inválido.');
    const images = kind === 'skin' || kind === 'reference',
      result = await dialog.showOpenDialog(win, {
        properties: ['openFile'],
        filters: [
          { name: images ? 'Imagem PNG' : 'JSON Bedrock', extensions: images ? ['png'] : ['json', 'jsonc'] },
        ],
      });
    if (result.canceled) return null;
    const file = result.filePaths[0],
      data = await fs.readFile(file);
    if (data.length > 16 * 1024 * 1024) throw Error('Recurso maior que 16 MB.');
    return {
      name: path.basename(file),
      path: file,
      ...(images
        ? { image: 'data:image/png;base64,' + data.toString('base64') }
        : { text: decodeText(data).text }),
    };
  });
  handle('library', async next => {
    const file = path.join(app.getPath('userData'), 'editor-library.json');
    if (next === undefined) return loadEditorLibrary(file);
    const text = JSON.stringify(next, null, 2);
    if (text.length > 2 * 1024 * 1024 || !Array.isArray(next?.presets) || !Array.isArray(next?.templates))
      throw Error('Biblioteca inválida ou maior que 2 MB.');
    await saveEditorLibrary(file, next);
    return next;
  });
  const recoveryStore = new RecoveryStore(path.join(app.getPath('userData'), 'recovery')),
    recovery = new RecoveryService({
      store: recoveryStore,
      allowed: file => allowed.has(file),
      project: root => ['project', 'archive'].includes(sources.get(root)?.role),
      inspect: file => {
        allowed.add(file);
        return inspectFile(file);
      },
      link: file => allowed.add(file),
      readOnly: protectedPath,
      folder: async root => openPackFolder(root, await copyPackOf(importsFolder, root)),
    });
  await recoveryStore.sweep();
  handle('recovery', request => recovery.handle(request));
  handle('inspectFile', inspectFile);
  handle('thirdPartyNotices', () =>
    fs.readFile(path.join(__dirname, 'dist', 'licenses', 'THIRD_PARTY_NOTICES.txt'), 'utf8'),
  );
  handle(
    'gameFonts',
    gameFontsHandler({
      dialog,
      shell,
      parent: () => win,
      folder: path.join(app.getPath('userData'), 'fonts'),
      log: error => technicalLog.write('gameFonts', error),
      // Só em desenvolvimento: no pacote esta pasta não existe.
      devFolder:
        app.isPackaged || process.env.STUDIO_NO_DEV_FONTS === '1'
          ? null
          : path.join(__dirname, 'src', 'fonts'),
    }),
  );
  handle('documentation', async target => {
    const { documentationTarget } = await import('./documentation.mjs');
    await shell.openExternal(documentationTarget(target));
    return true;
  });
  handle('paletteResource', async request => {
    const { paletteSite, loadLospecPalette } = await import('./palette-source.mjs');
    if (request?.action === 'browse') {
      await shell.openExternal(paletteSite);
      return true;
    }
    if (request?.action !== 'load') throw Error('Ação de paleta inválida.');
    return loadLospecPalette(request.slug);
  });
  handle('open', async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'JSON UI', extensions: ['json', 'jsonc', 'lang'] }],
    });
    if (result.canceled) return [];
    result.filePaths.forEach(f => allowed.add(f));
    return Promise.all(result.filePaths.map(read));
  });
  handle('folder', async () => {
    const result = await dialog.showOpenDialog(win, { properties: ['openDirectory'] });
    return result.canceled ? null : folder(result.filePaths[0]);
  });
  // A pasta do pack novo vem do diálogo do sistema, como todo caminho que o aplicativo grava.
  const packParents = new Set();
  handle('choosePackFolder', async () => {
    const result = await dialog.showOpenDialog(win, {
      title: 'Pasta onde o pack será criado',
      defaultPath: userFolder('documents'),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled) return null;
    const parent = await fs.realpath(result.filePaths[0]);
    if (protectedPath(parent)) throw Error('Escolha uma pasta fora das referências protegidas.');
    packParents.add(parent);
    return parent;
  });
  handle('createPack', async ({ parent, name, description, ui }) => {
    if (!packParents.has(parent)) throw Error('Escolha a pasta pelo diálogo do aplicativo.');
    const created = await createPack({ parent, name, description, ui, tool: app.getVersion() });
    return { folder: await folder(created.root), file: created.ui };
  });
  const behaviorImports = new Set();
  async function readBehaviorSource(root) {
    root = await fs.realpath(root);
    const entries = await scan(root, {
        extensions: /\.(?:js|mcfunction)$|^manifest\.json$/i,
        maxFiles: 5000,
      }),
      files = [];
    let total = 0;
    for (const entry of entries) {
      const stat = await fs.stat(entry.path);
      if (stat.size > 32 * 1024 * 1024 || (total += stat.size) > 128 * 1024 * 1024)
        throw Error('BP excede os limites de análise: 32 MiB por arquivo e 128 MiB de texto.');
      files.push({ name: entry.relative, text: await fs.readFile(entry.path, 'utf8') });
    }
    return { root, files };
  }
  handle('behaviorSource', async request => {
    if (request?.root) {
      if (
        !behaviorImports.has(request.root) &&
        ![...sources.values()].some(source =>
          source.packLinks?.links.some(link => link.root === request.root),
        )
      )
        throw Error('BP não foi selecionado ou importado nesta sessão.');
      return readBehaviorSource(request.root);
    }
    const result = await dialog.showOpenDialog(win, {
      title: 'Behavior Pack para análise estática (scripts não serão executados)',
      properties: ['openDirectory'],
    });
    if (result.canceled) return null;
    return readBehaviorSource(result.filePaths[0]);
  });
  // Biblioteca instalada que sumiu do disco não pode esconder uma base que existe.
  const activeLibrary = async () => {
    if (!settings.vanillaId) return null;
    try {
      return await managedVanilla(settings.vanillaId);
    } catch {
      return null;
    }
  };
  // A base abre no Explorador para consulta, mas continua referência: o papel é o mesmo que fica
  // registrado aqui, e openAsProject só pede que o renderer a mostre como pasta aberta (BLD-21).
  handle('samples', async () => {
    const library = await activeLibrary();
    if (library) return { ...library, openAsProject: true };
    const base = await vanillaBase();
    return base.root ? { ...(await folder(base.root, 'vanilla')), openAsProject: true } : null;
  });
  handle('vanillaBase', async request => {
    if (request?.action === 'status') return vanillaBase();
    if (request?.action !== 'choose') throw Error('Ação de base vanilla inválida.');
    const selection = await dialog.showOpenDialog(win, {
      title: 'Escolher a pasta dos samples do Minecraft',
      properties: ['openDirectory'],
    });
    if (selection.canceled) return null;
    const root = await findResourcePack(selection.filePaths[0]);
    if (!root)
      throw Error(
        'Essa pasta não tem os recursos do Minecraft. Escolha a pasta bedrock-samples que você baixou ou a pasta resource_pack dentro dela.',
      );
    settings.vanillaPath = root;
    await persist();
    readOnlyRoots.add(root);
    return folder(root, 'vanilla');
  });
  handle('defaults', async () => {
    const loaded = [],
      unavailable = [],
      errors = stored.warning ? [stored.warning] : [];
    let vanillaMissing;
    const library = await activeLibrary();
    if (library) loaded.push(library);
    else {
      const base = await vanillaBase();
      if (!base.root) vanillaMissing = base;
      else
        try {
          loaded.push(await folder(base.root, 'vanilla'));
        } catch (error) {
          if (isRawFailure(error)) void technicalLog.write('defaults', error);
          errors.push(
            isRawFailure(error)
              ? plainError('defaults', error)
              : 'Não foi possível ler a base vanilla em ' + base.root + ': ' + error.message,
          );
          // Uma base que existe mas não pode ser lida deixa a prévia como sem base (UX-36): o
          // renderer troca o exemplo de boas-vindas e oferece escolher outra pasta.
          vanillaMissing = { tried: [base.root], unreadable: true };
        }
    }
    for (const source of settings.sources || []) {
      try {
        loaded.push(await folder(source.root, 'extra', source.mount));
      } catch (e) {
        if (isRawFailure(e)) void technicalLog.write('defaults', e);
        errors.push(sourceProblem(source.root, e));
        unavailable.push(source);
      }
    }
    return { loaded, errors, unavailable, vanillaMissing };
  });
  handle('vanillaLibrary', async request => {
    const action = request?.action;
    if (action === 'list')
      return {
        active: settings.vanillaId,
        libraries: await vanillaLibrary.list(),
        state: vanillaLibrary.state,
      };
    if (action === 'status')
      return {
        ...vanillaLibrary.state,
        metadata: vanillaLibrary.state.metadata
          ? { ...vanillaLibrary.state.metadata, files: undefined }
          : undefined,
      };
    if (action === 'cancel') return vanillaLibrary.cancel();
    if (action === 'delete') {
      if (request.id === settings.vanillaId)
        throw Error('Esta biblioteca está ativa. Ative outra antes de excluir esta.');
      const library = (await vanillaLibrary.list()).find(row => row.id === request.id);
      if (!library) throw Error('Biblioteca não encontrada.');
      const { response } = await dialog.showMessageBox(win, {
        type: 'warning',
        message: 'Excluir a biblioteca ' + library.label + '?',
        detail:
          'Libera ' +
          Math.round((library.bytes || 0) / 1048576) +
          ' MiB neste computador. Seus packs não são afetados. Para usar esta versão de novo, instale ou importe outra vez.',
        buttons: ['Excluir', 'Cancelar'],
        defaultId: 1,
        cancelId: 1,
      });
      if (response !== 0) return false;
      const root = await vanillaLibrary.remove(request.id);
      sources.delete(root);
      readOnlyRoots.delete(root);
      return true;
    }
    if (action === 'activate') {
      const source = await managedVanilla(request.id);
      settings.vanillaId = request.id;
      await persist();
      return source;
    }
    if (action === 'releases')
      return require('./official-source.cjs').officialReleases({ refresh: !!request.refresh });
    if (action === 'recommended') return require('./official-source.cjs').recommendedRelease();
    if (action === 'check-updates') {
      await require('./official-source.cjs').officialReleases({ refresh: true });
      const latest = await require('./official-source.cjs').recommendedRelease();
      const installed = (await vanillaLibrary.list()).find(m => m.id === settings.vanillaId);
      return {
        latest,
        installed: installed
          ? {
              id: installed.id,
              label: installed.label,
              official: installed.official,
              created: installed.created,
            }
          : null,
        updateAvailable: !installed || installed.official?.tag !== latest.tag,
      };
    }
    if (action === 'install-official' || action === 'repair') {
      let release;
      if (action === 'repair') {
        const installed = (await vanillaLibrary.list()).find(m => m.id === settings.vanillaId);
        if (!installed?.official?.tag)
          throw Error(
            'A biblioteca ativa não veio do instalador oficial. Instale uma versão recomendada ou importe novamente a fonte original.',
          );
        release = await require('./official-source.cjs').releaseByTag(installed.official.tag);
      } else
        release = request.tag
          ? await require('./official-source.cjs').releaseByTag(request.tag)
          : await require('./official-source.cjs').recommendedRelease();
      return vanillaLibrary.start({
        kind: 'url',
        url: release.url,
        digest: release.digest,
        label: release.tag + (release.prerelease ? ' · Preview' : ''),
        official: release,
      });
    }
    if (action === 'install-main') {
      const branch = await fetch('https://api.github.com/repos/Mojang/bedrock-samples/commits/main', {
        signal: AbortSignal.timeout(20000),
        headers: { 'User-Agent': 'Bedrock-UI-Manager' },
      });
      if (!branch.ok) throw Error('GitHub HTTP ' + branch.status);
      const commit = (await branch.json()).sha;
      if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Commit inválido.');
      return vanillaLibrary.start({
        kind: 'url',
        url: 'https://codeload.github.com/Mojang/bedrock-samples/zip/' + commit,
        label: 'Main / desenvolvimento · ' + commit.slice(0, 8),
        official: { repository: 'Mojang/bedrock-samples', tag: 'main', commit },
      });
    }
    if (action === 'import') {
      let options = {
        kind: request.kind,
        label: String(request.label || 'Biblioteca importada').slice(0, 128),
      };
      if (request.kind === 'url') {
        const url = new URL(request.url);
        if (url.protocol !== 'https:' || url.username || url.password)
          throw Error('Use HTTPS sem credenciais.');
        options.url = url.href;
        options.digest =
          typeof request.digest === 'string' && /^sha256:[a-f0-9]{64}$/.test(request.digest)
            ? request.digest
            : undefined;
      } else if (['zip', 'folder'].includes(request.kind)) {
        const choice = await dialog.showOpenDialog(win, {
          title: 'Importar biblioteca vanilla',
          properties: [request.kind === 'folder' ? 'openDirectory' : 'openFile'],
          ...(request.kind === 'zip' ? { filters: [{ name: 'ZIP', extensions: ['zip'] }] } : {}),
        });
        if (choice.canceled) return null;
        options.source = choice.filePaths[0];
        options.label = path.basename(options.source);
      } else throw Error('Tipo de importação inválido.');
      return vanillaLibrary.start(options);
    }
    throw Error('Ação desconhecida.');
  });
  // The folder behind a link the scan reported. The renderer names the link, never the path.
  const linkTarget = ({ source, relative }) => {
    const link = sources.get(source)?.links.find(row => row.relative === relative && row.kind === 'folder');
    if (!link) throw Error('Este link não está mais disponível. Abra o pack de novo.');
    return link;
  };
  handle('addSource', async ({ mount = '', link } = {}) => {
    if (typeof mount !== 'string' || mount.includes('..') || /[:\\]/.test(mount))
      throw Error('Prefixo inválido. Use, por exemplo, textures/ui.');
    let root;
    if (link) ({ target: root, relative: mount } = linkTarget(link));
    else {
      const result = await dialog.showOpenDialog(win, {
        title: 'Adicionar pasta de recursos (pack completo ou imagens)',
        properties: ['openDirectory'],
      });
      if (result.canceled) return null;
      root = result.filePaths[0];
    }
    const value = await folder(root, 'extra', mount.replace(/^\/+|\/+$/g, '') || undefined);
    settings.sources = [
      ...(settings.sources || []).filter(s => s.root !== root),
      { root, mount: value.mount },
    ];
    await persist();
    return value;
  });
  handle('removeSource', async id => {
    settings.sources = (settings.sources || []).filter(s => s.root !== id);
    await persist();
    sources.delete(id);
    resourceWatcher.drop(id);
    return true;
  });
  handle('context', async file => {
    if (!allowed.has(file)) throw Error('Arquivo não autorizado.');
    const copy = await copyPackOf(importsFolder, file),
      root = copy?.root ?? (await packRootOf(file, known => sources.has(known)));
    if (!root) return null;
    // Only a watched source is known to be current; any other was scanned some time ago.
    if (sources.has(root)) {
      const known = sources.get(root);
      return resourceWatcher.watching(root) ? known : folder(root, known.role, known.mount);
    }
    return openPackFolder(root, copy);
  });
  handle('archive', async () => {
    const selected = await dialog.showOpenDialog(win, {
      title: 'Abrir ZIP, MCPACK ou MCADDON',
      properties: ['openFile'],
      filters: [{ name: 'Packs Bedrock e ZIP', extensions: ['zip', 'mcpack', 'mcaddon'] }],
    });
    if (selected.canceled) return null;
    // Cópia com alterações é trabalho da pessoa: quem decide entre ela e o original é a pessoa.
    const worked = (await copiesOf(importsFolder, await hashFile(selected.filePaths[0]))).find(
      copy => copy.changed,
    );
    let extracted;
    if (worked) {
      const { response } = await dialog.showMessageBox(win, {
        type: 'question',
        message: 'Este arquivo já foi importado, e a cópia de trabalho tem alterações.',
        detail:
          'Continuar abre a cópia com as suas alterações. Começar do original abre o conteúdo do arquivo, e a cópia alterada continua guardada.',
        buttons: ['Continuar a cópia', 'Começar do original', 'Cancelar'],
        defaultId: 0,
        cancelId: 2,
      });
      if (response === 2) return null;
      if (response === 0) extracted = await openCopy(worked);
    }
    extracted ??= await extractArchive(selected.filePaths[0], importsFolder);
    for (const root of extracted.behaviorRoots) behaviorImports.add(root);
    if (!extracted.roots.length)
      return {
        kind: 'behavior',
        ...(await readBehaviorSource(extracted.behaviorRoots[0])),
        label: path.basename(selected.filePaths[0]),
      };
    let choice = 0;
    if (extracted.roots.length > 1) {
      const choices = extracted.roots.slice(0, 10);
      const result = await dialog.showMessageBox(win, {
        message: 'Escolha o pack encontrado dentro do arquivo',
        buttons: [...choices.map(r => path.relative(extracted.dest, r) || 'Raiz'), 'Cancelar'],
        cancelId: choices.length,
      });
      if (result.response >= choices.length) return null;
      choice = result.response;
    }
    const value = await folder(extracted.roots[choice], 'archive');
    value.label = path.basename(selected.filePaths[0]);
    value.warnings = extracted.warnings;
    value.behaviorPacks = extracted.behaviorRoots.map(root => ({ root, label: path.basename(root) }));
    // BP que divide a raiz com o RP, ou que o contém, não vira referência: protegeria a cópia de trabalho.
    value.itemSources = await Promise.all(
      extracted.behaviorRoots
        .filter(root => !within(root, extracted.roots[choice]))
        .map(root => folder(root, 'extra')),
    );
    return value;
  });
  handle('importImage', async ({ project, relative: requested }) => {
    const source = sources.get(project);
    if (!source || !['project', 'archive'].includes(source.role))
      throw Error('Abra um pack ou crie um com Novo pack, na tela Início.');
    if (source.role !== 'archive' && protectedPath(source.root))
      throw Error('Este pack é somente leitura. Use uma pasta de projeto própria para adicionar imagens.');
    const relative = textureFilePath(requested, /\.(png|jpe?g|tga)$/i);
    const target = path.resolve(source.root, relative);
    if (!within(source.root, target)) throw Error('Caminho fora do pack.');
    const taken = () =>
      Error(
        'Já existe um arquivo em ' + relative + '. Escolha outro nome: a importação não substitui imagens.',
      );
    if (
      await fs.lstat(target).then(
        () => true,
        () => false,
      )
    )
      throw taken();
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Imagem', extensions: ['png', 'jpg', 'jpeg', 'tga'] }],
    });
    if (result.canceled) return null;
    const file = result.filePaths[0];
    if (path.extname(file).toLowerCase() !== path.extname(relative).toLowerCase())
      throw Error('A extensão de destino deve ser igual à imagem original.');
    // Check real existing ancestors too: an existing symlink must not escape the pack.
    let ancestor = path.dirname(target);
    while (within(source.root, ancestor)) {
      try {
        const real = await fs.realpath(ancestor);
        if (!within(await fs.realpath(source.root), real))
          throw Error('Destino atravessa um link para fora do pack.');
        break;
      } catch (e) {
        if (e.code !== 'ENOENT') throw e;
      }
      ancestor = path.dirname(ancestor);
    }
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(file, target, 1).catch(error => {
      throw error.code === 'EEXIST' ? taken() : error;
    });
    try {
      await fs.copyFile(file.replace(/\.[^.]+$/, '.json'), target.replace(/\.[^.]+$/, '.json'), 1);
    } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'EEXIST') throw e;
    }
    return { folder: await folder(source.root, source.role), texture: relative.replace(/\.[^.]+$/, '') };
  });
  handle('copyResources', async ({ project, files, dryRun = false }) => {
    const source = sources.get(project);
    if (!source || protectedPath(source.root)) throw Error('Abra um pack de projeto editável.');
    if (!Array.isArray(files) || files.some(f => !allowed.has(f.path)))
      throw Error('Recurso de origem não autorizado.');
    for (const file of files) {
      const provider = [...sources.values()].find(s => s.files.some(f => f.path === file.path));
      if (provider?.role === 'vanilla') throw Error('Recursos vanilla continuam como dependências externas.');
    }
    const result = await copyResources(source.root, files, { dryRun });
    if (result.conflicts.length && !dryRun)
      throw Error('Conflito de recursos: ' + result.conflicts.join(', '));
    return dryRun ? result : { ...result, folder: await folder(source.root, source.role, source.mount) };
  });
  handle('saveProjectText', async ({ project, relative, text, expected = null }) => {
    const source = sources.get(project);
    if (!source || protectedPath(source.root)) throw Error('Abra um pack de projeto editável.');
    if (
      !/^texts\/[\w-]+\.(lang|json)$/.test(relative) ||
      typeof text !== 'string' ||
      text.length > 32 * 1048576
    )
      throw Error('Caminho ou conteúdo de localização inválido.');
    const destination = path.resolve(source.root, relative),
      parent = path.dirname(destination);
    if (!within(source.root, destination)) throw Error('Destino fora do pack.');
    await fs.mkdir(parent, { recursive: true });
    const physicalParent = await fs.realpath(parent),
      physicalRoot = await fs.realpath(source.root);
    if (!within(physicalRoot, physicalParent)) throw Error('Destino externo ao pack.');
    if (expected === null) {
      await fs.writeFile(destination, text, { flag: 'wx' });
    } else {
      if (!allowed.has(destination)) throw Error('Abra o arquivo de destino primeiro.');
      await atomicSave(destination, text, expected);
    }
    allowed.add(destination);
    return { folder: await folder(source.root, source.role, source.mount), path: destination };
  });
  handle('registerUi', async ({ project, text, expected = null }) => {
    const source = sources.get(project);
    if (!source || protectedPath(source.root)) throw Error('Abra um pack de projeto editável.');
    let data;
    try {
      data = parsePackJson(text);
    } catch {}
    if (
      !Array.isArray(data?.ui_defs) ||
      data.ui_defs.some(
        relative => typeof relative !== 'string' || !within(source.root, path.resolve(source.root, relative)),
      )
    )
      throw Error('Registro de UI inválido.');
    const target = path.join(source.root, 'ui', '_ui_defs.json');
    await fs.mkdir(path.dirname(target), { recursive: true });
    const parent = await fs.realpath(path.dirname(target));
    if (!within(await fs.realpath(source.root), parent)) throw Error('Destino externo ao pack.');
    if (expected === null) await fs.writeFile(target, text, { flag: 'wx' });
    else await atomicSave(target, text, expected);
    allowed.add(target);
    return { folder: await folder(source.root, source.role, source.mount), path: target };
  });
  // Arquivo de UI do pack escrito pelo aplicativo, como a ligação com uma tela do jogo.
  handle('saveProjectUi', async ({ project, relative, text, expected = null }) => {
    const source = sources.get(project);
    if (!source || protectedPath(source.root)) throw Error('Abra um pack de projeto editável.');
    if (!/^ui\/[\w-]+\.json$/.test(relative) || typeof text !== 'string' || text.length > 32 * 1048576)
      throw Error('Caminho ou conteúdo de UI inválido.');
    const target = path.join(source.root, ...relative.split('/'));
    await fs.mkdir(path.dirname(target), { recursive: true });
    if (!within(await fs.realpath(source.root), await fs.realpath(path.dirname(target))))
      throw Error('Destino externo ao pack.');
    if (expected === null) await fs.writeFile(target, text, { flag: 'wx' });
    else await atomicSave(target, text, expected);
    allowed.add(target);
    return { folder: await folder(source.root, source.role, source.mount), path: target };
  });
  // Confere o plano que veio da interface. Pasta e ZIP seguem a mesma regra.
  async function exportPlan({ project, files = [], changes = [], uiFiles = [], title, includeOutside }) {
    const source = project ? sources.get(project) : null;
    if (project && (!source || !['project', 'archive'].includes(source.role)))
      throw Error('Origem de projeto inválida.');
    if (
      !Array.isArray(files) ||
      files.length > 40000 ||
      !Array.isArray(changes) ||
      changes.some(
        c => !source || !allowed.has(c.path) || !within(source.root, c.path) || typeof c.text !== 'string',
      )
    )
      throw Error('Plano de exportação inválido.');
    const provider = file => [...sources.values()].find(s => s.files.some(f => f.path === file.path)),
      sameAsDisk = file =>
        fs.readFile(file.path).then(
          bytes => decodeText(bytes).text === file.text,
          () => false,
        );
    for (const file of files) {
      if (file.path && !allowed.has(file.path)) throw Error('Recurso não autorizado: ' + file.relative);
      if (
        file.text !== undefined &&
        (typeof file.text !== 'string' ||
          file.text.length > 32 * 1048576 ||
          (!file.path && !/^ui\/.+\.jsonc?$/i.test(file.relative)))
      )
        throw Error('Conteúdo de exportação inválido.');
      if (!file.path && file.text === undefined) throw Error('Recurso sem origem.');
      // Vanilla sem edição continua dependência do jogo. A edição sai pelo texto, sem ler a origem.
      if (
        file.path &&
        provider(file)?.role === 'vanilla' &&
        (file.text === undefined || (await sameAsDisk(file)))
      )
        throw Error(
          'Arquivo vanilla sem edição fica de fora, porque o jogo já tem esse arquivo. Edite antes de exportar: ' +
            file.relative,
        );
    }
    return {
      sourceRoot: source?.root,
      mount: source?.mount,
      files: files.map(file => ({ ...file, root: file.path && provider(file)?.root })),
      changes,
      uiFiles,
      vanillaFiles: [...sources.values()]
        .filter(row => row.role === 'vanilla')
        .flatMap(row => row.files.map(file => file.relative)),
      title,
      includeOutside: !!includeOutside,
    };
  }
  handle('exportPreview', async request => {
    const plan = await exportPlan(request),
      summary = await require('./folder-export.cjs').exportPreview(plan);
    return { ...summary, pack: request.project ? sources.get(request.project)?.label : undefined };
  });
  handle('exportFolder', async request => {
    const plan = await exportPlan(request);
    const selection = await dialog.showOpenDialog(win, {
      title: 'Exportar UI e dependências — criar nova pasta aqui',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (selection.canceled) return null;
    const parent = await fs.realpath(selection.filePaths[0]);
    if (protectedPath(parent)) throw Error('Escolha uma pasta fora das referências protegidas.');
    return require('./folder-export.cjs').exportFolder({ ...plan, parent, name: request.title });
  });
  handle('exportZip', async request => {
    if (!['project', 'archive'].includes(sources.get(request.project)?.role))
      throw Error('Abra um pack ou crie um com Novo pack, na tela Início.');
    const { sourceRoot, changes, ...plan } = await exportPlan(request);
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(
        userFolder('documents'),
        (String(request.title || '')
          .replace(/[^\p{L}\p{N}_ -]/gu, '_')
          .trim() || 'meu_resource_pack') + '.zip',
      ),
      filters: [
        { name: 'ZIP', extensions: ['zip'] },
        { name: 'Minecraft pack', extensions: ['mcpack'] },
      ],
    });
    if (result.canceled) return null;
    if (protectedPath(result.filePath) || within(sourceRoot, result.filePath))
      throw Error('Escolha um destino fora do pack e das referências.');
    const bytes = await exportZip(sourceRoot, changes, plan);
    await atomicWrite(result.filePath, bytes).catch(error => {
      void technicalLog.write('exportZip', error);
      throw Error(
        'A exportação não foi gravada e o destino ficou como estava. Confira se há espaço em disco e se o arquivo não está aberto em outro programa: ' +
          result.filePath,
        { cause: error },
      );
    });
    return result.filePath;
  });
  handle('reindexProject', async project => {
    const source = sources.get(project);
    if (!source || !['project', 'archive'].includes(source.role)) return null;
    return folder(source.root, source.role, source.mount).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw Error('A pasta do pack não foi encontrada. Abra o pack de novo: ' + source.root, {
        cause: error,
      });
    });
  });
  handle('acceptDependency', async ({ file, text }) => {
    if (!allowed.has(file) || typeof text !== 'string') throw Error('Dependência inválida.');
    // In line with the saves, so the answer is about the file as the last save left it.
    return inFileLine(file, async () => decodeText(await fs.readFile(file)).text === text);
  });
  handle('watchResources', ({ sources: roots, documents = [] }) => {
    if (!Array.isArray(roots) || !Array.isArray(documents) || documents.length > 5000)
      throw Error('Lista de recursos inválida.');
    const known = roots.filter(root => sources.has(root)).map(root => sources.get(root));
    return resourceWatcher.sync(
      known,
      documents.filter(file => allowed.has(file)),
    );
  });
  handle('reloadResources', () => resourceWatcher.revalidate({ force: true }));
  handle('read', read);
  handle('index', async (files, { partial = false } = {}) => {
    if (!Array.isArray(files) || files.length > 5000) throw Error('Seleção de arquivos inválida.');
    return Promise.all(
      files
        .filter(f => allowed.has(f) && /\.(jsonc?|lang)$/i.test(f))
        .map(async file => {
          try {
            const { text, lossless } = decodeText(await fs.readFile(file));
            return { path: file, text, lossless, readOnly: protectedPath(file) || !lossless };
          } catch (error) {
            if (!partial) throw error;
            return indexFailure(file, error);
          }
        }),
    );
  });
  handle('diskState', async files => {
    if (!Array.isArray(files) || files.length > 5000) throw Error('Seleção de arquivos inválida.');
    return Promise.all(
      files
        .filter(file => allowed.has(file))
        .map(file =>
          diskState(file).then(
            state => ({ path: file, ...state, readOnly: protectedPath(file) || !state.lossless }),
            error => ({ path: file, error: plainError('diskState', error) }),
          ),
        ),
    );
  });
  const readableImage = file => allowed.has(file) && /\.(png|jpe?g|tga)$/i.test(file);
  const imageURL = async (file, data) => {
    if (data.length > 32 * 1024 * 1024) throw Error('Imagem maior que 32 MB.');
    if (/\.tga$/i.test(file)) return 'data:image/png;base64,' + (await tgaDecoder.toPNG(data));
    return 'data:image/' + (/\.png$/i.test(file) ? 'png' : 'jpeg') + ';base64,' + data.toString('base64');
  };
  const contentHash = data => createHash('sha256').update(data).digest('hex');
  handle('image', async file => (readableImage(file) ? imageURL(file, await fs.readFile(file)) : null));
  // Pixels and hash from a single read: a draft knows exactly which version of the file it holds.
  handle('imageSnapshot', async file => {
    if (!readableImage(file)) return null;
    const data = await fs.readFile(file);
    return { data: await imageURL(file, data), hash: contentHash(data) };
  });
  // Null means the file is gone. Any other failure is thrown, because the file may just be locked.
  handle('imageHash', async file => {
    if (!readableImage(file)) return null;
    try {
      return contentHash(await fs.readFile(file));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  });
  // Documento novo de um pack aberto nasce na pasta ui/ dele. Em pack importado, esse é o caminho até a
  // cópia de trabalho, que fica dentro da pasta de dados do aplicativo.
  async function newFileFolder(project) {
    const source = sources.get(project);
    if (!source || !['project', 'archive'].includes(source.role) || protectedPath(source.root))
      return userFolder('documents');
    const ui = path.join(source.root, 'ui'),
      hasUi = await fs.stat(ui).then(
        stat => stat.isDirectory(),
        () => false,
      );
    return hasUi ? ui : source.root;
  }
  handle('save', async request => {
    const { file, text, copy, saveAs, expected, hint, project, openElsewhere = [] } = request;
    if (typeof text !== 'string') throw Error('Texto inválido.');
    let target = file,
      base = expected,
      options;
    if (saveRoute(request, protectedPath) === 'choose') {
      const lang = /\.lang$/i.test(file || ''),
        startIn =
          saveAs && file && !protectedPath(file)
            ? path.dirname(file)
            : file
              ? userFolder('documents')
              : await newFileFolder(project);
      const result = await dialog.showSaveDialog(win, {
        defaultPath:
          hint && path.isAbsolute(hint)
            ? hint
            : path.join(startIn, path.basename(file || hint || 'minha_ui.json')),
        filters: [{ name: lang ? 'Minecraft LANG' : 'JSON UI', extensions: lang ? ['lang'] : ['json'] }],
      });
      if (result.canceled) return null;
      target = await fs
        .realpath(result.filePath)
        .catch(async () =>
          path.join(await fs.realpath(path.dirname(result.filePath)), path.basename(result.filePath)),
        );
      if (protectedPath(target)) throw Error('As referências são somente leitura. Escolha outra pasta.');
      if (!copy && openElsewhere.some(other => sameFile(other, target)))
        throw Error(
          'Não salvo: este arquivo já está aberto em outra aba. Feche aquela aba ou escolha outro nome. · ' +
            path.basename(target),
        );
      // The document's own file, picked again, stays a normal save: same check, same encoding.
      if (!file || !sameFile(file, target)) {
        base = undefined;
        options = { encoding: 'utf-8' };
      }
    } else if (!allowed.has(file)) throw Error('Arquivo não autorizado.');
    let outcome;
    try {
      outcome = await atomicSave(target, text, base, options);
    } catch (error) {
      if (error.code !== 'EXTERNAL_CHANGE') throw error;
      return { conflict: true, path: target, name: path.basename(target), ...error.disk };
    }
    allowed.add(target);
    recent.add(target);
    await recentFiles.record(target).catch(() => {});
    return { path: target, name: path.basename(target), text, backupFailed: !!outcome.backupError };
  });
  handle('recents', () => [...recent]);
  handle('recentEntries', () => recentFiles.list());
  handle('recentThumbnail', ({ file, image }) => recentFiles.thumbnail(file, image));
  handle('removeRecent', file => {
    recent.delete(file);
    return recentFiles.remove(file);
  });
  handle('openRecent', async file => {
    const physical = await recentFiles.resolve(file);
    allowed.add(physical);
    return read(physical);
  });
  handle('openRequested', file => {
    if (!/\.(jsonc?|lang)$/i.test(file))
      throw Error(
        'Não foi possível abrir: por aqui o aplicativo abre só arquivos .json, .jsonc e .lang. Para pastas e pacotes, use Abrir pack ou Abrir ZIP / MCPACK / MCADDON. · ' +
          path.basename(file),
      );
    return read(file);
  });
  handle('closeSaved', () => closeGuard.closeSaved());
  handle('closeDiscarded', () => closeGuard.closeDiscarded());
  handle('fullScreen', async value => {
    value = !!value;
    if (win.isFullScreen() === value) return value;
    await new Promise(resolve => {
      const event = value ? 'enter-full-screen' : 'leave-full-screen';
      let timer;
      const done = () => {
        clearTimeout(timer);
        win.removeListener(event, done);
        resolve();
      };
      win.once(event, done);
      timer = setTimeout(done, 1500);
      win.setFullScreen(value);
    });
    return value;
  });
  handle('vanillaSound', async event => {
    for (const samples of await vanillaRoots()) {
      const sound = await require('./vanilla-sounds.cjs').vanillaSound(event, {
        samples,
        userData: app.getPath('userData'),
        script: path.join(__dirname, 'decode-vanilla.ps1'),
      });
      if (sound) return sound;
    }
    return null;
  });
  handle('clickSound', async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Som do botão', extensions: ['ogg', 'wav', 'mp3'] }],
    });
    if (result.canceled) return null;
    const file = result.filePaths[0];
    const data = await fs.readFile(file);
    if (data.length > 16 * 1024 * 1024) throw Error('Som maior que 16 MB.');
    return {
      name: path.basename(file),
      data:
        'data:audio/' +
        (/\.wav$/i.test(file) ? 'wav' : /\.mp3$/i.test(file) ? 'mpeg' : 'ogg') +
        ';base64,' +
        data.toString('base64'),
    };
  });
  win = new BrowserWindow({
    icon: path.join(
      __dirname,
      'dist',
      'branding',
      process.platform === 'win32' ? 'app-icon.ico' : 'icon-512.png',
    ),
    show: process.env.STUDIO_TEST !== '1',
    width: 1550,
    height: 980,
    minWidth: 1050,
    minHeight: 680,
    backgroundColor: '#10151e',
    title: 'Bedrock UI Manager',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenuBarVisibility(false);
  win.on('focus', () => void resourceWatcher.revalidate());
  win.webContents.on('before-input-event', (event, input) => {
    if (
      codeFocused &&
      input.type === 'keyDown' &&
      input.alt &&
      !input.control &&
      [' ', 'Space', 'Spacebar'].includes(input.key)
    ) {
      event.preventDefault();
      win.webContents.send('code-completion');
    }
  });
  win.webContents.on('render-process-gone', (_event, details) => {
    rendererWatch.gone(details).catch(error => technicalLog.write('renderer', error));
  });
  win.webContents.on('did-finish-load', () => rendererWatch.back());
  win.on('close', event => {
    if (rendererWatch.closing(event, closeGuard.dirty)) return;
    closeGuard.onClose(event);
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  await migrateRendererStorage({
    contents: win.webContents,
    session: session.defaultSession,
    userData: app.getPath('userData'),
    oldPage: pathToFileURL(path.join(interfaceFolder, 'storage-bridge.html')).href,
    newPage: new URL('storage-bridge.html', appEntry).href,
  }).catch(error => console.error('Dados de preferências não copiados:', error));
  if (win.isDestroyed()) return;
  win.webContents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {
    // -3 é navegação cancelada, não falha.
    if (isMainFrame && code !== -3)
      failToOpen(
        'A tela do aplicativo não carregou (' +
          description +
          ').\n\nFeche e abra de novo. Se o problema continuar, baixe o programa de novo.',
      );
  });
  win.loadURL(appEntry).catch(() => {});
  // Em segundo plano e só agora: abrir o aplicativo não espera a limpeza, e um erro de início não fecha o
  // processo com ela em andamento.
  void vanillaLibrary.cleanInterrupted().catch(error => console.error(error));
});
app.on('window-all-closed', () => app.quit());
// Erro antes de a janela existir deixaria o processo aberto e sem interface nenhuma.
process.on('unhandledRejection', error => {
  console.error(error);
  if (win) return;
  dialog.showErrorBox('O Bedrock UI Manager não conseguiu iniciar', String(error?.stack || error));
  app.exit(1);
});
