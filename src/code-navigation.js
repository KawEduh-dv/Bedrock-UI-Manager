import { planSymbolRename } from './symbol-rename.js';
import { WorkspaceNavigationIndex } from './navigation-index.js';
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
const hints = {
  'alias-declaration': 'Encontrar usos desta instância',
  'definition-declaration': 'Encontrar todos os usos da definição',
  'namespace-reference': 'Abrir declaração do namespace',
  'definition-reference': 'Ir para definição',
  'namespace-declaration': 'Ver arquivos deste namespace',
  'alias-use': 'Abrir instância local',
};
export class CodeNavigation {
  constructor(host) {
    this.host = host;
    this.index = new WorkspaceNavigationIndex();
    this.backStack = [];
    this.forwardStack = [];
    this.metrics = { queries: 0, indexMs: 0 };
  }
  token(position) {
    const source = this.host.source();
    if (!source) return null;
    this.index.set([source], { retain: true });
    const row = this.index.at(source, position);
    return row ? { ...row, title: 'Ctrl+clique · ' + hints[row.kind] } : null;
  }
  async refresh() {
    const start = performance.now(),
      sources = this.host.sources();
    for (let i = 0; i < sources.length; i += 16) {
      this.index.set(sources.slice(i, i + 16), { retain: true });
      if (i + 16 < sources.length) await new Promise(resolve => setTimeout(resolve, 0));
    }
    this.index.set(sources);
    this.metrics.indexMs = performance.now() - start;
    this.metrics.queries++;
  }
  async run(position, action = 'auto') {
    const source = this.host.source(),
      text = source?.text,
      query = (this.query = (this.query || 0) + 1);
    await this.refresh();
    if (query !== this.query) return false;
    if (this.host.source()?.document !== source?.document || source?.document?.text !== text)
      throw Error('O documento mudou durante a indexação; repita a navegação.');
    const row = this.index.at(this.host.source(), position);
    if (!row) return false;
    const uses =
        action === 'uses' ||
        (action === 'auto' && ['definition-declaration', 'alias-declaration'].includes(row.kind)),
      results = uses ? this.index.uses(row) : this.index.resolve(row),
      title = uses
        ? (row.kind === 'alias-declaration' ? 'Usos locais de ' : 'Referências de ') +
          (row.reference || row.name)
        : (row.kind.startsWith('namespace') ? 'Namespace: ' : 'Definição: ') +
          (row.namespace && row.kind.startsWith('namespace') ? row.namespace : row.reference || row.name);
    if (!uses && results.length === 1) this.open(results[0]);
    else this.results(title, results, { local: row.kind === 'alias-declaration' });
    return true;
  }
  async rename(position) {
    const source = this.host.source(),
      text = source?.text;
    await this.refresh();
    if (this.host.source()?.document !== source?.document || source?.document?.text !== text)
      throw Error('O documento mudou durante a indexação.');
    const row = this.index.at(this.host.source(), position);
    if (!row) throw Error('Selecione uma definição, namespace ou instância resolvível.');
    const dialog = el('dialog');
    dialog.className = 'studio-tool';
    dialog.ariaLabel = 'Renomear símbolo';
    const name = el('input'),
      list = el('ul'),
      status = el('p');
    name.value = row.kind.startsWith('namespace') ? row.namespace : row.name;
    name.ariaLabel = 'Novo nome do símbolo';
    let changes = null,
      reviewed = '';
    const apply = el('button', 'Aplicar renomeação');
    apply.disabled = true;
    const close = () => {
      dialog.close();
      dialog.remove();
      this.host.focus();
    };
    const review = el('button', 'Revisar alterações');
    review.onclick = () => {
      try {
        changes = planSymbolRename(this.index, row, name.value, this.host.documentFor);
        reviewed = name.value;
        list.replaceChildren(
          ...changes.map(change =>
            el('li', change.document.name + ' · ' + change.references.length + ' alterações'),
          ),
        );
        status.textContent =
          'Somente declarações e referências estruturais serão alteradas. Os arquivos permanecem não salvos até você salvar ou exportar.';
        apply.disabled = !changes.length;
      } catch (error) {
        changes = null;
        list.replaceChildren();
        apply.disabled = true;
        status.textContent = error.message;
      }
    };
    name.oninput = () => {
      changes = null;
      list.replaceChildren();
      apply.disabled = true;
    };
    apply.onclick = () => {
      try {
        if (!changes || name.value !== reviewed) throw Error('Revise as alterações primeiro.');
        this.host.commitRename(changes);
        close();
      } catch (error) {
        status.textContent = error.message;
        apply.disabled = true;
      }
    };
    dialog.append(
      el('h2', 'Renomear símbolo'),
      name,
      review,
      list,
      status,
      apply,
      el('p', 'F2 · Undo/Redo inclui todos os documentos desta operação.'),
    );
    const cancel = el('button', 'Cancelar');
    cancel.onclick = close;
    dialog.append(cancel);
    dialog.oncancel = () => queueMicrotask(() => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    name.focus();
    name.select();
  }
  open(row) {
    if (row.source.document && row.source.document.text !== row.source.text)
      throw Error('O documento mudou. Atualize os resultados antes de navegar.');
    const previous = this.host.capture();
    this.host.open(row);
    this.backStack.push(previous);
    if (this.backStack.length > 80) this.backStack.shift();
    this.forwardStack.length = 0;
  }
  history(direction) {
    const from = direction < 0 ? this.backStack : this.forwardStack,
      to = direction < 0 ? this.forwardStack : this.backStack;
    if (!from.length) return false;
    const current = this.host.capture();
    while (from.length) {
      const previous = from.pop();
      if (this.host.restore(previous) === false) continue;
      to.push(current);
      return true;
    }
    return false;
  }
  results(title, rows, { local = false } = {}) {
    this.close(false);
    const dialog = el('dialog');
    dialog.className = 'code-navigation-results';
    dialog.setAttribute('aria-label', title);
    const heading = el('h2', title),
      search = el('input');
    search.type = 'search';
    search.placeholder = 'Buscar arquivo ou controle…';
    search.ariaLabel = 'Filtrar referências';
    const status = el('p'),
      list = el('div'),
      spacer = el('div'),
      close = el('button', 'Fechar');
    list.className = 'code-navigation-list';
    list.tabIndex = 0;
    list.setAttribute('role', 'listbox');
    list.ariaLabel = 'Resultados de navegação';
    spacer.className = 'code-navigation-spacer';
    list.append(spacer);
    dialog.append(heading, search, status, list, close);
    document.body.append(dialog);
    this.dialog = dialog;
    this.rows = rows;
    const sourceLines = new WeakMap(),
      snippet = row => {
        if (!sourceLines.has(row.source)) sourceLines.set(row.source, row.source.text.split('\n'));
        return sourceLines.get(row.source)[row.line - 1]?.trim().slice(0, 220) || '';
      };
    let filtered = rows,
      active = 0;
    const rowHeight = 84,
      activate = () => {
        const row = filtered[active];
        if (!row) return;
        try {
          this.close(false);
          this.open(row);
        } catch (error) {
          this.host.error(error.message);
        }
      },
      render = () => {
        spacer.style.height = filtered.length * rowHeight + 'px';
        spacer.replaceChildren();
        const start = Math.max(0, Math.floor(list.scrollTop / rowHeight) - 2),
          end = Math.min(filtered.length, start + Math.ceil((list.clientHeight || 340) / rowHeight) + 4);
        for (let i = start; i < end; i++) {
          const row = filtered[i],
            source = row.source,
            path = source.path || source.name || 'Documento sem caminho',
            button = el('button');
          button.type = 'button';
          button.setAttribute('role', 'option');
          button.setAttribute('aria-selected', String(i === active));
          button.tabIndex = -1;
          button.id = 'code-navigation-row-' + i;
          button.style.top = i * rowHeight + 'px';
          button.title = path + ' · ' + (source.pack || source.role || 'projeto');
          button.append(
            el(
              'strong',
              (row.reference || row.name || row.namespace || row.kind) + ' · ' + row.line + ':' + row.column,
            ),
            el(
              'small',
              ({
                'inheritance': 'Herança',
                'value': 'Valor',
                'alias-use': 'Uso de instância',
                'definition-declaration': 'Definição',
                'namespace-declaration': 'Namespace',
              }[row.referenceType || row.kind] ||
                row.referenceType ||
                row.kind) +
                ' · ' +
                path +
                ' · ' +
                (source.pack || source.role || 'projeto'),
            ),
            el('code', snippet(row)),
          );
          button.onclick = () => {
            active = i;
            activate();
          };
          spacer.append(button);
        }
        list.setAttribute('aria-activedescendant', 'code-navigation-row-' + active);
        status.textContent =
          filtered.length +
          ' resultado(s)' +
          (this.index.partial ? ' · ' + this.index.partial + ' arquivo(s) com sintaxe parcial' : '') +
          (!rows.length
            ? local
              ? ' · Nenhum uso resolvível deste alias no escopo local.'
              : ' · Nenhuma referência resolvível encontrada.'
            : '');
      };
    const move = delta => {
      active = Math.max(0, Math.min(filtered.length - 1, active + delta));
      if (active * rowHeight < list.scrollTop) list.scrollTop = active * rowHeight;
      else if ((active + 1) * rowHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = (active + 1) * rowHeight - list.clientHeight;
      render();
    };
    search.oninput = () => {
      const term = search.value.toLocaleLowerCase();
      filtered = rows.filter(row =>
        [row.source.path, row.source.name, row.reference, row.name, row.namespace, row.control?.join('/')]
          .join(' ')
          .toLocaleLowerCase()
          .includes(term),
      );
      active = 0;
      list.scrollTop = 0;
      render();
    };
    list.onscroll = render;
    dialog.onkeydown = event => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        move(event.key === 'ArrowDown' ? 1 : -1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        activate();
      }
    };
    close.onclick = () => this.close();
    dialog.oncancel = event => {
      event.preventDefault();
      this.close();
    };
    dialog.showModal();
    render();
    search.focus();
  }
  close(focus = true) {
    if (this.dialog) {
      this.dialog.close();
      this.dialog.remove();
      this.dialog = null;
    }
    if (focus) this.host.focus();
  }
}
