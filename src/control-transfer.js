import { get, keyOf } from './model.js';
import { scope, evaluate } from './expression.js';
import { uniqueName } from './operations.js';
import { gestureLocks } from './gesture-edit.js';
import { localPropertiesPatch } from './local-property.js';
import { textureReference } from './resources.js';

const qualified = (ref, context) => (ref.includes('.') ? ref : context.namespace + '.' + ref);
// Em `factory`, control_name aponta para uma definição. Numa operação de `modifications`, é
// o nome de um irmão da lista, e dependência nenhuma.
const referenceKey = (key, owner) =>
  key === 'grid_item_template' || (key === 'control_name' && owner.operation === undefined);
export function minimalSelection(nodes) {
  const keys = new Set(nodes.map(n => n.key));
  return nodes.filter(n => {
    for (let p = n.parent; p?.key; p = p.parent) if (keys.has(p.key)) return false;
    return true;
  });
}

// A bounded dependency graph shared by the transfer UI and its export report.
// It follows real references; paths/text/localization keys are never guessed
// from a screen's filename or from the add-on's name.
export function controlGraph(entries, registry, { source = () => null, maxDefinitions = 2000 } = {}) {
  const definitions = new Map(),
    references = [],
    textures = new Map(),
    runtime = new Set(),
    missing = new Set(),
    dynamic = new Set(),
    parameters = new Map(),
    variants = new Map();
  const visit = (name, value, context, inherited = {}, isEntry = false) => {
    const vars = scope(inherited, value),
      origin = source(context);
    const reference = (raw, kind) => {
      let ref = evaluate(raw, vars);
      if (typeof ref !== 'string' || /[#$()]/.test(ref)) {
        dynamic.add(String(raw));
        return;
      }
      let alias = String(raw).replace(/^@/, '');
      const seen = new Set();
      while (/^\$[\w.]+$/.test(alias) && !seen.has(alias)) {
        seen.add(alias);
        parameters.set(context.namespace + '\0' + alias, qualified(ref.replace(/^@/, ''), context));
        alias = vars[alias];
      }
      ref = ref.replace(/^@/, '');
      const id = qualified(ref, context),
        target = registry.lookup(ref, context);
      references.push({ id, kind, from: context.namespace + '.' + name.split('@')[0] });
      if (!target) {
        missing.add(id);
        return;
      }
      const local = scope(vars, target.value),
        symbols = [...new Set(JSON.stringify(target.value).match(/\$[\w.]+/g) || [])],
        variant = JSON.stringify(symbols.map(name => [name, evaluate(name, local)]));
      let states = variants.get(id);
      if (!states) variants.set(id, (states = new Set()));
      if (states.has(variant)) return;
      if (states.size >= 64)
        throw Error('A definição ' + id + ' excede 64 contextos de parâmetros; divida a composição.');
      states.add(variant);
      if (!definitions.has(id)) {
        if (definitions.size >= maxDefinitions)
          throw Error('Dependências excedem o limite de ' + maxDefinitions + ' definições.');
        const row = {
          id,
          name: target.name,
          value: structuredClone(target.value),
          context: target.data,
          source: source(target.data),
        };
        definitions.set(id, row);
      }
      visit(target.name, target.value, target.data, vars);
    };
    if (name.includes('@')) reference(name.slice(name.indexOf('@') + 1), 'inheritance');
    const scan = obj => {
      if (!obj || typeof obj !== 'object') return;
      for (const [key, value] of Object.entries(obj)) {
        if (key === 'controls' && Array.isArray(value)) {
          for (const entry of value)
            for (const [child, raw] of Object.entries(entry || {}))
              if (raw && typeof raw === 'object') visit(child, raw, context, vars);
          continue;
        }
        if (typeof value === 'string') {
          const resolved = evaluate(value, vars);
          if (value.startsWith('@')) reference(value, 'animation');
          else if (typeof resolved === 'string' && referenceKey(key, obj)) reference(resolved, 'control');
          if (textureReference(resolved, key))
            textures.set(resolved, { reference: resolved, source: origin });
          for (const symbol of value.match(/#[\w.]+/g) || []) runtime.add(symbol);
        } else if (value && typeof value === 'object') scan(value);
      }
    };
    scan(value);
  };
  for (const entry of entries) visit(entry.name, entry.value, entry.context, entry.vars || {}, true);
  return {
    definitions,
    references,
    textures,
    parameters,
    runtime: [...runtime],
    missing: [...missing],
    dynamic: [...dynamic],
  };
}

export function captureControls(document, nodes, registry, options = {}) {
  const selected = minimalSelection(nodes);
  if (!selected.length) throw Error('Selecione ao menos um controle.');
  const entries = selected.map(node => {
    if (node.path.some(p => p === '$factory' || p === '$preview'))
      throw Error('Instância gerada: copie o template ou o contêiner da coleção.');
    const context = node.editable ? document.data : node.context,
      value = get(context, node.editable ? node.path : node.originPath || node.path);
    if (!value || typeof value !== 'object')
      throw Error('A origem estrutural de ' + node.runtimeName + ' não está disponível.');
    const raw = structuredClone(value),
      provided = new Set(
        Object.keys(raw)
          .filter(k => k.startsWith('$'))
          .map(k => k.split('|')[0]),
      ),
      pending = [node.name, JSON.stringify(node.raw)];
    // Capture inherited template parameters, preserving their expressions. Never
    // capture #runtime values or current simulated text as an exported constant.
    while (pending.length) {
      for (const symbol of String(pending.pop()).match(/\$[\w.]+/g) || []) {
        if (provided.has(symbol)) continue;
        provided.add(symbol);
        if (symbol in node.vars) {
          raw[symbol] = structuredClone(node.vars[symbol]);
          pending.push(JSON.stringify(node.vars[symbol]));
        }
      }
    }
    return {
      name: node.name,
      value: raw,
      context,
      vars: node.vars,
      geometry: { x: node.x, y: node.y, w: node.w, h: node.h, layer: node.layer, locks: gestureLocks(node) },
      path: node.path,
      key: node.key,
    };
  });
  const graph = controlGraph(entries, registry, options);
  return { version: 1, namespace: document.data.namespace, sourcePath: document.path, entries, graph };
}

function rewrite(value, context, remap, registry, parameters = new Map(), property = '') {
  const ref = raw => {
    if (/[#$()]/.test(raw)) return raw;
    const at = raw.startsWith('@') ? '@' : '',
      name = raw.replace(/^@/, ''),
      id = qualified(name, context);
    return at + (remap.get(id) || id);
  };
  if (Array.isArray(value)) return value.map(v => rewrite(v, context, remap, registry, parameters, property));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => {
        const index = key.indexOf('@'),
          next = index < 0 ? key : key.slice(0, index + 1) + ref(key.slice(index + 1));
        const sibling = key === 'control_name' && !referenceKey(key, value);
        return [next, rewrite(v, context, remap, registry, parameters, sibling ? '' : key.split('|')[0])];
      }),
    );
  if (
    typeof value === 'string' &&
    (/^@[\w.]+$/.test(value) ||
      ['grid_item_template', 'control_name', 'next'].includes(property) ||
      parameters.has(context.namespace + '\0' + property))
  )
    return ref(value);
  return value;
}

export function pasteControls(
  document,
  parent,
  payload,
  registry,
  { mode = 'include', geometry = 'visual', shift = [10, 10] } = {},
) {
  if (!payload?.entries?.length || !parent?.path)
    throw Error('Copie controles e escolha um contêiner de destino.');
  if (
    (parent.value?.grid_item_template && !parent.raw?.controls?.length) ||
    (parent.value?.factory && !parent.raw?.controls?.length)
  )
    throw Error(
      'O destino gera controles dinamicamente. Cole em um painel ou no template da coleção, preservando grid_item_template/factory.',
    );
  if (payload.graph.missing.length) throw Error('Referências ausentes: ' + payload.graph.missing.join(', '));
  // Destino herdado não tem declaração aqui: a lista vem da herança e a colagem entra como override.
  const raw = get(document.data, parent.path) || (parent.editable === false ? {} : null);
  if (!raw) throw Error('Materialize a instância local do destino antes de colar.');
  const inherited = parent.value?.controls,
    list = structuredClone(raw.controls || inherited || []);
  if (!Array.isArray(list)) throw Error('O destino usa uma lista dinâmica de controls; não substituída.');
  const namespace = document.data.namespace;
  if (!namespace) throw Error('O arquivo de destino precisa ter namespace.');
  const patches = [],
    remap = new Map(),
    reused = new Set(),
    definitionNames = new Set(Object.keys(document.data).map(n => n.split('@')[0]));
  for (const [id, definition] of payload.graph.definitions) {
    const found = registry.lookup(id, document.data),
      localDefinition = Object.entries(document.data).find(
        ([name, value]) =>
          name.split('@')[0] === id.split('.').at(-1) &&
          JSON.stringify(value) === JSON.stringify(definition.value),
      );
    if (mode === 'link' || definition.source?.role === 'vanilla') {
      if (!found) throw Error('Dependência externa não carregada: ' + id);
      continue;
    }
    if (localDefinition && definition.context.namespace === namespace) {
      remap.set(id, namespace + '.' + localDefinition[0].split('@')[0]);
      reused.add(id);
      continue;
    }
    const base = id.replaceAll('.', '_'),
      name = uniqueName(base, definitionNames);
    definitionNames.add(name);
    remap.set(id, namespace + '.' + name);
  }
  for (const [id, definition] of payload.graph.definitions) {
    const ref = remap.get(id);
    if (!ref || reused.has(id)) continue;
    const name = ref.slice(namespace.length + 1);
    if (Object.hasOwn(document.data, name)) continue;
    const inherited = definition.name.includes('@')
      ? '@' +
        rewrite(
          '@' + definition.name.split('@')[1],
          definition.context,
          remap,
          registry,
          payload.graph.parameters,
        ).slice(1)
      : '';
    patches.push({
      path: [name + inherited],
      value: rewrite(definition.value, definition.context, remap, registry, payload.graph.parameters),
    });
  }
  const names = new Set(list.flatMap(entry => Object.keys(entry).map(name => name.split('@')[0]))),
    inserted = [],
    keptGeometry = [];
  // DES-20: "Preservar aparência" mantém o lugar na tela, contado a partir do novo pai.
  // A cópia anda `shift` para não cobrir o original; o recorte volta exatamente ao lugar.
  // Sem a posição do pai (destino fora da prévia), vale o canto do pai, como antes.
  const placed = Number.isFinite(parent.x) && Number.isFinite(parent.y),
    origin = placed
      ? { x: parent.x, y: parent.y }
      : {
          x: Math.min(...payload.entries.map(e => e.geometry.x)),
          y: Math.min(...payload.entries.map(e => e.geometry.y)),
        },
    step = payload.cut && placed ? [0, 0] : shift;
  const maxLayer = Math.max(0, ...(parent.kids || []).map(n => n.layer - (parent.layer || 0)));
  for (const [i, entry] of payload.entries.entries()) {
    const name = uniqueName(
      Object.keys(rewrite({ [entry.name]: {} }, entry.context, remap, registry, payload.graph.parameters))[0],
      names,
    );
    names.add(name.split('@')[0]);
    const value = rewrite(entry.value, entry.context, remap, registry, payload.graph.parameters);
    value.layer = maxLayer + 1 + i;
    delete value.grid_position;
    // Valor dinâmico não vira pixels: a cópia fica com a geometria que foi escrita.
    const { locks } = entry.geometry,
      dynamic = [...new Set([...locks.offset, ...locks.size].filter(Boolean))];
    if (geometry === 'visual' && dynamic.length)
      keptGeometry.push(entry.name.split('@')[0] + ': ' + dynamic.join(', '));
    else if (geometry === 'visual') {
      Object.assign(value, {
        anchor_from: 'top_left',
        anchor_to: 'top_left',
        size: [entry.geometry.w, entry.geometry.h],
        offset: [
          Math.round((entry.geometry.x - origin.x + step[0]) * 100) / 100,
          Math.round((entry.geometry.y - origin.y + step[1]) * 100) / 100,
        ],
      });
    }
    if (['grid', 'stack_panel'].includes(parent.value?.type)) {
      if (!locks.offset.some(Boolean)) value.offset = [0, 0];
      if (parent.value.type === 'grid') {
        const cols = Math.max(1, Number(parent.value.grid_dimensions?.[0]) || 1),
          used = new Set(
            list.map((entry, index) => {
              const v = Object.values(entry)[0],
                p = v.grid_position || [index % cols, Math.floor(index / cols)];
              return p.join(',');
            }),
          );
        let index = 0;
        while (used.has([index % cols, Math.floor(index / cols)].join(','))) index++;
        value.grid_position = [index % cols, Math.floor(index / cols)];
      }
    }
    inserted.push([...parent.path, 'controls', list.length, name]);
    list.push({ [name]: value });
  }
  patches.push(...localPropertiesPatch(document, parent, { controls: list }));
  return {
    patches,
    inserted,
    keptGeometry,
    dependencies: [...remap],
    resources: [...payload.graph.textures.keys()],
    runtime: payload.graph.runtime,
    dynamic: payload.graph.dynamic,
  };
}

export function cutControls(document, nodes) {
  const selected = minimalSelection(nodes);
  if (selected.some(n => !n.editable))
    throw Error(
      'Recortar exige instâncias locais; crie uma sobrescrita antes de remover controles herdados.',
    );
  const patches = [],
    groups = new Map();
  for (const n of selected) {
    if (n.path.length === 1) {
      patches.push({ path: n.path, value: undefined });
      continue;
    }
    const p = n.path.slice(0, -2),
      id = keyOf(p);
    if (!groups.has(id)) groups.set(id, { path: p, indices: new Set() });
    groups.get(id).indices.add(n.path.at(-2));
  }
  for (const group of groups.values())
    patches.push({
      path: group.path,
      value: get(document.data, group.path).filter((_, i) => !group.indices.has(i)),
    });
  return patches;
}
