import { parseTree } from 'jsonc-parser';
import { canonicalTexture, formatTranslation } from './resources.js';
import { Document, Registry, attachNamespace, inferredNamespace } from './model.js';
import { layout } from './layout.js';
import { useTextContext } from './text.js';
let registry, documents, dimensions, translations, animationAssets;
// Documentos recebidos, por id. Ficam entre um init e outro: trocar de aba manda só a ordem (BLD-15).
const pool = new Map();
// Um pedido de cada vez, na ordem de chegada: o init espera as fontes, e o layout seguinte precisa delas.
let queue = Promise.resolve();
self.onmessageerror = () => self.postMessage({ lost: true });
self.onmessage = event => (queue = queue.then(() => handle(event)));
async function handle({ data: message }) {
  // Uma mensagem que não pôde ser lida chega vazia. Sem resposta, a abertura ficaria esperando para sempre.
  if (!message) {
    self.postMessage({ lost: true });
    return;
  }
  try {
    if (message.type === 'init') {
      for (const id of message.drop || []) pool.delete(id);
      for (const { id, document, inferredNamespace: inferred } of message.add || []) {
        if (inferred) {
          delete document.namespace;
          attachNamespace(document, inferred);
        }
        pool.set(id, document);
      }
      documents = (message.order || []).map(id => pool.get(id));
      if (documents.some(d => !d)) throw Error('Documento ausente na preparação em segundo plano');
      registry = new Registry();
      registry.set(documents);
      if (message.metadata) {
        const metadata = new Map(message.metadata);
        animationAssets = { textureMetadata: t => metadata.get(canonicalTexture(t)) || {} };
      }
      registry.animationAssets = animationAssets;
      dimensions = message.dimensions;
      if (message.translations) translations = message.translations;
      if (message.fonts) {
        if (!self.fonts || typeof OffscreenCanvas === 'undefined')
          throw Error('Medição tipográfica no worker indisponível');
        await Promise.allSettled(
          message.fonts.map(async font => {
            const face = new FontFace(font.family, font.data ?? `url("${font.url}")`);
            await face.load();
            self.fonts.add(face);
          }),
        );
        useTextContext(new OffscreenCanvas(1, 1).getContext('2d'));
      }
      const syntax = (message.syntax || []).map(({ index, text }) => ({
        index,
        tree: parseTree(text.replace(/^\uFEFF/, ' ')),
      }));
      self.postMessage({ id: message.id, ready: true, syntax });
      return;
    }
    const started = performance.now(),
      options = message.options,
      inventory = message.inventory;
    dimensions = message.dimensions || dimensions;
    let context = documents[message.document],
      activeRegistry = registry;
    if (message.patches) {
      const draft = new Document({ text: message.text });
      draft.editMany(message.patches);
      attachNamespace(draft.data, inferredNamespace(context));
      context = draft.data;
      activeRegistry = new Registry();
      activeRegistry.set(documents.map((d, i) => (i === message.document ? context : d)));
      activeRegistry.animationAssets = registry.animationAssets;
    }
    const scene = layout(
      context,
      message.root,
      activeRegistry,
      message.width,
      message.height,
      message.globals,
      {
        ...options,
        textureSize: t => dimensions[canonicalTexture(t)] || null,
        inventory: (c, i) => inventory.get(c + '|' + Number(i)),
        translate: (key, parameters = []) => formatTranslation(translations[key] ?? key, parameters),
      },
    );
    // Structured clone drops object prototypes. Materialize the root scope once;
    // the client restores each child scope's parent link without flattening every node.
    for (const root of scene.items.filter(node => node.depth === 0))
      for (const key in root.vars)
        if (!Object.hasOwn(root.vars, key))
          Object.defineProperty(root.vars, key, {
            value: root.vars[key],
            writable: true,
            enumerable: true,
            configurable: true,
          });
    // The renderer reattaches source identities; instances are never new source documents.
    for (const n of scene.items) {
      n.context = n.context === context ? message.document : documents.indexOf(n.context);
      if (n.data) n.data = documents.indexOf(n.data);
      n.origins = Object.fromEntries(
        Object.entries(n.origins || {}).map(([key, origin]) => [
          key,
          { ...origin, data: origin.data === context ? message.document : documents.indexOf(origin.data) },
        ]),
      );
      n.controlOrigins = n.controlOrigins?.map(origin => ({
        ...origin,
        data: origin.data === context ? message.document : documents.indexOf(origin.data),
      }));
    }
    for (const track of scene.animationTracks || []) track.context = documents.indexOf(track.context);
    self.postMessage({ id: message.id, scene, elapsedMs: performance.now() - started });
  } catch (error) {
    self.postMessage({ id: message.id, error: error.message });
  }
}
