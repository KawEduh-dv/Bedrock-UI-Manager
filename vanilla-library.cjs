const fs = require('node:fs/promises'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { Worker } = require('node:worker_threads');
const { within } = require('./io.cjs');
const LIBRARY_ID = /^library-[a-f0-9-]+$/;
const readIndex = async root => JSON.parse(await fs.readFile(path.join(root, 'library-index.json'), 'utf8'));
// Só índice ausente ou cortado prova que a instalação parou. Outro erro de leitura pode ser passageiro, como
// antivírus segurando o arquivo, e tratá-lo igual apagaria uma biblioteca boa.
const installationStopped = root =>
  readIndex(root).then(
    () => false,
    error => error.code === 'ENOENT' || error instanceof SyntaxError,
  );
class VanillaLibrary {
  constructor(directory) {
    this.directory = directory;
    this.state = { phase: 'idle' };
  }
  async list() {
    await fs.mkdir(this.directory, { recursive: true });
    const entries = await fs.readdir(this.directory, { withFileTypes: true }),
      libraries = [];
    for (const e of entries)
      if (e.isDirectory() && /^library-[a-f0-9-]+$/.test(e.name)) {
        try {
          const m = JSON.parse(
            await fs.readFile(path.join(this.directory, e.name, 'library-index.json'), 'utf8'),
          );
          libraries.push({ ...m, files: undefined, count: m.files.length });
        } catch {}
      }
    return libraries;
  }
  async source(id) {
    if (!/^library-[a-f0-9-]+$/.test(id)) throw Error('Biblioteca inválida.');
    const root = path.join(this.directory, id),
      m = JSON.parse(await fs.readFile(path.join(root, 'library-index.json'), 'utf8'));
    return {
      id: root,
      root,
      role: 'vanilla',
      label: m.label,
      files: m.files
        .filter(f => {
          if (typeof f.relative !== 'string' || !within(root, path.resolve(root, f.relative)))
            throw Error('Índice da biblioteca inválido.');
          return /\.(jsonc?|png|jpg|jpeg|tga|lang)$/i.test(f.relative);
        })
        .map(f => ({ ...f, path: path.join(root, f.relative), source: root, role: 'vanilla' })),
    };
  }
  async remove(id) {
    if (typeof id !== 'string' || !LIBRARY_ID.test(id)) throw Error('Biblioteca inválida.');
    if (this.worker && this.state.id === id) throw Error('Esta biblioteca ainda está sendo instalada.');
    const root = path.join(this.directory, id);
    await fs.rm(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    return root;
  }
  // O índice é gravado por último, então pasta sem índice válido é instalação que não terminou. A idade
  // protege a instalação em andamento em outra janela: quanto mais pesada, mais tempo ela demora.
  async cleanInterrupted({ maxAge = 24 * 3600000 } = {}) {
    const entries = await fs.readdir(this.directory, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    const removed = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || !LIBRARY_ID.test(entry.name)) continue;
      if (this.worker && this.state.id === entry.name) continue;
      const root = path.join(this.directory, entry.name);
      if (!(await installationStopped(root))) continue;
      if (Date.now() - (await fs.stat(root)).mtimeMs < maxAge) continue;
      await fs.rm(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
      removed.push(root);
    }
    return removed;
  }
  async start(options) {
    if (this.worker) throw Error('Já há uma importação em andamento.');
    const id = 'library-' + crypto.randomUUID(),
      destination = path.join(this.directory, id);
    await fs.mkdir(destination, { recursive: true });
    this.state = { phase: 'iniciando', id };
    this.worker = new Worker(path.join(__dirname, 'vanilla-worker.cjs'), {
      workerData: { ...options, id, destination },
    });
    this.worker.on('message', message => {
      this.state = { ...this.state, ...message };
      if (['completed', 'failed'].includes(message.phase)) {
        this.worker.terminate();
        this.worker = null;
        if (message.phase === 'failed') fs.rm(destination, { recursive: true, force: true });
      }
    });
    this.worker.on('error', e => {
      this.state = { phase: 'failed', error: e.message };
      this.worker = null;
      fs.rm(destination, { recursive: true, force: true });
    });
    return this.state;
  }
  async cancel() {
    if (this.worker) {
      const root = path.resolve(this.directory, this.state.id);
      await this.worker.terminate();
      this.worker = null;
      if (within(this.directory, root) && root !== path.resolve(this.directory))
        await fs.rm(root, { recursive: true, force: true });
      this.state = { phase: 'cancelled' };
    }
    return this.state;
  }
}
module.exports = { VanillaLibrary };
