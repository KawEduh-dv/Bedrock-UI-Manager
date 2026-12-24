// Entrada de teste: abre o aplicativo de verdade e mostra um diálogo sem título, como os de main.cjs.
const { app, dialog } = require('electron');
require('../../main.cjs');
app.on('browser-window-created', (_event, window) => {
  window.webContents.once('did-finish-load', () => {
    void dialog.showMessageBox(window, { message: 'Diálogo de teste', buttons: ['Ok'] });
  });
});
