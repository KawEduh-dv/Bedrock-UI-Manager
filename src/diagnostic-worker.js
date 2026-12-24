import { Document, Registry, attachNamespace } from './model.js';
import { diagnoseDocument } from './diagnostic-engine.js';
let registry, assets;
self.onmessage = ({ data }) => {
  try {
    if (data.type === 'init') {
      registry = new Registry();
      registry.set(data.documents);
      assets = {
        paths: new Map(data.paths.map(path => [path, true])),
        textureSpellings: new Map(data.spellings),
        locale: data.locale,
      };
      self.postMessage({ id: data.id, ready: true });
      return;
    }
    const doc = new Document({ text: data.text, name: data.name }),
      r = new Registry();
    attachNamespace(doc.data, data.namespace);
    r.set([
      ...(doc.data ? [doc.data] : []),
      ...registry.documents.filter((d, index) => index !== data.index),
    ]);
    const start = performance.now(),
      issues = diagnoseDocument(doc, r, assets);
    self.postMessage({ id: data.id, issues, elapsedMs: performance.now() - start });
  } catch (error) {
    self.postMessage({ id: data.id, error: error.message });
  }
};
