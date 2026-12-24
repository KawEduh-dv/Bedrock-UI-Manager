import { evaluate, scope } from './expression.js';
import { rootCandidates } from './model.js';
import { canonicalTexture, textureReference } from './resources.js';

// Definitions remain owned by Registry/Resources. This index stores edges and origins only.
export class DependencyIndex {
  constructor() {
    this.cache = new WeakMap();
    this.hits = 0;
    this.builds = 0;
  }
  valid(graph, registry) {
    return graph.references.every(r => {
      const now = registry.lookup(r.reference, r.context);
      return (
        now?.value === r.target?.value &&
        now?.data === r.target?.data &&
        JSON.stringify(
          (
            registry.layers?.get(
              r.reference.includes('.') ? r.reference : r.context.namespace + '.' + r.reference,
            ) || []
          ).map(c => c.name),
        ) === JSON.stringify(r.candidates.map(c => c.name)) &&
        (
          registry.layers?.get(
            r.reference.includes('.') ? r.reference : r.context.namespace + '.' + r.reference,
          ) || []
        ).every((c, i) => c.value === r.layers[i])
      );
    });
  }
  async prepare(
    data,
    root,
    registry,
    { globals = {}, source = () => null, yieldTask = () => new Promise(r => setTimeout(r, 0)), signal } = {},
  ) {
    if (signal?.aborted) throw new DOMException('Preparação cancelada', 'AbortError');
    let roots = this.cache.get(data);
    if (!roots) {
      roots = new Map();
      this.cache.set(data, roots);
    }
    const old = roots.get(root);
    if (old && old.globals === JSON.stringify(globals) && this.valid(old, registry)) {
      this.hits++;
      return old;
    }
    const start = performance.now(),
      graph = {
        root,
        globals: JSON.stringify(globals),
        definitions: [],
        references: [],
        symbols: new Map(),
        textures: new Set(),
        cycles: [],
        files: new Map(),
        pending: [],
        status: 'preparing',
      },
      visited = new WeakMap(),
      active = new Set();
    let operations = 0;
    const abort = () => {
      if (signal?.aborted) throw new DOMException('Preparação cancelada', 'AbortError');
    };
    const visit = async (name, value, context, path, vars) => {
      abort();
      if (++operations % 48 === 0) await yieldTask();
      const id = context.namespace + '.' + name;
      if (active.has(value)) {
        graph.cycles.push({ id, path });
        return;
      }
      const previous = visited.get(value);
      if (previous?.has(context)) return;
      if (previous) previous.add(context);
      else visited.set(value, new Set([context]));
      active.add(value);
      const file = source(context);
      if (file?.path) graph.files.set(file.path, file);
      const definition = { id, name, path, context, value, file };
      graph.definitions.push(definition);
      const local = scope(vars, value);
      const ref = async (raw, location, kind) => {
        let reference = evaluate(raw, local);
        if (typeof reference !== 'string' || /[#$()]/.test(reference)) {
          graph.pending.push({ reference: raw, path: location, kind, reason: 'valor dinâmico/external' });
          return;
        }
        reference = reference.replace(/^@/, '');
        const target = registry.lookup(reference, context),
          candidates =
            registry.layers?.get(reference.includes('.') ? reference : context.namespace + '.' + reference) ||
            [];
        graph.references.push({
          reference,
          path: location,
          kind,
          context,
          target,
          layers: candidates.map(c => c.value),
          candidates: candidates.map(c => ({ name: c.name, file: source(c.data)?.path })),
        });
        if (target) await visit(target.name, target.value, target.data, target.path || [target.name], local);
        for (const candidate of candidates)
          if (candidate.value !== target?.value)
            await visit(
              candidate.name,
              candidate.value,
              candidate.data,
              candidate.path || [candidate.name],
              local,
            );
      };
      if (name.includes('@')) await ref(name.slice(name.indexOf('@') + 1), path, 'inheritance');
      const scan = async (obj, p) => {
        if (!obj || typeof obj !== 'object') return;
        for (const [key, v] of Object.entries(obj)) {
          abort();
          const location = [...p, key];
          if (key === 'controls' && Array.isArray(v)) {
            for (let i = 0; i < v.length; i++)
              for (const [child, raw] of Object.entries(v[i] || {}))
                if (raw && typeof raw === 'object')
                  await visit(child, raw, context, [...location, i, child], local);
            continue;
          }
          if (typeof v === 'string') {
            for (const symbol of v.match(/[#\$][\w.]+/g) || []) {
              if (!graph.symbols.has(symbol)) graph.symbols.set(symbol, []);
              graph.symbols.get(symbol).push({ definition: id, path: location, file: file?.path });
            }
            const resolved = evaluate(v, local);
            if (textureReference(resolved, key)) graph.textures.add(canonicalTexture(resolved));
            else if (v.startsWith('@')) await ref(v, location, 'animation');
            // Variável com ns.nome só é referência se a definição existir: button.menu_exit é evento e
            // gui.ok é chave de idioma. Definição que falta aparece onde a variável é usada.
            else if (
              typeof resolved === 'string' &&
              /^[\w]+\.[\w]+$/.test(resolved) &&
              (registry.lookup(resolved, context) || key === 'next' || key === 'control_name')
            )
              await ref(resolved, location, 'definition');
          } else if (v && typeof v === 'object') await scan(v, location);
        }
      };
      await scan(value, path);
      active.delete(value);
    };
    const entry = registry.entries(data).get(root.split('@')[0]) ||
      rootCandidates(data, registry).find(entry => entry.name === root) || {
        name: root,
        value: data[root],
        path: [root],
      };
    if (entry.value) {
      const reference = root.split('@')[0],
        target = registry.lookup(reference, data),
        candidates = registry.layers?.get(data.namespace + '.' + reference) || [];
      graph.references.push({
        reference,
        path: entry.path,
        kind: 'root-layers',
        context: data,
        target,
        layers: candidates.map(c => c.value),
        candidates: candidates.map(c => ({ name: c.name, file: source(c.data)?.path })),
      });
      await visit(entry.name, entry.value, entry.data || data, entry.path, scope(globals, data));
      for (const candidate of candidates)
        if (candidate.value !== entry.value)
          await visit(
            candidate.name,
            candidate.value,
            candidate.data,
            candidate.path || [candidate.name],
            scope(globals, data),
          );
    }
    abort();
    graph.elapsedMs = performance.now() - start;
    graph.status = graph.references.some(r => !r.target) ? 'partial' : 'ready';
    this.builds++;
    graph.serial = this.builds;
    roots.set(root, graph);
    while (roots.size > 12) roots.delete(roots.keys().next().value);
    return graph;
  }
}

export class SceneCache extends Map {
  constructor({ entries = 16, nodes = 12000 } = {}) {
    super();
    this.maxEntries = entries;
    this.maxNodes = nodes;
    this.evictions = 0;
  }
  touch(key) {
    if (!super.has(key)) return;
    const value = super.get(key);
    super.delete(key);
    super.set(key, value);
    return value;
  }
  set(key, value) {
    super.delete(key);
    super.set(key, value);
    let count = [...this.values()].reduce((s, e) => s + e.scene.items.length, 0);
    while (this.size > this.maxEntries || (count > this.maxNodes && this.size > 1)) {
      const first = this.keys().next().value;
      count -= this.get(first).scene.items.length;
      super.delete(first);
      this.evictions++;
    }
    return this;
  }
}

// No Cartesian product: initial state, independent gates and explicit native contexts only.
export function preparationStates(branches, initial = {}, extra = []) {
  const seen = new Set(),
    rows = [];
  for (const row of [
    { label: 'Inicial', values: initial },
    ...extra,
    ...branches.map(b => ({ label: b.label, values: { ...initial, ...b.values } })),
  ]) {
    const key = JSON.stringify([
      Object.entries(row.values).sort(([a], [b]) => a.localeCompare(b)),
      row.playback,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(row);
    if (rows.length >= 24) break;
  }
  return rows;
}
