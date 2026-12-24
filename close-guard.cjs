// Decide o que acontece quando a janela pede para fechar. Quem sabe o que há para
// perder é o renderer: o processo principal guarda só o último aviso dele e, antes
// de perguntar, pede que ele confirme o que ainda está pendente na tela.
const fallback = {
  message: 'Há alterações não salvas.',
  detail: 'Salve, descarte as alterações desta sessão ou continue editando.',
  buttons: ['Salvar e fechar', 'Descartar e fechar', 'Continuar editando'],
};
const SAVE = 0,
  DISCARD = 1,
  KEEP = 2;

class CloseGuard {
  // `save` recebe o pedido de salvar ao renderer e decide se ainda dá para fazê-lo.
  constructor({ window, dialog, timeoutMs = 1500, save = send => send() }) {
    this.window = window;
    this.dialog = dialog;
    this.timeoutMs = timeoutMs;
    this.save = save;
    this.dirty = false;
    this.asking = false;
    this.sequence = 0;
    this.waiting = null;
    this.discarding = null;
  }
  setDirty(value) {
    this.dirty = !!value;
  }
  onClose(event) {
    if (!this.dirty) return;
    // A janela caiu: sobrou só o que já está nos rascunhos, e nada mais pode ser salvo por ela.
    if (this.window().webContents.isCrashed?.()) return;
    event.preventDefault();
    if (this.asking) return;
    this.asking = true;
    void this.ask()
      .catch(() => {})
      .finally(() => {
        this.asking = false;
      });
  }
  // Sem resposta do renderer dentro do prazo, vale o último aviso: pergunta do mesmo jeito.
  rendererState() {
    return new Promise(resolve => {
      const id = ++this.sequence,
        finish = state => {
          clearTimeout(timer);
          this.waiting = null;
          resolve(state);
        },
        timer = setTimeout(() => finish(null), this.timeoutMs);
      this.waiting = { id, finish };
      this.window().webContents.send('close-request', id);
    });
  }
  answer(state) {
    if (state?.id === this.waiting?.id) this.waiting?.finish(state);
  }
  async ask() {
    const state = await this.rendererState(),
      win = this.window();
    if (win.isDestroyed()) return;
    if (state?.dirty === false) {
      win.destroy();
      return;
    }
    const result = await this.dialog.showMessageBox(win, {
      type: 'question',
      message: state?.message || fallback.message,
      detail: state?.detail || fallback.detail,
      buttons: state?.buttons || fallback.buttons,
      defaultId: SAVE,
      cancelId: KEEP,
    });
    if (win.isDestroyed()) return;
    if (result.response === SAVE) await this.save(() => win.webContents.send('save-close'));
    else if (result.response === DISCARD) await this.discard(win);
  }
  // O renderer limpa a recuperação antes da janela sumir; travado, ele não segura o fechamento.
  discard(win) {
    return new Promise(resolve => {
      const finish = () => {
          clearTimeout(timer);
          this.discarding = null;
          if (!win.isDestroyed()) win.destroy();
          resolve();
        },
        timer = setTimeout(finish, this.timeoutMs);
      this.discarding = finish;
      win.webContents.send('discard-close');
    });
  }
  closeDiscarded() {
    this.discarding?.();
  }
  closeSaved() {
    if (!this.dirty) this.window().destroy();
    return !this.dirty;
  }
}
module.exports = { CloseGuard };
