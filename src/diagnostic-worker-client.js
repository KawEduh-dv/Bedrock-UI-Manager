export class DiagnosticWorker {
  constructor() {
    this.sequence = 0;
    this.pending = new Map();
    this.metrics = { analyses: 0, elapsedMs: 0 };
  }
  cancel() {
    this.worker?.terminate();
    this.worker = null;
    for (const job of this.pending.values())
      job.reject(new DOMException('Diagnóstico cancelado', 'AbortError'));
    this.pending.clear();
  }
  request(message) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...message, id });
    });
  }
  async prepare(registry, assets) {
    const key = registry.revision + '|' + assets.revision;
    if (this.key === key && this.worker) return;
    this.cancel();
    this.documents = registry.documents;
    this.worker = new Worker(new URL('./diagnostic-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      const job = this.pending.get(data.id);
      if (!job) return;
      this.pending.delete(data.id);
      data.error ? job.reject(Error(data.error)) : job.resolve(data);
    };
    this.worker.onerror = e => {
      for (const job of this.pending.values()) job.reject(Error(e.message));
      this.pending.clear();
    };
    await this.request({
      type: 'init',
      documents: registry.documents.map(d => ({ ...d, namespace: d.namespace })),
      paths: [...assets.paths.keys()],
      spellings: [...assets.textureSpellings],
      locale: assets.locale,
    });
    this.key = key;
  }
  async analyze(document) {
    const result = await this.request({
      type: 'analyze',
      text: document.text,
      name: document.name,
      namespace: document.data?.namespace,
      index: this.documents.indexOf(document.data),
    });
    this.metrics.analyses++;
    this.metrics.elapsedMs += result.elapsedMs;
    return result.issues;
  }
}
