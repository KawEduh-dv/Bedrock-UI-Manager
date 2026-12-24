// Uma variável de JSON UI passa do controle para os filhos e para a definição que ele herda.
// A chave `$x` de uma instância é a mesma variável do `$x|default` do template, e o que ela
// alcança pode estar em outro arquivo. Renomear só uma ponta desliga o parâmetro. O contrato
// reúne o que muda junto, com a mesma regra de `scope`: valor próprio esconde o de fora,
// `|default` não esconde, e quem herda substitui o que a definição escreveu.
const prefix = (a, b) => a.length <= b.length && a.every((part, i) => part === b[i]);
const same = (a, b) => a.length === b.length && prefix(a, b);
const files = new WeakMap();
let nextFile = 0;
function stamp(kind, data, path) {
  if (!files.has(data)) files.set(data, ++nextFile);
  return kind + files.get(data) + JSON.stringify(path);
}
const hidesOuterValue = row => !row.conditional && !row.key.includes('|') && row.value !== row.name;
const referenceKey = row => row.source.path + '|' + JSON.stringify(row.path);
const definitionName = (name, data) => {
  const plain = name.slice(name.lastIndexOf('@') + 1);
  return plain.includes('.') ? plain : data.namespace + '.' + plain;
};
const ownerName = (data, path) => data.namespace + '.' + String(path[0]).split('@')[0];
// Controles que contêm `path`, do mais interno ao mais externo.
function enclosing(path) {
  const sites = [];
  for (let size = path.length; size > 0; size--)
    if (typeof path[size - 1] === 'string' && (size === 1 || typeof path[size - 2] === 'number'))
      sites.push(path.slice(0, size));
  return sites;
}
function namedChildren(site, part) {
  const name = part.split('@')[0],
    found = [];
  for (const [index, entry] of (Array.isArray(site.value?.controls) ? site.value.controls : []).entries())
    for (const [key, value] of Object.entries(entry || {}))
      if (key.split('@')[0] === name)
        found.push({ data: site.data, path: [...site.path, 'controls', index, key], value });
  return found;
}

export class VariableContracts {
  constructor(index) {
    this.index = index;
    this.known = new Map();
    this.read = new Map();
    this.reach = new Map();
  }
  // Mapas de quem herda o quê. Só existem depois da primeira consulta, para não pesar em `set`.
  prepare() {
    if (this.instances) return;
    const { index } = this;
    this.instances = new Map();
    this.dynamicInstances = new Map();
    this.references = new WeakMap();
    this.byName = new Map();
    this.bases = new Map();
    this.dynamicBases = new Map();
    this.overrides = new Map();
    this.targets = new Map();
    for (const { data } of index.sources)
      for (const site of index.scan(data).instances) {
        const dynamic = site.base.includes('$'),
          names = this.possibleBases(site.base, data),
          instances = dynamic ? this.dynamicInstances : this.instances;
        (dynamic ? this.dynamicBases : this.bases).set(stamp('', data, site.path), names);
        for (const name of names) {
          if (!instances.has(name)) instances.set(name, []);
          instances.get(name).push({ data, path: site.path });
        }
      }
    for (const row of index.references) {
      let names = this.references.get(row.source.data);
      if (!names) this.references.set(row.source.data, (names = new Map()));
      if (!names.has(row.name)) names.set(row.name, []);
      names.get(row.name).push(row);
      if (!this.byName.has(row.name)) this.byName.set(row.name, []);
      this.byName.get(row.name).push(row);
    }
    // Chave pai/filho vale como declaração no controle de destino.
    for (const row of index.declarations)
      if (row.scopePath.length === 1 && String(row.scopePath[0]).includes('/'))
        for (const site of this.overrideTargets(row.source.data, row.scopePath[0])) {
          const key = stamp('', site.data, site.path);
          if (!this.overrides.has(key)) this.overrides.set(key, []);
          this.overrides.get(key).push(row);
        }
  }
  // Base que vem de variável pode ser qualquer definição atribuída a ela em algum arquivo. Isso
  // liga quase tudo a quase tudo, então só a renomeação considera esse caminho.
  possibleBases(base, data) {
    if (!base.includes('$')) return [definitionName(base, data)];
    const found = new Set(),
      seen = new Set(),
      pending = base.match(/\$[\w.]+/g) || [];
    while (pending.length) {
      const name = pending.pop();
      if (seen.has(name)) continue;
      seen.add(name);
      for (const row of this.index.byName.get(name) || [])
        if (typeof row.value === 'string')
          if (row.value.startsWith('$')) pending.push(row.value);
          else found.add(definitionName(row.value, row.source.data));
    }
    return [...found];
  }
  layers(name) {
    return this.index.registry.layers?.get(name) || [];
  }
  // Definições de onde se chega a algum uso do nome e os controles que levam até ele.
  // O resto da árvore nem precisa ser visitado.
  reaching(name, dynamic) {
    const mark = name + (dynamic ? '|dinâmico' : '');
    let found = this.reach.get(mark);
    if (found) return found;
    this.reach.set(mark, (found = { definitions: new Set(), sites: new Map() }));
    const pending = [
      ...(this.index.byName.get(name) || []).map(row => ownerName(row.source.data, row.path)),
      ...(this.byName.get(name) || []).map(row => ownerName(row.source.data, row.path)),
    ];
    while (pending.length) {
      const key = pending.pop();
      if (found.definitions.has(key)) continue;
      found.definitions.add(key);
      for (const instance of this.instancesOf(key, dynamic)) {
        const owner = ownerName(instance.data, instance.path);
        if (!found.sites.has(owner)) found.sites.set(owner, []);
        found.sites.get(owner).push(instance);
        pending.push(owner);
      }
    }
    return found;
  }
  instancesOf(definition, dynamic) {
    const fixed = this.instances.get(definition) || [];
    return dynamic ? [...fixed, ...(this.dynamicInstances.get(definition) || [])] : fixed;
  }
  overrideTargets(data, key) {
    const cache = stamp('', data, [key]);
    if (this.targets.has(cache)) return this.targets.get(cache);
    const [first, ...parts] = key.split('/');
    let sites = this.layers(data.namespace + '.' + first.split('@')[0]);
    for (const part of parts) sites = sites.flatMap(site => namedChildren(site, part));
    this.targets.set(cache, sites);
    return sites;
  }
  declaredAt(data, path, name) {
    const own = (this.index.byDataName.get(data)?.get(name) || []).filter(row => same(row.scopePath, path));
    if (!this.overrides.size) return own;
    return [...own, ...(this.overrides.get(stamp('', data, path)) || []).filter(row => row.name === name)];
  }
  // Definições que o controle herda: o texto depois do `@` e as outras camadas do mesmo nome.
  chain(data, path, dynamic) {
    const site = stamp('', data, path),
      names = [
        ...(this.bases.get(site) || []),
        ...((dynamic && this.dynamicBases.get(site)) || []),
        ...(path.length === 1 ? [ownerName(data, path)] : []),
      ];
    return names.flatMap(name =>
      this.layers(name).filter(layer => !(layer.data === data && same(layer.path, path))),
    );
  }
  // Outra declaração continua valendo se esta sair? Vale para a instância que sobrescreve o template.
  fallback(declaration) {
    this.prepare();
    const seen = new Set(),
      search = (data, path) =>
        this.chain(data, path).some(layer => {
          const mark = stamp('', layer.data, layer.path);
          if (seen.has(mark)) return false;
          seen.add(mark);
          return (
            this.declaredAt(layer.data, layer.path, declaration.name).length > 0 ||
            search(layer.data, layer.path)
          );
        });
    return search(declaration.source.data, declaration.scopePath);
  }
  of(declaration) {
    this.prepare();
    return this.known.get(declaration.id) ?? this.collect(declaration);
  }
  // Quem lê o valor desta declaração. Só desce: subir até quem a sobrescreve custa caro e
  // só a renomeação precisa disso.
  readers(declaration) {
    this.prepare();
    let rows = this.read.get(declaration.id);
    if (!rows) this.read.set(declaration.id, (rows = this.collect(declaration, true).references));
    return rows;
  }
  collect(start, onlyBelow = false) {
    const { index } = this,
      name = start.name,
      contract = { name, declarations: [], references: [], global: null },
      seen = new Set(),
      walked = new Set(),
      queue = [],
      add = row => {
        const key = row.id || referenceKey(row);
        if (seen.has(key)) return;
        seen.add(key);
        queue.push(row);
      },
      first = (kind, data, path) => {
        const mark = stamp(kind, data, path);
        if (walked.has(mark)) return false;
        walked.add(mark);
        return true;
      },
      declarations = data => index.byDataName.get(data)?.get(name) || [],
      references = data => this.references.get(data)?.get(name) || [],
      dynamic = !onlyBelow,
      reach = this.reaching(name, dynamic);
    // O valor escrito em `path` alcança o que está abaixo dele, menos o que tem valor próprio.
    const down = (data, path) => {
      if (!first('down', data, path)) return;
      const nested = declarations(data).filter(
          row => row.scopePath.length > path.length && prefix(path, row.scopePath),
        ),
        walls = nested.filter(hidesOuterValue).map(row => row.scopePath),
        open = target => !walls.some(wall => prefix(wall, target));
      for (const row of nested) if (open(row.scopePath)) add(row);
      for (const row of references(data)) if (prefix(path, row.path) && open(row.path)) add(row);
      for (const site of reach.sites.get(ownerName(data, path)) || [])
        if (
          site.data === data &&
          site.path.length > path.length &&
          prefix(path, site.path) &&
          open(site.path)
        )
          into(data, site.path, false);
    };
    // E entra no que o controle herda. Valor vindo de fora para no valor próprio da definição;
    // valor escrito no próprio controle substitui o dela.
    const into = (data, path, own) => {
      if (!first(own ? 'own' : 'into', data, path)) return;
      for (const layer of this.chain(data, path, dynamic)) {
        if (!reach.definitions.has(ownerName(layer.data, layer.path))) continue;
        const here = this.declaredAt(layer.data, layer.path, name);
        if (!own && here.some(hidesOuterValue)) continue;
        here.forEach(add);
        down(layer.data, layer.path);
        into(layer.data, layer.path, own);
      }
    };
    // Quem mais pode dar valor a `path`: os controles em volta e, no topo, quem herda a definição.
    const up = (data, path, closed) => {
      if (!first(closed ? 'closed' : 'up', data, path)) return;
      for (const site of enclosing(path)) {
        const here = this.declaredAt(data, site, name);
        here.forEach(add);
        for (const layer of this.chain(data, site, dynamic)) {
          const inherited = this.declaredAt(layer.data, layer.path, name);
          inherited.forEach(add);
          closed ||= inherited.some(hidesOuterValue);
        }
        closed ||= here.some(hidesOuterValue);
        if (site.length > 1 && closed) return;
        if (site.length > 1) continue;
        for (const instance of this.instancesOf(ownerName(data, site), dynamic))
          up(instance.data, instance.path, closed);
      }
    };
    add(start);
    while (queue.length) {
      const row = queue.pop(),
        data = row.source.data;
      if (!row.scopePath) {
        contract.references.push(row);
        contract.global ??= index.resolved.get(row)?.find(target => target.global) || null;
        if (!onlyBelow) up(data, row.path, false);
        continue;
      }
      contract.declarations.push(row);
      (index.byDeclaration.get(row.id) || []).forEach(add);
      if (row.global) {
        contract.global = row;
        continue;
      }
      const sites = [
        { data, path: row.scopePath },
        ...(row.scopePath.length === 1 && String(row.scopePath[0]).includes('/')
          ? this.overrideTargets(data, row.scopePath[0])
          : []),
      ];
      for (const site of sites) {
        down(site.data, site.path);
        into(site.data, site.path, true);
        if (!onlyBelow) up(site.data, site.path, hidesOuterValue(row));
      }
    }
    if (onlyBelow) return contract;
    for (const row of contract.declarations) this.known.set(row.id, contract);
    for (const row of contract.references) this.known.set(name + referenceKey(row), contract);
    return contract;
  }
}
