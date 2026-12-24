import { applyQuickFix, controlDependencies } from './diagnostic-engine.js';
import { plainFailure } from './toast-area.js';
import { exportSeverityText, problemsStatusText } from './severity-counts.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
export class ProblemsPanel {
  constructor(host) {
    this.host = host;
    this.dialog = el('dialog');
    this.dialog.className = 'studio-tool problems-panel';
    this.dialog.setAttribute('aria-label', 'Problemas e Diagnósticos');
    document.body.append(this.dialog);
    this.generation = 0;
    this.logs = [];
    window.addEventListener('error', e => this.log(e.message));
    window.addEventListener('unhandledrejection', e => this.log(e.reason?.message || String(e.reason)));
  }
  button(text, run) {
    const b = el('button', text);
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => (this.status.textContent = plainFailure(e)));
    return b;
  }
  log(message) {
    this.logs.push({ time: new Date().toISOString(), message });
    if (this.logs.length > 200) this.logs.shift();
  }
  async open() {
    this.dialog.replaceChildren();
    this.status = el('p');
    this.status.setAttribute('role', 'status');
    this.list = el('section');
    this.list.className = 'problem-list';
    this.search = el('input');
    this.search.placeholder = 'Buscar arquivo, controle ou problema';
    this.search.setAttribute('aria-label', 'Buscar problemas');
    this.severity = el('select');
    this.severity.setAttribute('aria-label', 'Filtrar gravidade');
    for (const value of ['all', 'error', 'warning', 'info'])
      this.severity.append(
        new Option({ all: 'Todos', error: 'Erros', warning: 'Avisos', info: 'Informações' }[value], value),
      );
    this.file = el('select');
    this.file.setAttribute('aria-label', 'Filtrar arquivo');
    this.file.append(new Option('Todos os arquivos abertos', ''));
    for (const doc of this.host.documents()) this.file.append(new Option(doc.name, doc.path || doc.name));
    this.search.oninput = this.severity.onchange = this.file.onchange = () => this.render();
    const tools = el('div');
    tools.className = 'tool-row';
    tools.append(
      this.search,
      this.severity,
      this.file,
      this.button('Atualizar diagnósticos', () => this.refresh()),
      this.button('Copiar relatório', () => navigator.clipboard.writeText(this.report())),
      this.button('Próximo erro', () => this.next()),
    );
    this.dialog.append(el('h2', 'Problemas e Diagnósticos'), tools, this.status, this.list);
    const consoleView = el('details');
    consoleView.append(
      el('summary', 'Console · erros do aplicativo'),
      el(
        'pre',
        this.logs.map(l => l.time + ' ' + l.message).join('\n') || 'Nenhum erro capturado nesta sessão.',
      ),
    );
    this.dialog.append(
      consoleView,
      this.button('Fechar', () => this.dialog.close()),
    );
    if (!this.dialog.open) this.dialog.showModal();
    this.host.dialog?.(this.dialog);
    await this.refresh();
  }
  async refresh() {
    const generation = ++this.generation;
    this.status.textContent = 'Analisando arquivos abertos…';
    this.rows = [];
    let worker = this.host.worker;
    try {
      if (worker) await worker.prepare(this.host.registry, this.host.assets);
    } catch (error) {
      worker = null;
      this.log('Worker de diagnóstico: ' + error.message);
    }
    for (const doc of this.host.documents()) {
      await new Promise(r => setTimeout(r, 0));
      if (generation !== this.generation || !this.dialog.open) return;
      let issues;
      try {
        issues = worker
          ? await worker.analyze(doc)
          : this.host.cache.get(doc, this.host.registry, this.host.assets);
      } catch (error) {
        issues = [
          ...this.host.cache.get(doc, this.host.registry, this.host.assets),
          {
            severity: 'warning',
            category: 'analyzer',
            message: 'Análise fora da interface indisponível: ' + error.message,
            recommendation: 'Resultado local preservado.',
            path: [],
            offset: 0,
            fixes: [],
          },
        ];
      }
      for (const issue of issues) this.rows.push({ ...issue, document: doc });
    }
    if (this.host.pack) this.rows.push(...this.host.pack());
    if (this.host.extra) this.rows.push(...(await this.host.extra()));
    this.render();
  }
  render() {
    const q = this.search.value.toLowerCase(),
      order = { error: 0, warning: 1, info: 2 };
    this.visible = this.rows
      .filter(
        r =>
          (this.severity.value === 'all' || r.severity === this.severity.value) &&
          (!this.file.value || (r.document.path || r.document.name) === this.file.value) &&
          [r.document.name, r.message, r.path?.join('/')].join(' ').toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          order[a.severity] - order[b.severity] ||
          a.document.name.localeCompare(b.document.name) ||
          (a.offset || 0) - (b.offset || 0),
      );
    this.list.replaceChildren();
    const counts = { error: 0, warning: 0, info: 0 };
    for (const row of this.rows) counts[row.severity]++;
    this.status.textContent = problemsStatusText(counts, this.visible.length);
    for (const issue of this.visible.slice(0, 400)) {
      const row = el('article');
      row.className = 'problem-row ' + issue.severity;
      row.append(
        this.button(
          issue.document.name + ':' + (issue.line || 1) + ':' + (issue.column || 1) + ' · ' + issue.message,
          () => {
            this.dialog.close();
            this.host.navigate(issue.document, issue);
          },
        ),
        el('small', issue.category + ' · ' + (issue.path?.join(' / ') || 'documento')),
        el('p', issue.recommendation || ''),
      );
      for (const fix of issue.fixes || [])
        row.append(this.button('Prévia: ' + fix.title, () => this.previewFix(issue.document, fix)));
      this.list.append(row);
    }
    if (!this.visible.length) this.list.append(el('p', 'Nenhum problema corresponde ao filtro.'));
  }
  next() {
    const errors = (this.rows || []).filter(r => r.severity === 'error');
    if (!errors.length) return;
    this.nextIndex = ((this.nextIndex ?? -1) + 1) % errors.length;
    this.dialog.close();
    this.host.navigate(errors[this.nextIndex].document, errors[this.nextIndex]);
  }
  report() {
    return (this.rows || [])
      .map(
        r =>
          `${r.severity.toUpperCase()} ${r.document.name}:${r.line || 1}:${r.column || 1} [${r.category}] ${r.message}\n${r.recommendation || ''}`,
      )
      .join('\n\n');
  }
  previewFix(owner, fix) {
    const dialog = el('dialog');
    dialog.className = 'studio-tool quickfix-preview';
    dialog.setAttribute('aria-label', 'Prévia da correção');
    const before = el('pre', fix.expected),
      after = el('pre', fix.result),
      columns = el('div');
    columns.className = 'quickfix-columns';
    columns.append(before, after);
    dialog.append(
      el('h2', fix.title),
      el('p', 'A correção foi analisada novamente e produz JSON válido. Aplicar permite um único Desfazer.'),
      columns,
      this.button('Aplicar correção', () => {
        applyQuickFix(owner, fix);
        this.host.changed(owner);
        dialog.close();
        dialog.remove();
        this.refresh();
      }),
      this.button('Cancelar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
  dependencyView(node) {
    const section = el('details');
    section.className = 'ins-group';
    section.append(el('summary', 'Dependências deste controle'));
    for (const dependency of controlDependencies(
      node,
      this.host.registry,
      this.host.assets,
      this.host.values(),
    )) {
      const row = el('div');
      row.className = 'dependency-row';
      const caption =
        dependency.kind +
        ' · ' +
        dependency.name +
        ' · ' +
        dependency.status +
        (dependency.count !== undefined ? ' · ' + dependency.count + ' entradas' : '');
      row.append(
        dependency.origin?.data
          ? this.button(caption, () => this.host.open(dependency.origin.data, dependency.origin.path))
          : el('span', caption),
      );
      if (dependency.status === 'runtime' || dependency.status === 'context')
        row.append(this.button('Simular dado', () => this.host.simulate(dependency.name)));
      section.append(row);
    }
    return section;
  }
}
const fewNames = (names, limit = 20) =>
  names.slice(0, limit).join(', ') + (names.length > limit ? ' e mais ' + (names.length - limit) : '');
// O que a exportação vai levar. A caixa de seleção é a única forma de um arquivo estranho ao pack sair.
function exportContentsSection(contents) {
  const section = el('section');
  section.className = 'export-contents';
  section.append(
    el('h3', 'O que vai sair'),
    el('p', contents.pack ? 'Pack: ' + contents.pack : 'Cópia nova, sem pack aberto.'),
    el(
      'p',
      'Arquivos que saem: ' +
        contents.files +
        ' (interface: ' +
        contents.ui +
        ', textura: ' +
        contents.textures +
        ', outros: ' +
        contents.other +
        ').',
    ),
  );
  if (contents.manifestCreated) section.append(el('p', 'Sai com um manifest.json novo.'));
  if (contents.registered?.length)
    section.append(el('p', 'Registradas em ui/_ui_defs.json: ' + fewNames(contents.registered) + '.'));
  if (contents.outside?.length) {
    const label = el('label'),
      include = el('input');
    include.type = 'checkbox';
    include.onchange = () => (contents.includeOutside = include.checked);
    label.append(include, document.createTextNode('Incluir mesmo assim'));
    section.append(
      el('p', 'Ficam de fora por não serem de resource pack: ' + fewNames(contents.outside) + '.'),
      label,
    );
  }
  return section;
}
export function compatibilitySummary(rows, contents) {
  return new Promise(resolve => {
    const dialog = el('dialog');
    dialog.className = 'studio-tool export-summary';
    dialog.setAttribute('aria-label', 'Compatibilidade da exportação');
    const errors = rows.filter(r => r.severity === 'error'),
      warnings = rows.filter(r => r.severity === 'warning'),
      info = rows.filter(r => r.severity === 'info'),
      list = el('div');
    list.className = 'problem-list';
    dialog.append(
      el('h2', 'Compatibilidade da exportação'),
      el('p', exportSeverityText(errors.length, warnings.length, info.length)),
    );
    if (contents) dialog.append(exportContentsSection(contents));
    for (const row of [...errors, ...warnings, ...info].slice(0, 150))
      list.append(el('p', (row.file ? row.file + ' · ' : '') + row.message));
    dialog.append(
      list,
      el(
        'p',
        errors.length
          ? 'Corrija os erros antes de exportar. Salvar o projeto continua disponível.'
          : rows.length
            ? 'Os avisos e dados de runtime foram preservados. A confirmação permite gerar a cópia de teste.'
            : 'Nenhum problema encontrado. A confirmação gera a cópia.',
      ),
    );
    const end = value => {
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    const cancel = el('button', 'Voltar');
    cancel.onclick = () => end(false);
    dialog.append(cancel);
    if (!errors.length) {
      const apply = el('button', 'Continuar exportação');
      apply.className = 'primary';
      apply.onclick = () => end(true);
      dialog.append(apply);
    }
    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      end(false);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
