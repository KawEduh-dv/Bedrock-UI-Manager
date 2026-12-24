const path = require('node:path');
const { Worker } = require('node:worker_threads');
/**
 * Decodes TGA images in a worker thread, because the main process also answers every call from
 * the window and a large image took it hundreds of milliseconds.
 *
 * The worker starts with the first image and stops after `idleMs` without work, so a pack without
 * TGA costs nothing and a pack with many of them starts it once.
 *
 * Example: turn the bytes of a file into a PNG for the window.
 *   const decoder = new TgaDecoder();
 *   const base64 = await decoder.toPNG(await fs.readFile(file));
 *
 * Example: release the thread on quit.
 *   app.on('before-quit', () => decoder.close());
 *
 * Warning: a corrupt image rejects with the message from tga.cjs and the worker stays. If the
 * worker itself dies, every image in progress rejects and the next call starts another one.
 */
class TgaDecoder {
  constructor({ idleMs = 15000, file = path.join(__dirname, 'tga-worker.cjs') } = {}) {
    Object.assign(this, { idleMs, file });
    this.waiting = new Map();
    this.lastId = 0;
    this.worker = null;
    this.timer = null;
  }
  toPNG(bytes) {
    clearTimeout(this.timer);
    return new Promise((resolve, reject) => {
      const id = ++this.lastId;
      this.waiting.set(id, { resolve, reject });
      this.start().postMessage({ id, bytes });
    });
  }
  start() {
    if (this.worker) return this.worker;
    const worker = new Worker(this.file);
    worker.on('message', ({ id, base64, error }) => {
      const request = this.waiting.get(id);
      this.waiting.delete(id);
      if (error === undefined) request?.resolve(base64);
      else request?.reject(Error(error));
      if (!this.waiting.size) this.rest();
    });
    worker.on('error', error => this.lost(worker, error));
    worker.on('exit', () => this.lost(worker, Error('A leitura da imagem TGA foi interrompida.')));
    return (this.worker = worker);
  }
  rest() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.close(), this.idleMs);
    this.timer.unref?.();
  }
  lost(worker, error) {
    if (this.worker !== worker) return;
    this.worker = null;
    for (const { reject } of this.waiting.values()) reject(error);
    this.waiting.clear();
  }
  close() {
    clearTimeout(this.timer);
    const { worker } = this;
    if (!worker) return;
    this.lost(worker, Error('A leitura da imagem TGA foi interrompida.'));
    void worker.terminate();
  }
}
module.exports = { TgaDecoder };
