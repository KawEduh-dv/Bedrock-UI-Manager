// What the main process does when the page of the window dies or stops answering. The drafts
// live outside the page, so nothing here depends on it: the person can always reload or leave.
const texts = {
  'pt-BR': {
    gone: {
      message: 'O editor parou de funcionar.',
      detail:
        'Os arquivos no disco não foram afetados. Recarregar abre o editor de novo e traz de volta os rascunhos guardados. O que foi digitado nos últimos segundos pode não estar neles. Sair fecha o aplicativo, e os rascunhos voltam na próxima abertura.',
      memory: 'O computador ficou sem memória para o editor. Feche outros programas antes de recarregar.',
      buttons: ['Recarregar com recuperação', 'Sair'],
    },
    silent: {
      message: 'O editor não está respondendo.',
      detail:
        'Nada foi salvo. Espere mais um pouco e tente fechar de novo, ou feche agora. Os rascunhos guardados voltam na próxima abertura.',
      buttons: ['Continuar esperando', 'Fechar sem salvar'],
    },
  },
  en: {
    gone: {
      message: 'The editor stopped working.',
      detail:
        'The files on disk were not affected. Reload opens the editor again and brings back the saved drafts. What was typed in the last few seconds may not be in them. Quit closes the app, and the drafts come back the next time it opens.',
      memory: 'The computer ran out of memory for the editor. Close other programs before reloading.',
      buttons: ['Reload with recovery', 'Quit'],
    },
    silent: {
      message: 'The editor is not responding.',
      detail:
        'Nothing was saved. Wait a little longer and try closing again, or close now. The saved drafts come back the next time the app opens.',
      buttons: ['Keep waiting', 'Close without saving'],
    },
  },
};
const RELOAD = 0,
  CLOSE_NOW = 1;

class RendererWatch {
  constructor({ window, dialog, reload, gone = () => {}, timeoutMs = 3000 }) {
    this.window = window;
    this.dialog = dialog;
    this.reload = reload;
    this.notify = gone;
    this.timeoutMs = timeoutMs;
    this.down = false;
    this.asking = false;
    this.language = 'pt-BR';
  }
  get text() {
    return texts[this.language] || texts['pt-BR'];
  }
  // A clean exit is the page going away with its window, not a failure.
  async gone(details) {
    const win = this.window();
    if (details.reason === 'clean-exit' || !win || win.isDestroyed()) return;
    this.down = true;
    this.notify(details);
    if (this.asking) return;
    this.asking = true;
    try {
      const { message, detail, memory, buttons } = this.text.gone;
      const { response } = await this.dialog.showMessageBox(win, {
        type: 'error',
        message,
        detail: details.reason === 'oom' ? memory + ' ' + detail : detail,
        buttons,
        defaultId: RELOAD,
        cancelId: RELOAD,
        noLink: true,
      });
      if (win.isDestroyed()) return;
      if (response === RELOAD) this.reload();
      else win.destroy();
    } finally {
      this.asking = false;
    }
  }
  back() {
    this.down = false;
  }
  // A dead page answers nothing: the window goes, and the drafts stay for the next start. With
  // nothing to lose, a page that stopped answering is no reason to hold the window either.
  closing(event, dirty) {
    if (!this.down) {
      if (!dirty) void this.leaveIfSilent();
      return false;
    }
    event.preventDefault();
    this.window().destroy();
    return true;
  }
  async leaveIfSilent() {
    const win = this.window();
    if (!(await this.ask('true')) && !win.isDestroyed()) win.destroy();
  }
  // A stuck page never answers, so what depends on it cannot hold the window.
  ask(code) {
    if (this.down) return Promise.resolve(false);
    let timer;
    return Promise.race([
      this.window()
        .webContents.executeJavaScript(code)
        .then(
          () => true,
          () => false,
        ),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(false), this.timeoutMs);
      }),
    ]).finally(() => clearTimeout(timer));
  }
  // The text to save is in the page. Without an answer from it, the person decides.
  async saveAndClose(save) {
    const win = this.window();
    if (await this.ask('true')) return save();
    if (win.isDestroyed()) return;
    if (this.down) {
      win.destroy();
      return;
    }
    const { message, detail, buttons } = this.text.silent;
    const { response } = await this.dialog.showMessageBox(win, {
      type: 'warning',
      message,
      detail,
      buttons,
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    if (response === CLOSE_NOW && !win.isDestroyed()) win.destroy();
  }
}
module.exports = { RendererWatch, texts };
