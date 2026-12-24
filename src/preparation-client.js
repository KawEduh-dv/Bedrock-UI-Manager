import { inferredNamespace } from './model.js';
import { runtimeFontSources } from './runtime-fonts.js';
const lostMessage = 'A preparação em segundo plano não conseguiu trocar dados deste documento.';
export class PreparationWorker {
  constructor() {
    this.sequence = 0;
    this.pending = new Map();
    this.documentSequence = 0;
    // Documentos que o worker vivo já tem, com o id e o namespace com que atravessaram.
    this.sent = new Map();
    this.metrics = { workers: 0, documentsSent: 0 };
  }
  cancel() {
    this.worker?.terminate();
    this.worker = null;
    this.sent = new Map();
    this.assetsKey = undefined;
    for (const job of this.pending.values())
      job.reject(new DOMException('Preparação cancelada', 'AbortError'));
    this.pending.clear();
  }
  request(message) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ ...message, id });
    });
  }
  /**
   * Deixa o worker pronto para medir `documents`, nesta ordem, que é a ordem do índice da janela.
   *
   * O worker vivo é reaproveitado (BLD-15): só atravessa o documento que ele ainda não tem, e a ordem
   * nova vai como lista de ids. Trocar de aba muda só a ordem do índice, então não reenvia nada. Fontes
   * vão só na criação do worker; traduções e metadados, só quando a revisão ou o idioma dos recursos
   * mudam.
   *
   * Exemplo: a aba ativa vem primeiro, e o resto do índice fica guardado para a próxima troca.
   *   await worker.init(selecionados, assets, registry.documents);
   * Exemplo: teste que monta o worker só com dois documentos.
   *   await worker.init([tela, base], assets);
   *
   * Aviso: documento editado no lugar, sem trocar de objeto, não é reenviado. Quem edita chama
   * cancel() (stopPreparation no app), que descarta o worker e tudo o que ele tinha.
   * Aviso: fonte nova só chega a um worker novo; o app chama cancel() quando as fontes mudam.
   *
   * @param {object[]} documents dados dos documentos, na ordem do índice
   * @param {object} assets recursos do pack (imagens, idiomas, metadados, fontes do texto)
   * @param {object[]} [retained] documentos que o worker pode guardar para depois, além de `documents`
   */
  async init(documents, assets, retained = documents) {
    const fresh = !this.worker;
    if (fresh) this.start();
    const worker = this.worker,
      keep = new Set([...retained, ...documents]),
      drop = [],
      add = [];
    for (const [data, entry] of this.sent)
      if (!keep.has(data)) {
        drop.push(entry.id);
        this.sent.delete(data);
      }
    const order = documents.map(data => {
      const namespace = data.namespace,
        inferred = inferredNamespace(data);
      let entry = this.sent.get(data);
      // O namespace herdado do pack pode mudar sem trocar o objeto: o worker precisa da cópia nova.
      if (entry && (entry.namespace !== namespace || entry.inferred !== inferred)) {
        drop.push(entry.id);
        entry = null;
      }
      if (!entry) {
        entry = { id: ++this.documentSequence, namespace, inferred };
        this.sent.set(data, entry);
        add.push({ id: entry.id, document: { ...data, namespace }, inferredNamespace: inferred });
      }
      return entry.id;
    });
    this.metrics.documentsSent += add.length;
    this.documents = documents;
    const assetsKey = assets.revision + '|' + assets.locale,
      changedAssets = fresh || assetsKey !== this.assetsKey;
    this.assetsKey = assetsKey;
    const dimensions = Object.fromEntries(
      [...assets.images]
        .filter(([, i]) => i?.naturalWidth)
        .map(([t, i]) => [t, [i.naturalWidth, i.naturalHeight]]),
    );
    const syntax = documents.flatMap((data, index) => {
      const file = assets.documentSources.get(data);
      return file && !assets.syntax.has(data) ? [{ index, text: file.text }] : [];
    });
    let reply;
    try {
      reply = await this.request({
        type: 'init',
        syntax,
        add,
        drop,
        order,
        fonts: fresh ? this.fonts() : undefined,
        dimensions,
        translations: changedAssets
          ? { ...assets.languages.get('en_US'), ...assets.languages.get(assets.locale) }
          : undefined,
        metadata: changedAssets ? [...assets.metadata] : undefined,
      });
    } catch (error) {
      // Sem resposta, não dá para saber o que o worker guardou: o próximo pedido começa num worker novo.
      if (this.worker === worker) this.cancel();
      throw error;
    }
    for (const { index, tree } of reply.syntax || []) assets.syntax.set(documents[index], tree);
  }
  start() {
    this.worker = new Worker(new URL('./preparation-worker.js', import.meta.url), { type: 'module' });
    this.metrics.workers++;
    const failAll = message => {
      for (const job of this.pending.values()) job.reject(Error(message));
      this.pending.clear();
    };
    // A message nested too deep to cross arrives empty, in either direction. Whoever is waiting has
    // to hear about it: the file would stay on the Preparing dialog forever.
    this.worker.onmessage = ({ data }) => {
      if (!data || data.lost) return failAll(lostMessage);
      const job = this.pending.get(data.id);
      if (!job) return;
      this.pending.delete(data.id);
      data.error ? job.reject(Error(data.error)) : job.resolve(data);
    };
    this.worker.onmessageerror = () => failAll(lostMessage);
    this.worker.onerror = event => failAll(event.message);
  }
  fonts() {
    const fonts = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
          const family = rule.style.getPropertyValue('font-family').replaceAll(/["']/g, ''),
            src = rule.style.getPropertyValue('src'),
            url = src.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
          if (url) fonts.push({ family, url: new URL(url, sheet.href || location.href).href });
        }
      } catch {}
    }
    fonts.push(...runtimeFontSources());
    return fonts;
  }
  async layout(message) {
    // Os índices da resposta valem para a ordem deste pedido, mesmo que outro init chegue antes dela.
    const documents = this.documents,
      result = await this.request({ ...message, type: 'layout' }),
      scene = result.scene;
    for (const n of scene.items) {
      n.context = documents[n.context];
      if (typeof n.data === 'number') n.data = documents[n.data];
      for (const origin of Object.values(n.origins || {})) origin.data = documents[origin.data];
      for (const origin of n.controlOrigins || []) origin.data = documents[origin.data];
    }
    for (const n of scene.items.slice().sort((a, b) => a.depth - b.depth))
      if (n.vars) Object.setPrototypeOf(n.vars, n.parent?.vars || null);
    for (const n of scene.bindingNodes || [])
      if (n.vars && n.parent?.vars) Object.setPrototypeOf(n.vars, n.parent.vars);
    for (const track of scene.animationTracks || []) track.context = documents[track.context];
    return result;
  }
}
