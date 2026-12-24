import { parseTree, getNodeValue } from 'jsonc-parser';
import { documentLimitIssue } from './document-limits.js';
const keyOf = path => JSON.stringify(path),
  prefix = (a, b) => a.length <= b.length && a.every((v, i) => v === b[i]);
// Map decoded string offsets to source offsets, including escaped JSON names.
function span(text, node, start = 0, end = node.value.length) {
  const raw = text.slice(node.offset + 1, node.offset + node.length - 1),
    positions = [];
  for (let i = 0; i < raw.length; ) {
    const from = node.offset + 1 + i;
    if (raw[i] === '\\') {
      const length = raw[i + 1] === 'u' ? 6 : 2;
      positions.push(from);
      i += length;
    } else {
      positions.push(from);
      i++;
    }
  }
  positions.push(node.offset + node.length - 1);
  return { from: positions[start], to: positions[end] };
}
function referenceParts(value) {
  const at = value.lastIndexOf('@'),
    offset = at >= 0 ? at + 1 : 0,
    full = value.slice(offset),
    dot = full.indexOf('.');
  if (!/^[\w-]+(?:\.[\w./-]+)?$/.test(full)) return null;
  return {
    alias: at > 0 ? value.slice(0, at) : null,
    full,
    offset,
    namespace: dot >= 0 ? full.slice(0, dot) : null,
    name: dot >= 0 ? full.slice(dot + 1) : full,
    dot,
  };
}
export function scanNavigationSource(source) {
  const text = source.text ?? JSON.stringify(source.data || {}),
    errors = [],
    tree = documentLimitIssue(text) ? undefined : parseTree(text, errors, { allowTrailingComma: true }),
    namespace = (tree && getNodeValue(tree))?.namespace || source.data?.namespace,
    records = [],
    definitions = [],
    references = [],
    namespaces = [],
    aliases = [],
    uses = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1);
  const add = (row, node, start, end) => {
    const position = span(text, node, start, end);
    let low = 0,
      high = lineStarts.length;
    while (low + 1 < high) {
      const mid = (low + high) >> 1;
      if (lineStarts[mid] <= position.from) low = mid;
      else high = mid;
    }
    const line = low + 1,
      column = position.from - lineStarts[low] + 1;
    const result = { ...row, ...position, line, column, path: row.path || [], source };
    records.push(result);
    return result;
  };
  const ref = (value, node, path, control, kind) => {
    const parts = referenceParts(value);
    if (!parts) return;
    const record = {
      kind: 'reference',
      reference: parts.full,
      namespace: parts.namespace,
      name: parts.name,
      path,
      control,
      referenceType: kind,
    };
    const reference = add(record, node, parts.offset, parts.offset + parts.full.length);
    references.push(reference);
    reference.parts = [];
    if (parts.namespace)
      reference.parts.push({
        ...reference,
        kind: 'namespace-reference',
        ...span(text, node, parts.offset, parts.offset + parts.dot),
      });
    reference.parts.push({
      ...reference,
      kind: 'definition-reference',
      ...span(
        text,
        node,
        parts.offset + (parts.dot >= 0 ? parts.dot + 1 : 0),
        parts.offset + parts.full.length,
      ),
    });
    return parts;
  };
  const visit = (node, path = [], control = []) => {
    if (node?.type === 'object')
      for (const property of node.children || []) {
        const [nameNode, valueNode] = property.children,
          name = nameNode.value,
          next = [...path, name],
          root = path.length === 0,
          child = path.length >= 2 && path.at(-2) === 'controls' && typeof path.at(-1) === 'number',
          isControl =
            valueNode?.type === 'object' &&
            ((root && !name.startsWith('$') && name !== 'namespace') || child),
          owner = isControl ? next : control;
        if (root && name === 'namespace' && valueNode?.type === 'string')
          namespaces.push(
            add({ kind: 'namespace-declaration', namespace: valueNode.value, path: next }, valueNode),
          );
        if (isControl) {
          const at = name.indexOf('@'),
            alias = at >= 0 ? name.slice(0, at) : name;
          if (root)
            definitions.push(
              add(
                {
                  kind: 'definition-declaration',
                  namespace,
                  name: alias,
                  reference: namespace ? namespace + '.' + alias : alias,
                  path: next,
                  baseReference: at >= 0 ? referenceParts(name)?.full : null,
                },
                nameNode,
                0,
                alias.length,
              ),
            );
          else
            aliases.push(
              add(
                {
                  kind: 'alias-declaration',
                  name: alias,
                  path: next,
                  scope: control,
                  control: next,
                  baseReference: at >= 0 ? referenceParts(name)?.full : null,
                },
                nameNode,
                0,
                alias.length,
              ),
            );
          if (at >= 0) ref(name, nameNode, next, owner, 'inheritance');
        }
        if (
          valueNode?.type === 'string' &&
          !name.startsWith('$') &&
          (name === 'source_control_name' ||
            name.endsWith('_control') ||
            (name === 'control_name' &&
              path.at(-1) !== 'factory' &&
              getNodeValue(node)?.type !== 'factory' &&
              !valueNode.value.includes('.')))
        )
          uses.push(add({ kind: 'alias-use', name: valueNode.value, path: next, control }, valueNode));
        visit(valueNode, next, owner);
      }
    else if (node?.type === 'array')
      node.children?.forEach((value, index) => visit(value, [...path, index], control));
    else if (node?.type === 'string') {
      const prop = typeof path.at(-1) === 'number' ? path.at(-2) : path.at(-1),
        value = node.value;
      if (typeof prop === 'string' && prop.startsWith('$') && /^[A-Za-z_][\w]*\.[\w.]+$/.test(value))
        ref(value, node, path, control, 'parameter');
      else if (
        ['grid_item_template', 'next', 'anims'].includes(prop) ||
        (prop === 'control_name' &&
          (value.includes('.') ||
            path.at(-2) === 'factory' ||
            getNodeValue(node.parent?.parent)?.type === 'factory')) ||
        path.includes('control_ids') ||
        (value.startsWith('@') && ['size', 'offset', 'alpha', 'color', 'uv', 'clip'].includes(prop))
      )
        ref(value, node, path, control, 'value');
    }
  };
  if (tree) visit(tree);
  for (const use of uses) {
    const candidates = aliases.filter(alias => alias.name === use.name && prefix(alias.scope, use.control));
    const depth = candidates.reduce((deepest, alias) => Math.max(deepest, alias.scope.length), -1);
    use.targets = candidates.filter(alias => alias.scope.length === depth);
  }
  return {
    source,
    text,
    namespace,
    records,
    definitions,
    references,
    namespaces,
    aliases,
    uses,
    partial: errors.length > 0 || !tree,
  };
}
export class WorkspaceNavigationIndex {
  constructor() {
    this.files = new Map();
    this.identities = new WeakMap();
    this.serial = 0;
    this.scans = 0;
    this.revision = 0;
    this.namespaces = new Map();
    this.definitions = new Map();
    this.references = new Map();
  }
  identity(source) {
    if (source.path && !source.path.startsWith('memory:')) return source.path;
    const owner = source.document || source.data;
    if (!this.identities.has(owner)) this.identities.set(owner, 'memory:' + ++this.serial);
    return this.identities.get(owner);
  }
  change(file, add) {
    if (!file) return;
    if (add)
      file.entries = [
        ...file.namespaces.map(row => [this.namespaces, row.namespace, row]),
        ...file.definitions.map(row => [this.definitions, row.reference, row]),
        ...file.references.map(row => {
          const reference = row.namespace ? row.reference : file.namespace + '.' + row.reference;
          return [this.references, reference, { ...row, reference }];
        }),
      ];
    for (const [map, key, row] of file.entries) {
      if (add) {
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(row);
      } else {
        const rows = map.get(key)?.filter(item => item !== row) || [];
        if (rows.length) map.set(key, rows);
        else map.delete(key);
      }
    }
  }
  set(sources, { retain = false } = {}) {
    const seen = new Set();
    let changed = false;
    for (const source of sources) {
      const id = this.identity(source);
      seen.add(id);
      const previous = this.files.get(id),
        text = source.text ?? JSON.stringify(source.data || {});
      if (previous?.text === text && previous.contextNamespace === source.data?.namespace) {
        Object.assign(previous.source, source);
        continue;
      }
      this.change(previous, false);
      const current = scanNavigationSource({ ...source });
      current.id = id;
      current.contextNamespace = source.data?.namespace;
      this.files.set(id, current);
      this.change(current, true);
      this.scans++;
      changed = true;
    }
    for (const [id, file] of this.files)
      if (!retain && !seen.has(id)) {
        this.change(file, false);
        this.files.delete(id);
        changed = true;
      }
    if (changed) this.revision++;
    return this;
  }

  file(source) {
    return this.files.get(this.identity(source));
  }
  at(source, offset) {
    const file = this.file(source);
    if (!file) return null;
    const inside = row => offset >= row.from && offset < row.to;
    const declaration = [...file.definitions, ...file.aliases, ...file.namespaces].find(inside);
    if (declaration) return declaration;
    for (const reference of file.references) {
      if (
        reference.referenceType === 'parameter' &&
        !this.definitions.has(
          reference.namespace ? reference.reference : file.namespace + '.' + reference.reference,
        )
      )
        continue;
      const part = reference.parts.find(inside);
      if (part)
        return {
          ...part,
          reference: part.namespace ? part.reference : file.namespace + '.' + part.reference,
        };
    }
    return file.uses.find(inside) || null;
  }
  resolve(row) {
    if (row.kind === 'namespace-reference' || row.kind === 'namespace-declaration')
      return this.namespaces.get(row.namespace) || [];
    if (row.kind === 'alias-use') return row.targets || [];
    if (row.kind === 'alias-declaration' && row.baseReference)
      return (
        this.definitions.get(
          row.baseReference.includes('.')
            ? row.baseReference
            : this.file(row.source).namespace + '.' + row.baseReference,
        ) || []
      );
    return this.definitions.get(row.reference) || [];
  }
  uses(row) {
    if (row.kind === 'alias-declaration')
      return (
        this.file(row.source)?.uses.filter(use =>
          use.targets.some(target => keyOf(target.path) === keyOf(row.path)),
        ) || []
      );
    return this.references.get(row.reference) || [];
  }
  get partial() {
    return [...this.files.values()].filter(file => file.partial).length;
  }
}
