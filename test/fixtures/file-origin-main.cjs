// Abre uma página em file://, como o aplicativo fazia antes do protocolo próprio. O teste grava nela o
// localStorage e o IndexedDB de uma instalação antiga.
const { app, BrowserWindow } = require('electron');
app.whenReady().then(() => new BrowserWindow({ show: false }).loadFile(process.env.STUDIO_TEST_PAGE));
