const path = require('node:path');

// What the person asked to open on the command line. Switches belong to Electron and Chromium,
// and in development the first argument left is the app folder, not a file.
function requestedFiles(argv, { development = false, cwd = process.cwd() } = {}) {
  const paths = argv.slice(1).filter(argument => !argument.startsWith('-'));
  return (development ? paths.slice(1) : paths).map(file => path.resolve(cwd, file));
}
// The window that is already open comes to the person, wherever it was left.
function focusWindow(win) {
  if (!win || win.isDestroyed()) return false;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  return true;
}
// A request can arrive while the editor is still starting or reloading, so it waits here until
// the editor says it is listening.
class OpenRequests {
  constructor(deliver) {
    this.deliver = deliver;
    this.files = [];
    this.listening = false;
  }
  add(files) {
    this.files.push(...files);
    this.flush();
  }
  listen() {
    this.listening = true;
    this.flush();
  }
  pause() {
    this.listening = false;
  }
  flush() {
    if (this.listening && this.files.length) this.deliver(this.files.splice(0));
  }
}
module.exports = { OpenRequests, focusWindow, requestedFiles };
