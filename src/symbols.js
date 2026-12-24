// Index JSON values, including nested modifications. Do not interpret comments as usages.
export function scanSymbols(data, prefix = []) {
  const records = [];
  const tokens = (text, path, kind) => {
    for (const m of String(text).matchAll(/[#\$][\w.]+/g)) records.push({ symbol: m[0], path, kind });
  };
  function visit(value, path) {
    if (typeof value === 'string')
      tokens(
        value,
        path,
        ['binding_name', 'binding_name_override', 'target_property_name'].includes(path.at(-1))
          ? 'binding'
          : 'referência',
      );
    else if (value && typeof value === 'object')
      for (const [key, v] of Object.entries(value)) {
        const next = [...path, Array.isArray(value) ? Number(key) : key];
        if (/^[#$]/.test(key)) tokens(key, next, key.startsWith('$') ? 'declaração' : 'propriedade');
        visit(v, next);
      }
  }
  let start = data;
  for (const k of prefix) start = start?.[k];
  visit(start, prefix);
  return records;
}
export function referencedDefinitions(data, lookup) {
  const found = new Set();
  function ref(text) {
    const match = String(text).match(/@([\w.]+)$/);
    if (match) {
      const definition = lookup(match[1], data);
      if (definition) found.add(definition.data);
    }
  }
  function visit(value) {
    if (typeof value === 'string') ref(value);
    else if (value && typeof value === 'object')
      for (const [k, v] of Object.entries(value)) {
        ref(k);
        visit(v);
      }
  }
  visit(data);
  return found;
}
export class SymbolBrowser {
  constructor(host) {
    this.host = host;
    this.page = 0;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'symbol-browser';
    const title = document.createElement('h2');
    title.textContent = 'Bindings e variáveis · usos no JSON';
    this.scope = document.createElement('select');
    for (const [label, key] of [
      ['Arquivo atual', 'file'],
      ['Arquivo e dependências @', 'dependencies'],
      ['Projeto inteiro', 'project'],
      ['Controle selecionado', 'selection'],
    ])
      this.scope.append(new Option(label, key));
    this.search = document.createElement('input');
    this.search.placeholder = 'Buscar #binding ou $variável';
    this.search.setAttribute('aria-label', 'Buscar usos no JSON');
    this.list = document.createElement('div');
    this.list.className = 'symbol-list';
    this.count = document.createElement('p');
    const note = document.createElement('p');
    note.textContent =
      'Bindings do motor não são declarados no pack. Ausência de declaração não significa erro. A lista inclui propriedades e referências em modifications e controles aninhados.';
    this.previous = this.button('Anterior', () => {
      this.page = Math.max(0, this.page - 1);
      this.render();
    });
    this.next = this.button('Próxima', () => {
      this.page++;
      this.render();
    });
    this.dialog.append(
      title,
      note,
      this.scope,
      this.search,
      this.count,
      this.list,
      this.previous,
      this.next,
      this.button('Fechar', () => this.dialog.close()),
    );
    document.body.append(this.dialog);
    this.scope.onchange = this.search.oninput = () => {
      this.page = 0;
      this.render();
    };
  }
  button(text, fn) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = fn;
    return b;
  }
  open() {
    this.page = 0;
    this.render();
    this.dialog.showModal();
  }
  render() {
    const current = this.host.current(),
      scope = this.scope.value;
    let docs = [current.data];
    if (scope === 'project') docs = this.host.documents();
    if (scope === 'dependencies') {
      const visited = new Set(docs);
      for (let i = 0; i < docs.length; i++)
        for (const d of referencedDefinitions(docs[i], this.host.lookup))
          if (!visited.has(d)) {
            visited.add(d);
            docs.push(d);
          }
    }
    const prefix = scope === 'selection' ? current.path || [] : [];
    const records = docs
      .flatMap(data => scanSymbols(data, prefix).map(record => ({ ...record, data })))
      .filter(r => r.symbol.toLowerCase().includes(this.search.value.toLowerCase()));
    const pages = Math.max(1, Math.ceil(records.length / 50));
    this.page = Math.min(this.page, pages - 1);
    this.count.textContent =
      records.length +
      ' usos · ' +
      new Set(records.map(r => r.symbol)).size +
      ' símbolos · página ' +
      (this.page + 1) +
      '/' +
      pages;
    this.previous.disabled = !this.page;
    this.next.disabled = this.page >= pages - 1;
    this.list.replaceChildren();
    for (const r of records.slice(this.page * 50, this.page * 50 + 50)) {
      const row = document.createElement('div');
      row.className = 'symbol-row';
      const label = document.createElement('strong');
      label.textContent = r.symbol;
      const path = document.createElement('small');
      path.textContent = (r.data.namespace || 'sem namespace') + ' · ' + r.kind + ' · ' + r.path.join(' / ');
      row.append(
        label,
        path,
        this.button('Localizar / editar', () => {
          this.host.open(r.data, r.path);
          this.dialog.close();
        }),
      );
      this.list.append(row);
    }
  }
}
