import { Document, get, controls } from './model.js';
import { evaluate } from './expression.js';
import { VariableContracts } from './variable-contract.js';

const variable = /^\$[\w.]+$/;
const prefix = (a, b) => a.length <= b.length && a.every((part, i) => part === b[i]);
const identity = entry => entry.source.path + '|' + JSON.stringify(entry.path);
const priority = role => ({ project: 3, archive: 3, extra: 2, vanilla: 0 })[role] ?? 1;
export const protectedSource = source =>
  !!source.document?.readOnly || ['vanilla', 'extra'].includes(source.role);
export function variableValueType(value, uses = []) {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value))
    return value.length >= 3 &&
      value.length <= 4 &&
      value.every(v => typeof v === 'number' && v >= 0 && v <= 1) &&
      uses.some(row => /color/.test(String(row.path.at(-1))))
      ? 'color'
      : 'array';
  if (typeof value === 'string')
    return value.startsWith('textures/') ? 'texture' : /^[#$(@]/.test(value) ? 'expression' : 'string';
  return 'json';
}

export class VariableIndex {
  constructor() {
    this.cache = new WeakMap();
    this.scans = 0;
    this.sources = [];
    this.declarations = [];
    this.references = [];
    this.byName = new Map();
  }
  scan(data) {
    let cached = this.cache.get(data);
    if (cached) return cached;
    this.scans++;
    const declarations = [],
      references = [],
      instances = [];
    const visit = (value, path = []) => {
      if (typeof value === 'string') {
        if (value.startsWith('(') || /^\$[\w.]+$/.test(value) || value.startsWith('@$'))
          for (const name of new Set(value.match(/\$[\w.]+/g) || [])) references.push({ name, path, value });
        return;
      }
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        const part = Array.isArray(value) ? Number(key) : key,
          next = [...path, part];
        // Chave de `controls` feita só da variável lê o valor dela, que traz nome e herança do filho.
        const controlKey = variable.test(key) && typeof part === 'string' && path.at(-2) === 'controls';
        if (typeof key === 'string' && (key.includes('@') || controlKey))
          for (const name of new Set(key.match(/\$[\w.]+/g) || []))
            references.push({ name, path: next, value: key, keyReference: true });
        // O que cria um controle a partir de uma definição: herança, grid e factory.
        const base =
          typeof key === 'string' && (key.includes('@') || controlKey) && child && typeof child === 'object'
            ? key.slice(key.indexOf('@') + 1)
            : typeof child === 'string' &&
                (key === 'grid_item_template' ||
                  path.at(-1) === 'control_ids' ||
                  (key === 'control_name' && path.at(-1) === 'factory'))
              ? child
              : null;
        if (base) instances.push({ path: next, base });
        if (typeof key === 'string' && !controlKey && variable.test(key.split('|')[0])) {
          const at = path.lastIndexOf('variables'),
            conditional = at >= 0 && typeof path[at + 1] === 'number';
          declarations.push({
            name: key.split('|')[0],
            key,
            path: next,
            scopePath: conditional ? path.slice(0, at) : path,
            value: child,
            conditional,
          });
        }
        visit(child, next);
      }
    };
    visit(data);
    cached = { declarations, references, instances, definitions: controls(data) };
    this.cache.set(data, cached);
    return cached;
  }
  set(sources, registry) {
    if (
      this.registry === registry &&
      this.revision === registry.revision &&
      this.sources.length === sources.length &&
      sources.every(
        (source, i) => source.data === this.sources[i].data && source.path === this.sources[i].path,
      )
    )
      return;
    this.registry = registry;
    this.revision = registry.revision;
    this.sources = sources;
    this.declarations = [];
    this.references = [];
    this.definitions = [];
    this.byName = new Map();
    this.byData = new WeakMap();
    this.byDataName = new WeakMap();
    this.byPath = new WeakMap();
    this.inheritedScopes = new WeakMap();
    for (const source of sources) {
      const parsed = this.scan(source.data),
        global = /(?:^|[\\/])_global_variables\.json$/i.test(
          source.path?.startsWith('memory:') ? source.name : source.path || source.name || '',
        );
      const declarations = parsed.declarations.map(row => ({
        ...row,
        source,
        global,
        id: identity({ source, ...row }),
      }));
      for (const row of declarations) this.declarations.push(row);
      this.byData.set(source.data, declarations);
      const names = new Map(),
        paths = new Map();
      for (const declaration of declarations) {
        if (!names.has(declaration.name)) names.set(declaration.name, []);
        names.get(declaration.name).push(declaration);
        paths.set(JSON.stringify(declaration.path), declaration);
      }
      this.byDataName.set(source.data, names);
      this.byPath.set(source.data, paths);
      for (const row of declarations) {
        if (!this.byName.has(row.name)) this.byName.set(row.name, []);
        this.byName.get(row.name).push(row);
      }
      for (const row of parsed.references) this.references.push({ ...row, source });
      for (const row of source.data.namespace ? parsed.definitions : [])
        this.definitions.push({
          ...row,
          source,
          reference: source.data.namespace + '.' + row.name.split('@')[0],
        });
    }
    this.resolved = new Map();
    this.byDeclaration = new Map();
    this.edges = new Map();
    this.contracts = new VariableContracts(this);
    const declarationsAt = new WeakMap();
    for (const source of sources)
      declarationsAt.set(
        source.data,
        new Map((this.byData.get(source.data) || []).map(row => [JSON.stringify(row.path), row])),
      );
    for (const ref of this.references) {
      const targets = this.resolve(ref);
      this.resolved.set(ref, targets);
      for (const target of targets) {
        if (!this.byDeclaration.has(target.id)) this.byDeclaration.set(target.id, []);
        this.byDeclaration.get(target.id).push({ ...ref, ambiguous: targets.length !== 1 });
      }
      for (let size = ref.path.length; size > 0; size--) {
        const owner = declarationsAt.get(ref.source.data)?.get(JSON.stringify(ref.path.slice(0, size)));
        if (owner) {
          if (!this.edges.has(owner.id)) this.edges.set(owner.id, new Set());
          for (const target of targets)
            if (target.id !== owner.id || owner.value !== owner.name) this.edges.get(owner.id).add(target.id);
          break;
        }
      }
    }
  }
  resolve(ref) {
    const local = (this.byDataName.get(ref.source.data)?.get(ref.name) || []).filter(
      row => !row.global && prefix(row.scopePath, ref.path),
    );
    if (local.length) {
      const depth = local.reduce((deepest, row) => Math.max(deepest, row.scopePath.length), 0),
        nearest = local.filter(row => row.scopePath.length === depth);
      return nearest;
    }
    // Follow a real inherited declaration when it can be identified statically.
    for (let count = ref.path.length; count > 0; count--) {
      const key = ref.path[count - 1],
        value = get(ref.source.data, ref.path.slice(0, count));
      if (typeof key !== 'string' || !key.includes('@') || !value || typeof value !== 'object') continue;
      let scopes = this.inheritedScopes.get(ref.source.data);
      if (!scopes) this.inheritedScopes.set(ref.source.data, (scopes = new Map()));
      const scopeKey = JSON.stringify(ref.path.slice(0, count));
      let resolved = scopes.get(scopeKey);
      if (!resolved) {
        resolved = this.registry.resolve(key, value, ref.source.data);
        scopes.set(scopeKey, resolved);
      }
      const property = Object.keys(resolved.value).find(key => key.split('|')[0] === ref.name),
        origin = property && resolved.origins[property];
      if (origin) {
        const found = this.byPath.get(origin.data)?.get(JSON.stringify(origin.path));
        if (found) return [found];
      }
    }
    const globals = (this.byName.get(ref.name) || []).filter(row => row.global);
    if (!globals.length) return [];
    const rank = globals.reduce((best, row) => Math.max(best, priority(row.source.role)), -Infinity);
    return globals.filter(row => priority(row.source.role) === rank).slice(0, 1);
  }
  // Referências que leem a variável, inclusive as do template que recebe o valor da instância.
  uses(declaration) {
    const direct = this.byDeclaration.get(declaration.id) || [],
      identity = row => row.source.path + JSON.stringify(row.path),
      known = new Set(direct.map(identity));
    return [...direct, ...this.contracts.readers(declaration).filter(row => !known.has(identity(row)))];
  }
  // Tudo que precisa mudar junto com a declaração. Ver variable-contract.js.
  contract(declaration) {
    return this.contracts.of(declaration);
  }
  // A instância pode perder a chave quando a definição herdada também declara a variável.
  fallback(declaration) {
    return this.contracts.fallback(declaration);
  }
  at(data, path, name) {
    const exact = (this.byData.get(data) || []).find(
      row => row.name === name && JSON.stringify(row.path) === JSON.stringify(path),
    );
    return exact
      ? [exact]
      : this.resolve({ source: this.sources.find(row => row.data === data) || { data }, path, name });
  }
  diagnostics() {
    const rows = [];
    for (const declaration of this.declarations)
      if (!this.uses(declaration).length)
        rows.push({
          severity: 'info',
          message: 'Variável sem usos estáticos conhecidos: ' + declaration.name,
          ...declaration,
        });
    for (const ref of this.references)
      if (!this.resolved.get(ref)?.length)
        rows.push({
          severity: 'info',
          message: 'Parâmetro sem declaração estática localizada; pode vir de herança/runtime: ' + ref.name,
          ...ref,
        });
    const visiting = new Set(),
      done = new Set(),
      cycles = new Set(),
      visit = id => {
        if (visiting.has(id)) {
          cycles.add(id);
          return;
        }
        if (done.has(id)) return;
        visiting.add(id);
        for (const target of this.edges.get(id) || []) visit(target);
        visiting.delete(id);
        done.add(id);
      };
    for (const declaration of this.declarations) visit(declaration.id);
    for (const declaration of this.declarations)
      if (cycles.has(declaration.id))
        rows.push({
          severity: 'warning',
          message: 'Ciclo de variáveis: ' + declaration.name,
          ...declaration,
        });
    return rows;
  }
  rename(declaration, next, documentFor) {
    if (!variable.test(next)) throw Error('O nome deve começar por $ e conter letras, números, ponto ou _.');
    if (next === declaration.name) return [];
    if (
      declaration.global &&
      this.declarations.some(
        row =>
          !row.global &&
          row.name === declaration.name &&
          (row.value === row.name || row.key.includes('|default')),
      )
    )
      throw Error(
        'Esse nome também participa de parâmetros encaminhados/defaults de templates. Revise o contrato de escopos no JSON antes de renomear a global.',
      );
    const contract = this.contract(declaration),
      { declarations, references: uses } = contract;
    if (declaration.global ? declarations.some(row => !row.global) : contract.global)
      throw Error(
        'Esse nome também é uma variável global e está ligado a parâmetros de templates. Revise os usos no JSON antes de renomear.',
      );
    const locked = [...declarations, ...uses].find(row => protectedSource(row.source));
    if (locked)
      throw Error(
        'A renomeação atingiria um arquivo somente leitura, e o parâmetro deixaria de funcionar. Crie um override próprio antes de renomear. · ' +
          String(locked.source.name || locked.source.path)
            .split(/[\\/]/)
            .at(-1),
      );
    const taken = (row, name) =>
      this.declarations.some(
        other =>
          other.source.data === row.source.data &&
          JSON.stringify(other.scopePath) === JSON.stringify(row.scopePath) &&
          other.name === name,
      );
    if (declarations.some(row => taken(row, next)))
      throw Error('Já existe uma variável com esse nome neste escopo.');
    if (declarations.some(row => (this.byDeclaration.get(row.id) || []).some(use => use.ambiguous)))
      throw Error(
        'Há declarações condicionais/sombreadas ambíguas. Resolva essas referências no JSON antes de renomear.',
      );
    const grouped = new Map(),
      entry = source => {
        let target = grouped.get(source.data);
        if (!target) {
          const document = documentFor(source);
          if (!document?.valid) throw Error('Documento de origem indisponível ou inválido.');
          target = {
            document,
            before: document.text,
            draft: new Document({ text: document.text }),
            references: [],
            declarations: [],
          };
          grouped.set(source.data, target);
        }
        return target;
      };
    const escaped = declaration.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      pattern = new RegExp(escaped + '(?![\\w.])', 'g');
    for (const ref of uses.filter(ref => !ref.keyReference)) {
      const target = entry(ref.source);
      target.draft.edit(ref.path, ref.value.replace(pattern, next));
      target.references.push(ref.path);
    }
    // Chaves por último e de dentro para fora: a troca de uma chave muda o caminho do que está nela.
    const keys = [
      ...declarations.map(row => ({ row, name: next + row.key.slice(row.name.length) })),
      ...uses
        .filter(ref => ref.keyReference)
        .map(row => ({ row, name: row.value.replace(pattern, next), reference: true })),
    ];
    for (const { row, name, reference } of keys.sort((a, b) => b.row.path.length - a.row.path.length)) {
      const target = entry(row.source);
      target.draft.rename(row.path, name);
      target[reference ? 'references' : 'declarations'].push(row.path);
    }
    return [...grouped.values()].map(({ document, before, draft, references, declarations }) => ({
      document,
      before,
      after: draft.text,
      references,
      declarations,
    }));
  }
  effective(declaration, node, globals = {}) {
    const vars = node?.vars || globals;
    return evaluate(declaration.name, vars);
  }
}

export function normalizedUIPath(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Informe um caminho de arquivo JSON UI.');
  const path = value.replaceAll('\\', '/').replace(/^\.\//, '');
  if (
    path.startsWith('/') ||
    /^[A-Za-z]:/.test(path) ||
    path.split('/').some(part => !part || part === '.' || part === '..') ||
    !path.endsWith('.json')
  )
    throw Error('Use um caminho relativo de arquivo .json, sem .. nem caminhos absolutos.');
  return path;
}
export function registeredUIRows(data, files, sourceFor = () => null) {
  const values = data?.ui_defs;
  if (!Array.isArray(values)) throw Error('_ui_defs.json precisa conter ui_defs como lista.');
  const seen = new Set();
  return values.map((value, index) => {
    let path, error;
    try {
      path = normalizedUIPath(value);
    } catch (e) {
      error = e.message;
    }
    const identity = path?.toLowerCase(),
      duplicate = seen.has(identity);
    if (identity) seen.add(identity);
    const file = files.find(file => file.relative.replaceAll('\\', '/').toLowerCase() === identity),
      source = file && sourceFor(file),
      definitions = source?.data ? controls(source.data) : [];
    return {
      index,
      value,
      path,
      error,
      duplicate,
      file,
      exists: !!file,
      namespace: source?.data?.namespace,
      definitions,
    };
  });
}
export function registrationChange(data, path, operation = 'add', index) {
  if (!Array.isArray(data.ui_defs)) throw Error('ui_defs precisa ser uma lista.');
  const list = [...data.ui_defs];
  if (operation === 'remove') {
    if (!Number.isInteger(index) || index < 0 || index >= list.length)
      throw Error('Registro não encontrado.');
    list.splice(index, 1);
    return list;
  }
  const normalized = normalizedUIPath(path);
  if (
    list.some(
      (row, i) =>
        i !== index &&
        typeof row === 'string' &&
        row.replaceAll('\\', '/').toLowerCase() === normalized.toLowerCase(),
    )
  )
    throw Error('Esse arquivo já está registrado.');
  if (operation === 'replace') list[index] = normalized;
  else list.push(normalized);
  return list;
}

export class CrossDocumentHistory {
  constructor() {
    this.undoStack = [];
    this.redoStack = [];
  }
  apply(changes) {
    for (const change of changes)
      if (change.document.text !== change.before)
        throw Error('Um dos documentos mudou; refaça a prévia da operação.');
    for (const change of changes) change.document.setText(change.after);
    this.undoStack.push(changes);
    this.redoStack = [];
  }
  undo() {
    const changes = this.undoStack.at(-1);
    if (!changes || changes.some(change => change.document.text !== change.after)) return false;
    for (const change of changes) change.document.undo();
    this.undoStack.pop();
    this.redoStack.push(changes);
    return true;
  }
  redo() {
    const changes = this.redoStack.at(-1);
    if (!changes || changes.some(change => change.document.text !== change.before)) return false;
    for (const change of changes) change.document.redo();
    this.redoStack.pop();
    this.undoStack.push(changes);
    return true;
  }
}
