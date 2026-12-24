// Prévia In Game enquanto Alt está segurado. Pela D13, Alt também serve a gestos
// (Alt+clique, redimensionar pelo centro), então a prévia só entra depois de um tempo
// segurado sem clique nem outra tecla: `schedule` arma, `cancelPending` desarma.
export const temporaryPreviewDelay = 300;
export class TemporaryPreviewMode {
  constructor(host) {
    this.host = host;
    this.setTimer = host.setTimer || globalThis.setTimeout.bind(globalThis);
    this.clearTimer = host.clearTimer || globalThis.clearTimeout.bind(globalThis);
    this.timer = 0;
  }
  /**
   * Entra na prévia depois de `delay` ms, se `ready()` ainda disser que pode.
   *
   * Exemplo: `mode.schedule(300, () => !gestureRunning)` no keydown de Alt.
   * Exemplo: `mode.cancelPending()` no pointerdown, para Alt+clique continuar sendo clique.
   *
   * Aviso: repetir `schedule` com um agendamento pendente não reinicia a contagem.
   * Aviso: `release` também desarma o pendente, então soltar Alt antes do prazo não faz nada.
   */
  schedule(delay = temporaryPreviewDelay, ready = () => true) {
    if (this.timer || this.previous !== undefined) return;
    this.timer = this.setTimer(() => {
      this.timer = 0;
      if (ready()) this.press();
    }, delay);
  }
  get pending() {
    return !!this.timer;
  }
  cancelPending() {
    if (!this.timer) return;
    this.clearTimer(this.timer);
    this.timer = 0;
  }
  press() {
    this.cancelPending();
    if (this.previous !== undefined) return;
    this.previous = this.host.read();
    this.host.write(true).catch(error => this.host.error?.(error));
  }
  release() {
    this.cancelPending();
    if (this.previous === undefined) return;
    const previous = this.previous;
    this.previous = undefined;
    this.host.write(previous).catch(error => this.host.error?.(error));
  }
  commit() {
    this.previous = undefined;
  }
}
