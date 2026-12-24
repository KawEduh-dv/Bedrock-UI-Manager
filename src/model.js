import { parse, parseTree, printParseErrorCode, applyEdits, format, findNodeAtLocation } from 'jsonc-parser';
import { evaluate, scope } from './expression.js';
import { textLock } from './text-lock.js';
import { beyondLimits, documentLimitIssue, documentTooDeep } from './document-limits.js';
import { textPatch, applyPatch, revertPatch, patchBytes } from './text-patch.js';
import { applyModifications, declaredChain, declaredKey } from './modifications.js';
import { patchJsonText } from './json-text-edit.js';
export const object = v => v && typeof v === 'object' && !Array.isArray(v);
export const keyOf = path => JSON.stringify(path);
const inferredNamespaces = new WeakMap();
export const inferredNamespace = data => inferredNamespaces.get(data);
export function attachNamespace(data, namespace) {
  if (object(data) && !data.namespace && typeof namespace === 'string') {
    inferredNamespaces.set(data, namespace);
    Object.defineProperty(data, 'namespace', { value: namespace, enumerable: false, configurable: true });
  }
  return data;
}
// Um arquivo binário pode dar milhões de erros: a lista para aqui e as linhas saem numa passada só.
const maxSyntaxIssues = 1000;
function syntaxIssues(text, errors) {
  let line = 1,
    lineStart = 0;
  return errors.slice(0, maxSyntaxIssues).map(e => {
    for (let at; (at = text.indexOf('\n', lineStart)) >= 0 && at < e.offset; lineStart = at + 1) line++;
    return {
      severity: 'error',
      message: printParseErrorCode(e.error),
      code: printParseErrorCode(e.error),
      length: e.length,
      offset: e.offset,
      line,
      column: e.offset - lineStart + 1,
      path: [],
    };
  });
}
export function parseUI(text) {
  const beyond = documentLimitIssue(text);
  if (beyond) return { issues: [beyond], unread: true };
  const errors = [];
  let data;
  try {
    // Treat a UTF-8 BOM as whitespace, retaining original offsets and source text.
    data = parse(text.replace(/^\uFEFF/, ' '), errors, {
      allowTrailingComma: true,
      disallowComments: false,
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { issues: [documentTooDeep(text, 0)], unread: true };
  }
  const issues = syntaxIssues(text, errors);
  if (errors.length && !text.replace(/^\uFEFF/, '').trim()) {
    issues[0].code = issues[0].message = 'EmptyDocument';
    return { data, issues };
  }
  if (!errors.length && !object(data))
    issues.push({
      severity: 'error',
      message: 'O documento UI precisa ser um objeto.',
      path: [],
      offset: 0,
      line: 1,
      column: 1,
    });
  return { data, issues };
}
// O erro que impede usar um JSON do pack. Fora de ui/ a raiz pode ser uma lista, como em
// texts/languages.json, então só erro de sintaxe conta. O limite do editor não diz nada sobre o JSON.
export const packJsonIssue = (relative, parsed) =>
  parsed.issues.find(row => !beyondLimits(row) && (row.code || /^ui\//i.test(relative)));
export const packJsonMessage = (relative, issue) =>
  'JSON inválido na linha ' + issue.line + ', coluna ' + issue.column + ': ' + relative;
export function get(data, path) {
  return path.reduce((v, k) => v?.[k], data);
}
export function controls(data) {
  if (!object(data)) return [];
  return Object.entries(data)
    .filter(([name, value]) => name !== 'namespace' && !name.startsWith('$') && object(value))
    .map(([name, value]) => ({ name, value, path: [name] }));
}
export function children(node) {
  return Array.isArray(node.value?.controls)
    ? node.value.controls.flatMap((entry, i) =>
        object(entry)
          ? Object.entries(entry)
              .filter(([, v]) => object(v))
              .map(([name, value]) => ({ name, value, path: [...node.path, 'controls', i, name] }))
          : [],
      )
    : [];
}
export function walk(data) {
  const nodes = [];
  function visit(n) {
    nodes.push(n);
    children(n).forEach(visit);
  }
  controls(data).forEach(visit);
  return nodes;
}
export function rootCandidates(data, registry) {
  // Arquivo só com chaves pai/filho não tem definição própria: a composição vem do namespace.
  const own = controls(data),
    partial = own.length > 0 && own.every(n => n.name.includes('/')),
    candidates =
      inferredNamespaces.has(data) || partial
        ? [data, ...registry.documents.filter(d => d !== data && d.namespace === data.namespace)]
        : [data],
    unique = new Map();
  for (const source of candidates)
    for (const n of controls(source).filter(n => !n.name.includes('/')))
      if (!unique.has(n.name.split('@')[0])) unique.set(n.name.split('@')[0], { ...n, data: source });
  const roots = [...unique.values()].filter(n => !n.value.anim_type),
    incoming = new Set(),
    factoryTargets = new Set();
  for (const n of roots)
    if (n.value.type === 'factory')
      for (const ref of Object.values(n.value.control_ids || {}))
        if (typeof ref === 'string' && !/[$#(]/.test(ref)) {
          const target = ref.includes('@') ? ref.split('@')[1] : ref;
          if (target) factoryTargets.add(target.includes('.') ? target : data.namespace + '.' + target);
        }
  function refs(value) {
    if (typeof value === 'string') {
      if (value.includes('@')) {
        const ref = value.split('@')[1];
        if (ref && !/[$#(]/.test(ref)) incoming.add(ref);
      } else if (/^[\w]+\.[\w]+$/.test(value) && registry.lookup(value, data)) incoming.add(value);
    } else if (value && typeof value === 'object')
      for (const [key, v] of Object.entries(value)) {
        refs(key);
        refs(v);
      }
  }
  for (const n of roots) {
    refs(n.name);
    refs(n.value);
  }
  return roots
    .map(n => {
      const r = registry.resolve(n.name, n.value, n.data || data),
        v = r.value,
        content =
          typeof v.$screen_content === 'string' && !/^[#$(@]/.test(v.$screen_content)
            ? registry.lookup(v.$screen_content, data)
            : true;
      const missing = r.warnings.length + (content ? 0 : 1),
        count = children({ value: v, path: n.path }).length;
      return {
        ...n,
        type: v.type,
        missing,
        score:
          (v.type === 'screen' ? 100000 : v.type === 'factory' ? -20000 : 0) +
          (incoming.has(data.namespace + '.' + n.name.split('@')[0]) ? -10000 : 1000) +
          (factoryTargets.has(data.namespace + '.' + n.name.split('@')[0]) ? 20000 : 0) +
          Math.min(200, count) * 2 -
          missing * 200000,
      };
    })
    .sort((a, b) => b.score - a.score);
}
export function chooseRoot(data, filename, registry) {
  const candidates = rootCandidates(data, registry),
    name = String(filename || '')
      .replaceAll('\\', '/')
      .split('/')
      .at(-1)
      .replace(/\.jsonc?$/i, '');
  return (
    candidates.find(n => n.type === 'screen' && !n.missing && n.name.split('@')[0] === name)?.name ||
    candidates[0]?.name ||
    ''
  );
}
export const documentChanges = new Set();
// Teto do histórico de cada documento. Passando dele, os passos mais antigos saem de uma vez,
// para o corte não acontecer a cada tecla.
export const historyLimitBytes = 32 * 1024 * 1024;
export function protectedTargetError(document, namespace) {
  // Arquivo travado pela codificação também é readOnly, mas o motivo e a saída são outros.
  if (document?.lossless === false)
    return Object.assign(Error(textLock.edit), { code: 'text-lock', document });
  return Object.assign(
    Error(
      document.name +
        ' é uma referência protegida e não recebe edição' +
        (namespace ? ', e este pack não tem um arquivo com o namespace ' + namespace : '') +
        '. Abra no pack o arquivo de mesmo nome ou use Salvar para criar uma cópia editável.',
    ),
    { code: 'protected-target', document },
  );
}
export class Document {
  constructor({
    text,
    path = null,
    name = 'sem_titulo.json',
    readOnly = false,
    lossless = true,
    prepared,
    identity,
    formBundle,
  }) {
    this.identity = identity;
    this.formBundle = formBundle;
    this.revision = 0;
    this.prepared = prepared;
    this.text = text;
    this.saved = text;
    this.path = path;
    this.name = name;
    this.lossless = lossless;
    this.readOnly = readOnly || !lossless;
    this.undoStack = [];
    this.redoStack = [];
    this.historyBytes = 0;
    this.update();
  }
  update() {
    this.revision++;
    const result = this.prepared?.text === this.text ? this.prepared : parseUI(this.text);
    this.issues = result.issues;
    this.tree = result.tree || (result.unread ? undefined : parseTree(this.text.replace(/^\uFEFF/, ' ')));
    if (!result.issues.length) this.data = result.data;
    for (const changed of documentChanges) changed(this);
  }
  get valid() {
    return !this.issues.length;
  }
  get dirty() {
    return this.text !== this.saved;
  }
  setText(text, { fromDisk = false } = {}) {
    if (text === this.text) return;
    if (!this.lossless && !fromDisk) throw Error(textLock.edit);
    const patch = textPatch(this.text, text);
    this.undoStack.push(patch);
    this.historyBytes += patchBytes(patch);
    for (const dropped of this.redoStack) this.historyBytes -= patchBytes(dropped);
    this.redoStack = [];
    this.trimHistory();
    this.text = text;
    this.update();
  }
  // New bytes on disk decide the lock again: it must not outlive the bytes that caused it.
  fileChanged({ lossless = true, readOnly = false }) {
    if (lossless === this.lossless) return false;
    this.lossless = lossless;
    this.readOnly = readOnly;
    return true;
  }
  // Traz o histórico de outra sessão. Os passos valem para o texto atual.
  setHistory(undo, redo) {
    this.undoStack = undo;
    this.redoStack = redo;
    this.historyBytes = 0;
    for (const patch of [...undo, ...redo]) this.historyBytes += patchBytes(patch);
    this.trimHistory();
  }
  trimHistory() {
    if (this.historyBytes <= historyLimitBytes) return;
    let dropped = 0;
    while (dropped < this.undoStack.length - 1 && this.historyBytes > historyLimitBytes * 0.75)
      this.historyBytes -= patchBytes(this.undoStack[dropped++]);
    this.undoStack.splice(0, dropped);
  }
  edit(path, value, options) {
    if (!this.valid) throw Error('Corrija o JSON antes de editar visualmente. Seu texto foi preservado.');
    this.setText(patchJsonText(this.text, path, value, options));
  }
  // Toda gravação visual passa por aqui. A referência protegida nunca recebe nenhuma.
  editMany(patches) {
    if (this.readOnly) throw protectedTargetError(this);
    if (!this.valid) throw Error('Corrija o JSON antes de editar visualmente.');
    let text = this.text;
    for (const { path, value, isArrayInsertion } of patches)
      text = patchJsonText(text, path, value, { isArrayInsertion });
    if (parseUI(text).issues.length) throw Error('A operação produziria JSON inválido.');
    this.setText(text);
  }
  rename(path, name) {
    if (!this.valid || !name.trim()) throw Error('Identificador inválido.');
    const parent = get(this.data, path.slice(0, -1));
    if (name !== path.at(-1) && Object.hasOwn(parent, name))
      throw Error('Já existe um controle com este identificador.');
    const node = findNodeAtLocation(parseTree(this.text), path);
    const property = node?.parent;
    if (property?.type !== 'property') throw Error('Controle não encontrado.');
    const key = property.children[0];
    this.setText(
      this.text.slice(0, key.offset) + JSON.stringify(name) + this.text.slice(key.offset + key.length),
    );
    return [...path.slice(0, -1), name];
  }
  format(tabSize = 2) {
    this.setText(applyEdits(this.text, format(this.text, undefined, { insertSpaces: true, tabSize })));
  }
  undo() {
    if (this.lossless && this.undoStack.length) {
      const patch = this.undoStack.pop();
      this.redoStack.push(patch);
      this.text = revertPatch(this.text, patch);
      this.update();
    }
  }
  redo() {
    if (this.lossless && this.redoStack.length) {
      const patch = this.redoStack.pop();
      this.undoStack.push(patch);
      this.text = applyPatch(this.text, patch);
      this.update();
    }
  }
  offset(path) {
    return findNodeAtLocation(this.tree, path)?.offset || 0;
  }
}
export class Registry {
  constructor() {
    this.documents = [];
    this.indices = new WeakMap();
    this.references = new Map();
    this.registered = new WeakSet();
  }
  set(documents) {
    documents = [...new Set(documents)];
    if (this.documents.length === documents.length && this.documents.every((d, i) => d === documents[i]))
      return;
    this.revision = (this.revision || 0) + 1;
    this.documents = documents;
    this.references = new Map();
    this.layers = new Map();
    this.registered = new WeakSet(documents);
    this.pathOverrides = new Map();
    const seenOverrides = new Set();
    for (const data of documents)
      for (const [name, value] of Object.entries(data))
        if (name.includes('/') && object(value)) {
          const signature = JSON.stringify([data.namespace, name, value]);
          if (seenOverrides.has(signature)) continue;
          seenOverrides.add(signature);
          const parts = name.split('/'),
            leaf = parts.at(-1).split('@')[0],
            key = parts.map(part => part.split('@')[0]).join('/');
          if (!this.pathOverrides.has(leaf)) this.pathOverrides.set(leaf, []);
          this.pathOverrides.get(leaf).push({ parts, key, value, data, name });
        }
    for (const data of documents)
      for (const entry of this.entries(data).values()) {
        const key = data.namespace + '.' + entry.name.split('@')[0];
        if (!this.layers.has(key)) this.layers.set(key, []);
        this.layers.get(key).push({ ...entry, data });
        if (!this.references.has(key)) this.references.set(key, { ...entry, data });
      }
  }
  entries(data) {
    if (!this.indices.has(data))
      this.indices.set(
        data,
        new Map(
          controls(data)
            .filter(c => !c.name.includes('/'))
            .map(c => [c.name.split('@')[0], c]),
        ),
      );
    return this.indices.get(data);
  }
  lookup(reference, current) {
    const dot = reference.indexOf('.');
    const ns = dot < 0 ? current.namespace : reference.slice(0, dot);
    const name = dot < 0 ? reference : reference.slice(dot + 1);
    const resolved = this.references.get(ns + '.' + name);
    if (resolved && (current.namespace !== ns || this.registered.has(current))) return resolved;
    const entry = current.namespace === ns && this.entries(current).get(name);
    return entry ? { ...entry, data: current } : resolved || null;
  }
  patchInstance(result, node, context, rootData) {
    const names = node.path.filter(p => typeof p === 'string' && !['controls', '$preview'].includes(p));
    if (typeof node.path.at(-1) !== 'string') names.push(node.name);
    const aliases = names.map(name => name.split('@').map(part => part.split('.').at(-1))),
      leaf = aliases.at(-1) || [],
      patches = [...new Set(leaf.flatMap(name => this.pathOverrides?.get(name) || []))],
      chain = declaredChain(node.originPath || node.path),
      declared = chain && declaredKey(chain);
    for (const patch of patches.reverse()) {
      if (
        patch.data.namespace !== context.namespace &&
        patch.data.namespace !== rootData.namespace &&
        !names.some(n => n.includes('@' + patch.data.namespace + '.'))
      )
        continue;
      // A chave descreve onde o filho foi declarado. A instância pode ter outro
      // nome ou chegar à definição por outra herança, e continua sendo o mesmo filho.
      const tail = aliases.slice(-patch.parts.length);
      if (
        !(patch.data.namespace === context.namespace && patch.key === declared) &&
        (tail.length !== patch.parts.length ||
          !patch.parts.every((part, i) => tail[i].includes(part.split('@')[0])))
      )
        continue;
      const origins = Object.fromEntries(
        Object.keys(patch.value).map(prop => [prop, { data: patch.data, path: [patch.name, prop] }]),
      );
      result = applyModifications(
        {
          ...result,
          value: { ...result.value, ...patch.value },
          origins: { ...result.origins, ...origins },
          controlOrigins: patch.value.controls ? undefined : result.controlOrigins,
        },
        patch.value.modifications,
        patch.data,
        [patch.name],
      );
    }
    return result;
  }
  // Controle que uma chave pai/filho aponta. A chave não tem filhos próprios: as operações
  // dela valem sobre a lista desse controle, que vem das definições do namespace.
  overrideTarget(key, data) {
    const [first, ...parts] = key.split('/').map(part => part.split('@')[0]),
      root = this.lookup(first, data);
    let target = root && this.resolve(root.name, root.value, root.data),
      prefix = first;
    for (const part of parts) {
      const list = target?.value.controls,
        index = Array.isArray(list)
          ? list.findIndex(entry => Object.keys(entry || {}).some(name => name.split('@')[0] === part))
          : -1;
      if (index < 0) return null;
      const [name, value] = Object.entries(list[index]).find(([child]) => child.split('@')[0] === part),
        context = target.controlOrigins?.[index]?.data || target.origins?.controls?.data || target.context;
      prefix += '/' + part;
      target = this.resolve(name, value, context, new Set(), {}, {}, [prefix, 'controls', index, name]);
      // Chave de um nível acima também monta esta lista.
      if (data[prefix]?.modifications && prefix !== key)
        target = applyModifications(target, data[prefix].modifications, data, [prefix]);
    }
    return target;
  }
  resolve(name, value, current, seen = new Set(), inherited = {}, overrides = {}, originPath = [name]) {
    // Plain controls need no variable scope to resolve an inheritance reference they do not have.
    // Cache only their immutable source/origin description; never cache evaluated bindings or scopes.
    if (
      !name.includes('@') &&
      !value.modifications &&
      !(originPath.length === 1 && (this.layers?.get(current.namespace + '.' + name)?.length || 0) > 1)
    ) {
      this.plainResults ??= new WeakMap();
      let values = this.plainResults.get(current);
      if (!values) {
        values = new WeakMap();
        this.plainResults.set(current, values);
      }
      let paths = values.get(value);
      if (!paths) {
        paths = new Map();
        values.set(value, paths);
      }
      const key = JSON.stringify(originPath);
      let cached = paths.get(key);
      if (!cached) {
        cached = {
          value,
          origins: Object.fromEntries(
            Object.keys(value).map(prop => [prop, { data: current, path: [...originPath, prop] }]),
          ),
          context: current,
        };
        if (paths.size >= 32) paths.delete(paths.keys().next().value);
        paths.set(key, cached);
      }
      return { ...cached, warnings: [] };
    }
    let cachedOrigins;
    const localOrigins = () =>
      (cachedOrigins ??= Object.fromEntries(
        Object.keys(value).map(prop => [prop, { data: current, path: [...originPath, prop] }]),
      ));
    const vars = Object.assign(scope(inherited, value), overrides);
    const ref = evaluate(name.split('@')[1], vars);
    if (!ref) {
      let result = { value, origins: localOrigins(), context: current, warnings: [] };
      if (originPath.length === 1) {
        const layers = this.layers?.get(current.namespace + '.' + name.split('@')[0]) || [],
          index = layers.findIndex(d => d.data === current && d.value === value);
        if (index >= 0) {
          const lower = layers.slice(index + 1).find(d => JSON.stringify(d.value) !== JSON.stringify(value));
          if (lower) {
            const base = this.resolve(
              lower.name,
              lower.value,
              lower.data,
              seen,
              inherited,
              overrides,
              lower.path,
            );
            result = {
              ...base,
              value: { ...base.value, ...value },
              origins: { ...base.origins, ...localOrigins() },
              context: value.controls ? current : base.context,
              controlOrigins: value.controls ? undefined : base.controlOrigins,
            };
          }
        }
      }
      const target =
        originPath.length === 1 && value.modifications && name.includes('/')
          ? this.overrideTarget(name, current)
          : null;
      if (Array.isArray(target?.value.controls))
        result = {
          ...result,
          value: { ...result.value, controls: target.value.controls },
          origins: { ...result.origins, controls: target.origins?.controls },
          controlOrigins: target.controlOrigins,
        };
      return applyModifications(result, value.modifications, current, originPath);
    }
    if (seen.has(ref) || seen.size > 40)
      return { value, context: current, warnings: ['Herança circular: ' + ref] };
    const base = this.lookup(ref, current);
    if (!base) return { value, context: current, warnings: ['Referência não resolvida: ' + ref] };
    const result = this.resolve(
      base.name,
      base.value,
      base.data,
      new Set([...seen, ref]),
      vars,
      overrides,
      base.path,
    );
    return applyModifications(
      {
        value: { ...result.value, ...value },
        origins: { ...result.origins, ...localOrigins() },
        controlOrigins: value.controls ? undefined : result.controlOrigins,
        context: value.controls ? current : result.context,
        warnings: [...result.warnings],
      },
      value.modifications,
      current,
      originPath,
    );
  }
}
export const demo = {
  namespace: 'minha_ui',
  main: {
    type: 'panel',
    size: [320, 200],
    controls: [
      {
        background: {
          type: 'image',
          texture: 'textures/ui/dialog_background_hollow_1',
          size: ['100%', '100%'],
          layer: -1,
        },
      },
      {
        title: {
          type: 'label',
          text: 'Bedrock UI Manager',
          size: [280, 24],
          offset: [0, 18],
          anchor_from: 'top_middle',
          anchor_to: 'top_middle',
          color: [0.45, 1, 0.76],
          font_size: 'large',
        },
      },
      {
        description: {
          type: 'label',
          text: 'Sua próxima interface começa aqui.',
          size: [280, 20],
          offset: [0, -15],
        },
      },
      {
        'action@common_buttons.light_text_button': {
          size: [160, 28],
          offset: [0, 40],
          '$button_text': 'Criar algo novo',
          '$pressed_button_name': 'button.studio_demo',
        },
      },
    ],
  },
};
// Boas-vindas sem a base vanilla: sem textura e sem referência do jogo, que só a base resolve. Sem
// isso, o exemplo abria com o tabuleiro magenta, o botão invisível e cinco avisos (UX-18).
export const standaloneDemo = {
  namespace: 'minha_ui',
  main: {
    type: 'panel',
    size: [320, 200],
    controls: [
      {
        title: {
          type: 'label',
          text: 'Bedrock UI Manager',
          size: [280, 24],
          offset: [0, 18],
          anchor_from: 'top_middle',
          anchor_to: 'top_middle',
          color: [0.45, 1, 0.76],
          font_size: 'large',
        },
      },
      {
        description: {
          type: 'label',
          text: 'Sua próxima interface começa aqui.',
          size: [280, 20],
          offset: [0, -15],
        },
      },
      {
        hint: {
          type: 'label',
          text: 'Texturas e botões do jogo aparecem depois de instalar a base vanilla.',
          size: [280, 30],
          offset: [0, 30],
          color: [0.8, 0.8, 0.8],
        },
      },
    ],
  },
};
export const templates = {
  panel: { type: 'panel', size: [160, 100] },
  label: { type: 'label', text: 'Novo texto', size: [120, 20], color: [1, 1, 1] },
  image: { type: 'image', texture: 'textures/ui/white', size: [32, 32] },
  button: {
    type: 'button',
    size: [120, 24],
    controls: [{ text: { type: 'label', text: 'Botão', size: ['100%', '100%'] } }],
  },
  stack_panel: { type: 'stack_panel', orientation: 'vertical', size: [160, 100], controls: [] },
  grid: { type: 'grid', size: [160, 100], grid_dimensions: [4, 3], controls: [] },
};
