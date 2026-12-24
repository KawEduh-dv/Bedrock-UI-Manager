const { contextBridge, ipcRenderer } = require('electron');
const api = { platform: 'desktop', testMode: process.env.STUDIO_TEST === '1' };
// Only the message of an error reaches the page. This is how it tells what the main process
// refused, which must stay on screen, from a quick note of its own.
const refusals = new Set();
api.refused = message => refusals.has(message);
// The system code of a refusal, by its message, for the page to decide whether a read is worth
// another try (a file locked for a moment) or what happened to the file.
const failureCodes = new Map();
api.failureCode = message => failureCodes.get(message);
for (const name of [
  'clearRuntimeCache',
  'importedCopies',
  'externalTexture',
  'paletteResource',
  'renderExport',
  'behaviorSource',
  'documentation',
  'registerUi',
  'saveProjectText',
  'saveProjectUi',
  'copyResources',
  'inspectFile',
  'acceptDependency',
  'watchResources',
  'reloadResources',
  'vanillaLibrary',
  'vanillaBase',
  'gameFonts',
  'thirdPartyNotices',
  'vanillaSound',
  'derivedTexture',
  'recipeLibrary',
  'entityDefaults',
  'entityAsset',
  'library',
  'open',
  'folder',
  'samples',
  'read',
  'diskState',
  'index',
  'image',
  'imageSnapshot',
  'imageHash',
  'save',
  'recents',
  'recentEntries',
  'recentThumbnail',
  'removeRecent',
  'openRecent',
  'openRequested',
  'defaults',
  'archive',
  'addSource',
  'removeSource',
  'importImage',
  'choosePackFolder',
  'createPack',
  'exportPreview',
  'exportFolder',
  'exportZip',
  'reindexProject',
  'context',
  'closeSaved',
  'closeDiscarded',
  'saveTextureProject',
  'recovery',
  'fullScreen',
  'clickSound',
]) {
  api[name] = async (...args) => {
    const reply = await ipcRenderer.invoke(name, ...args);
    if (!reply.ok) {
      if (refusals.size > 100) refusals.clear();
      refusals.add(reply.error);
      if (failureCodes.size > 100) failureCodes.clear();
      if (reply.code) failureCodes.set(reply.error, reply.code);
      else failureCodes.delete(reply.error);
      throw Error(reply.error);
    }
    return reply.value;
  };
}
api.onResourcesChanged = callback => {
  const listener = (_event, changes) => callback(changes);
  ipcRenderer.on('resources-changed', listener);
  return () => ipcRenderer.removeListener('resources-changed', listener);
};
api.setEditorFocused = value => ipcRenderer.send('editor-focus', !!value);
api.setDirty = value => ipcRenderer.send('dirty', !!value);
api.logFailure = failure => ipcRenderer.send('log-failure', failure);
api.setLanguage = value => ipcRenderer.send('language', value);
api.onCompletion = callback => {
  ipcRenderer.on('code-completion', () => callback());
};
api.onOpenFiles = callback => {
  ipcRenderer.on('open-files', (_event, files) => callback(files));
  ipcRenderer.send('open-files-ready');
};
api.onSaveClose = callback => {
  ipcRenderer.on('save-close', () => callback());
};
api.onDiscardClose = callback => {
  ipcRenderer.on('discard-close', () => callback());
};
api.onCloseRequest = callback => {
  ipcRenderer.on('close-request', async (_event, id) => {
    ipcRenderer.send('close-state', { ...(await callback()), id });
  });
};
contextBridge.exposeInMainWorld('studio', api);
