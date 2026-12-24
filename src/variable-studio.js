import { VariableIndex, variableValueType, registeredUIRows, registrationChange } from './variable-index.js';
import { Document, get, protectedTargetError } from './model.js';
import { editableRole } from './resources.js';
import { historyShortcut } from './history-shortcut.js';
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
const captions = [
  'Variáveis globais',
  'Variáveis locais e herdadas',
  'Definições e namespaces',
  'Arquivos UI registrados',
  'Referências e dependências',
  'Diagnósticos',
];

export class VariableStudio {
  constructor(host) {
    this.host = host;
    this.index = new VariableIndex();
    this.tab = 0;
    this.page = 0;
    this.query = '';
    this.panel = el('section');
    this.panel.className = 'variable-studio';
    this.panel.hidden = true;
    this.panel.setAttribute('aria-label', 'Variáveis e Definições');
    this.panel.setAttribute('role', 'region');
    host.mount.append(this.panel);
    this.panel.addEventListener('keydown', event => {
      const history = historyShortcut(event);
      if (history) {
        event.preventDefault();
        event.stopPropagation();
        host[history]();
      }
    });
  }
  button(text, run) {
    const button = el('button', text);
    button.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(error => this.message(error.message));
    return button;
  }
  message(text) {
    this.status.textContent = text;
  }
  updateIndex() {
    this.index.set(this.host.sources(), this.host.registry);
    return this.index;
  }
  open(tab = 0, name) {
    this.tab = tab;
    this.query = name || '';
    this.page = 0;
    this.panel.hidden = false;
    this.render();
    this.host.measure?.();
  }
  close() {
    this.panel.hidden = true;
    this.host.measure?.();
  }
  refresh() {
    if (this.panel.hidden || this.pending) return;
    this.pending = requestAnimationFrame(() => {
      this.pending = 0;
      if (this.editingDraft && this.panel.contains(document.activeElement)) return;
      this.renderRows();
    });
  }
  flush() {
    cancelAnimationFrame(this.pending);
    this.pending = 0;
    this.editingDraft = false;
    this.renderRows();
  }
  render() {
    this.panel.replaceChildren();
    const header = el('header'),
      title = el('strong', 'Variáveis e Definições');
    header.append(
      title,
      this.button('Desfazer edição', this.host.undo),
      this.button('Refazer edição', this.host.redo),
      this.button('Fechar central', () => this.close()),
    );
    const tabs = el('nav');
    tabs.setAttribute('aria-label', 'Áreas de variáveis e definições');
    for (const [index, caption] of captions.entries()) {
      const button = this.button(caption, () => {
        this.tab = index;
        this.page = 0;
        this.selected = null;
        this.render();
      });
      button.classList.toggle('active', this.tab === index);
      tabs.append(button);
    }
    this.search = el('input');
    this.search.type = 'search';
    this.search.setAttribute('aria-label', 'Pesquisar variáveis, definições ou registros');
    this.search.value = this.query;
    this.search.oninput = () => {
      this.query = this.search.value;
      this.page = 0;
      this.renderRows();
    };
    this.body = el('div');
    this.body.className = 'variable-studio-body';
    this.list = el('div');
    this.list.className = 'variable-studio-list';
    this.detail = el('div');
    this.detail.className = 'variable-studio-detail';
    this.detail.addEventListener('input', () => (this.editingDraft = true));
    this.body.append(this.list, this.detail);
    this.status = el('p');
    this.status.setAttribute('role', 'status');
    this.panel.append(header, tabs, this.search, this.body, this.status);
    this.renderRows();
  }
  diagnostics() {
    this.updateIndex();
    const issues = this.index.diagnostics();
    for (const source of this.sources(/(?:^|[\\/])_ui_defs\.json$/i)) {
      try {
        for (const row of registeredUIRows(source.data, this.host.files(), file =>
          this.index.sources.find(source => source.path === file.path),
        ))
          if (row.error || row.duplicate || !row.exists)
            issues.push({
              source,
              path: ['ui_defs', row.index],
              severity: row.error || !row.exists ? 'warning' : 'info',
              message:
                row.error || 'Registro UI ' + (row.duplicate ? 'duplicado: ' : 'sem arquivo: ') + row.value,
            });
      } catch (error) {
        issues.push({ source, path: ['ui_defs'], severity: 'warning', message: error.message });
      }
    }
    return issues;
  }
  sources(pattern) {
    return this.index.sources
      .filter(source => pattern.test((source.path || source.name || '').replace(/^memory:/, '')))
      .sort((a, b) => Number(editableRole(b.role)) - Number(editableRole(a.role)));
  }
  renderRows() {
    this.updateIndex();
    this.list.replaceChildren();
    const matches = row =>
      !this.query ||
      JSON.stringify([row.name, row.value, row.reference, row.source?.path, row.path, row.message])
        .toLowerCase()
        .includes(this.query.toLowerCase());
    let rows;
    if (this.tab < 2) {
      rows = this.index.declarations.filter(
        row => (this.tab === 0 ? row.global : !row.global) && matches(row),
      );
      this.list.append(this.button('+ Adicionar variável', () => this.addVariable()));
    } else if (this.tab === 2) rows = this.index.definitions.filter(matches);
    else if (this.tab === 3) {
      this.renderRegistrations();
      return;
    } else if (this.tab === 4) {
      rows = this.index.declarations.filter(matches);
      this.list.append(el('p', 'Selecione uma variável para ver sua cadeia e os controles que a utilizam.'));
    } else rows = this.diagnostics().filter(matches);
    const max = Math.max(0, Math.ceil(rows.length / 50) - 1);
    this.page = Math.min(max, this.page);
    this.list.append(
      el('p', rows.length + ' resultados · página ' + (this.page + 1)),
      this.button('Página anterior', () => {
        this.page = Math.max(0, this.page - 1);
        this.renderRows();
      }),
      this.button('Próxima página', () => {
        this.page = Math.min(max, this.page + 1);
        this.renderRows();
      }),
    );
    for (const row of rows.slice(this.page * 50, this.page * 50 + 50)) {
      const text =
        row.message ||
        row.reference ||
        row.name + ' = ' + JSON.stringify(row.value) + ' · ' + this.index.uses(row).length + ' usos';
      const button = this.button(text, () => {
        this.selected = row.id || row.reference;
        this.show(row);
      });
      button.className = 'variable-studio-entry';
      button.title = row.source?.path || '';
      button.dataset.variable = row.name || '';
      this.list.append(button);
    }
    const selected = rows.find(row => (row.id || row.reference) === this.selected);
    if (selected) this.show(selected);
    else {
      this.selected = null;
      this.detail.replaceChildren(
        el(
          'p',
          'Selecione uma entrada. O preview continua disponível acima. Valores de cenário não são gravados no JSON.',
        ),
      );
    }
  }
  show(row) {
    this.detail.replaceChildren();
    if (row.message) {
      this.detail.append(
        el('h3', row.message),
        el('p', row.source.path + ' / ' + row.path.join('/')),
        this.button('Abrir no JSON', () => this.host.open(row.source, row.path)),
      );
      return;
    }
    if (row.reference) {
      const uses = this.host.definitionUses(row);
      this.detail.append(
        el('h3', row.reference),
        el('p', row.source.path),
        this.button('Abrir definição', () => this.host.open(row.source, row.path)),
        el('p', uses.length + ' referências nas fontes carregadas'),
      );
      for (const use of uses.slice(0, 50))
        this.detail.append(
          this.button((use.source?.path || use.data.namespace) + ' / ' + use.path.join('/'), () =>
            this.host.open(use.source || { data: use.data }, use.path),
          ),
        );
      return;
    }
    const uses = this.index.uses(row),
      type = variableValueType(row.value, uses),
      selected = this.host.selection(),
      resolved = this.index.effective(row, selected, this.host.globals());
    this.detail.append(
      el('h3', row.name),
      el(
        'p',
        (row.global ? 'Global' : row.conditional ? 'Variável condicional' : 'Local / parâmetro de template') +
          ' · ' +
          row.source.path +
          ' / ' +
          row.path.join('/'),
      ),
      el('p', 'Valor efetivo no contexto selecionado: ' + JSON.stringify(resolved)),
      el(
        'p',
        uses.length +
          ' usos estáticos conhecidos' +
          (uses.some(use => use.ambiguous) ? ' · contém ambiguidades de escopo' : ''),
      ),
    );
    const input = this.valueEditor(row.value, type, row.name);
    this.detail.append(
      input.element,
      this.button('Aplicar valor no JSON', () => this.write(row, input.read())),
      this.button('Criar override no controle selecionado', () => {
        if (!selected) throw Error('Selecione o controle de destino no preview ou na Hierarquia.');
        this.host.writeLocal(selected, { [row.name]: input.read() });
        this.refresh();
      }),
    );
    if (type === 'texture' || type === 'expression')
      this.detail.append(
        this.button('Escolher textura para a variável', () =>
          this.host.browser.open({
            reference: typeof resolved === 'string' ? resolved : '',
            apply: value => this.write(row, value),
          }),
        ),
      );
    this.detail.append(
      this.button('Abrir no JSON', () => this.host.open(row.source, row.path)),
      this.button('Copiar referência', () => navigator.clipboard.writeText(row.name)),
      this.button('Ver todos os usos', () => this.showUses(row)),
      this.button('Renomear variável e referências', () => this.rename(row)),
      this.button('Duplicar variável', () => {
        const owner = this.host.documentFor(row.source),
          path = row.path.slice(0, -1);
        let number = 1,
          name;
        do {
          name = row.name + '_copy' + number++;
        } while (Object.hasOwn(get(owner.data, path) || {}, name));
        this.commit(owner, [{ path: [...path, name], value: row.value }]);
      }),
      this.button('Remover variável', () => {
        if (uses.length && !this.index.fallback(row))
          throw Error('A variável ainda possui usos. Revise os dependentes antes de removê-la.');
        this.commit(this.host.documentFor(row.source), [{ path: row.path, value: undefined }]);
      }),
      this.button('Salvar arquivo de origem', () => this.host.save(this.host.documentFor(row.source))),
    );
    const scenario = el('details');
    scenario.append(el('summary', 'Valor de cenário · somente preview'));
    const scenarioValue = this.valueEditor(
      Object.hasOwn(this.host.scenarioValues(), row.name) ? this.host.scenarioValues()[row.name] : resolved,
      'json',
      row.name + ' cenário',
    );
    scenario.append(
      scenarioValue.element,
      this.button('Aplicar somente ao cenário', () => {
        this.host.scenario(row.name, scenarioValue.read());
        this.refresh();
      }),
      this.button('Remover substituição do cenário', () => {
        this.host.scenario(row.name, undefined);
        this.refresh();
      }),
    );
    this.detail.append(scenario);
    if (this.tab === 4) this.showUses(row, false);
  }
  valueEditor(value, type, name) {
    const label = el('label', 'Valor de ' + name + ' · ' + type),
      input = el(type === 'array' || type === 'json' ? 'textarea' : 'input');
    input.setAttribute('aria-label', 'Valor de ' + name);
    input.dataset.userContent = 'true';
    if (type === 'boolean') {
      input.type = 'checkbox';
      input.checked = value;
    } else if (type === 'number') {
      input.type = 'number';
      input.step = 'any';
      input.value = value;
    } else
      input.value =
        type === 'array' || type === 'json'
          ? JSON.stringify(value, null, 2)
          : typeof value === 'string'
            ? value
            : JSON.stringify(value);
    label.append(input);
    if (type === 'color') {
      input.value = JSON.stringify(value);
      const color = el('input');
      color.type = 'color';
      color.value =
        '#' +
        value
          .slice(0, 3)
          .map(v =>
            Math.round(v * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('');
      color.setAttribute('aria-label', 'Cor de ' + name);
      color.oninput = () =>
        (input.value = JSON.stringify(
          [1, 3, 5]
            .map(index => parseInt(color.value.slice(index, index + 2), 16) / 255)
            .concat(value.length === 4 ? [value[3]] : []),
        ));
      label.append(color);
    }
    return {
      element: label,
      read: () => {
        if (type === 'boolean') return input.checked;
        if (type === 'number') {
          const number = Number(input.value);
          if (!Number.isFinite(number)) throw Error('Número inválido.');
          return number;
        }
        if (['array', 'json', 'color'].includes(type)) return JSON.parse(input.value);
        return input.value;
      },
    };
  }
  commit(document, patches) {
    if (document.readOnly) throw protectedTargetError(document);
    const draft = new Document({ text: document.text });
    draft.editMany(patches);
    this.host.commit([{ document, before: document.text, after: draft.text }]);
    this.flush();
  }
  write(row, value) {
    const owner = this.host.documentFor(row.source);
    if (JSON.stringify(get(owner.data, row.path)) !== JSON.stringify(row.value))
      throw Error('A declaração mudou enquanto o editor estava aberto. Selecione novamente a variável.');
    this.commit(owner, [{ path: row.path, value }]);
  }
  addVariable() {
    this.detail.replaceChildren();
    const name = el('input');
    name.value = '$nova_variavel';
    name.setAttribute('aria-label', 'Nome da nova variável');
    const value = this.valueEditor('', 'json', 'nova variável'),
      scope = el('select');
    scope.setAttribute('aria-label', 'Escopo da nova variável');
    scope.append(
      new Option('Controle selecionado · override local', 'local'),
      new Option('Novo arquivo global do projeto · salvar em ui/', 'new-global'),
    );
    const sources = this.sources(/(?:^|[\\/])_global_variables\.json$/i);
    for (const source of sources) scope.append(new Option('Global · ' + source.path, source.path));
    if (this.tab === 0) scope.value = sources.find(source => editableRole(source.role))?.path || 'new-global';
    this.detail.append(
      el('h3', 'Adicionar variável'),
      name,
      scope,
      value.element,
      this.button('Adicionar variável no escopo escolhido', () => {
        if (!/^\$[\w.]+$/.test(name.value)) throw Error('Nome inválido. Use $nome_da_variavel.');
        const next = value.read();
        if (scope.value === 'new-global') {
          const target = this.host.create('_global_variables.json', {});
          if (Object.hasOwn(target.data, name.value)) throw Error('A variável já existe nesse arquivo.');
          this.commit(target, [{ path: [name.value], value: next }]);
          this.message(
            'Arquivo global criado na sessão. Salve como ui/_global_variables.json na pasta do pack.',
          );
        } else if (scope.value === 'local') {
          const target = this.host.selection();
          if (!target) throw Error('Selecione o controle de destino.');
          if (Object.keys(target.raw).some(key => key.split('|')[0] === name.value))
            throw Error('A variável já existe nesse controle.');
          this.host.writeLocal(target, { [name.value]: next });
        } else {
          const source = sources.find(row => row.path === scope.value),
            owner = this.host.documentFor(source);
          if (Object.hasOwn(owner.data, name.value)) throw Error('A variável global já existe.');
          this.commit(owner, [{ path: [name.value], value: next }]);
        }
        this.refresh();
      }),
    );
  }
  showUses(row, replace = true) {
    if (replace) this.detail.replaceChildren(el('h3', 'Usos e dependências de ' + row.name));
    const graph = el('div');
    graph.className = 'variable-dependency-graph';
    const origin = this.button(row.name + ' · ' + row.source.path, () =>
      this.host.open(row.source, row.path),
    );
    graph.append(origin, el('span', '→'));
    const column = el('div'),
      uses = this.index.uses(row);
    for (const use of uses.slice(0, 200))
      column.append(
        this.button(use.source.path + ' / ' + use.path.join('/') + (use.ambiguous ? ' · ambíguo' : ''), () =>
          this.host.open(use.source, use.path),
        ),
      );
    if (uses.length > 200)
      column.append(el('p', 'Mostrando 200 de ' + uses.length + ' usos. Refine a pesquisa por arquivo.'));
    for (const name of new Set(JSON.stringify(row.value).match(/\$[\w.]+/g) || []))
      column.append(el('p', 'Depende de ' + name));
    graph.append(column);
    this.detail.append(
      graph,
      this.button('Voltar ao editor da variável', () => this.show(row)),
    );
  }
  rename(row) {
    const dialog = el('dialog');
    dialog.className = 'studio-tool';
    dialog.setAttribute('aria-label', 'Renomear variável com segurança');
    const name = el('input');
    name.value = row.name;
    name.setAttribute('aria-label', 'Novo nome da variável');
    const preview = el('pre'),
      status = el('p');
    let changes;
    const inspect = () => {
      this.updateIndex();
      changes = null;
      preview.textContent = '';
      // A recusa fica no diálogo: a área de status do painel está atrás dele.
      try {
        changes = this.index.rename(row, name.value, source => this.host.documentFor(source));
      } catch (error) {
        status.textContent = error.message;
        return;
      }
      preview.textContent = changes
        .map(
          change =>
            change.document.name +
            ' · ' +
            change.declarations.length +
            ' declarações · ' +
            change.references.length +
            ' referências',
        )
        .join('\n');
      status.textContent =
        'Apenas referências ligadas à declaração pelo índice de escopos serão alteradas. Referências dinâmicas não são substituídas por busca textual.';
    };
    const close = () => {
      dialog.close();
      dialog.remove();
    };
    dialog.append(
      el('h2', 'Renomear variável e atualizar referências'),
      name,
      this.button('Calcular prévia da renomeação', inspect),
      preview,
      status,
      this.button('Aplicar renomeação revisada', () => {
        if (!changes) throw Error('Calcule a prévia primeiro.');
        this.host.commit(changes);
        close();
        this.selected = null;
        this.flush();
      }),
      this.button('Cancelar renomeação', close),
    );
    name.oninput = () => {
      changes = null;
      preview.textContent = '';
    };
    document.body.append(dialog);
    dialog.showModal();
  }
  renderRegistrations() {
    const sources = this.sources(/(?:^|[\\/])_ui_defs\.json$/i),
      selector = el('select');
    selector.setAttribute('aria-label', 'Arquivo de registros UI');
    for (const source of sources) selector.append(new Option(source.path, source.path));
    this.list.append(
      this.button('Criar catálogo UI do projeto', () => {
        const base = sources.find(source => source.role === 'vanilla')?.data || { ui_defs: [] };
        const target = this.host.create('_ui_defs.json', base);
        this.registrationSource = target.path || 'memory:' + target.name;
        this.renderRows();
        this.message(
          'Catálogo criado na sessão. Salve como ui/_ui_defs.json na pasta do pack antes de exportar.',
        );
      }),
    );
    if (!sources.length) {
      this.list.append(
        el(
          'p',
          'Nenhum _ui_defs.json carregado. Crie um catálogo no projeto ou abra o arquivo pelo Explorer.',
        ),
      );
      return;
    }
    selector.value =
      this.registrationSource && sources.some(source => source.path === this.registrationSource)
        ? this.registrationSource
        : sources[0].path;
    this.registrationSource = selector.value;
    selector.onchange = () => {
      this.registrationSource = selector.value;
      this.renderRows();
    };
    const source = sources.find(source => source.path === selector.value),
      data = source.data,
      rows = registeredUIRows(data, this.host.files(), file =>
        this.index.sources.find(source => source.path === file.path),
      );
    this.list.append(
      selector,
      el('p', 'Registros de arquivos UI; esta lista não contém variáveis.'),
      this.button('Abrir _ui_defs.json no editor', () => this.host.open(source, ['ui_defs'])),
    );
    const input = el('input');
    input.placeholder = 'ui/minha_tela.json';
    input.value = this.registrationDraft || '';
    input.oninput = () => {
      this.registrationDraft = input.value;
      this.editingDraft = true;
    };
    input.setAttribute('aria-label', 'Caminho de arquivo UI para registrar');
    this.list.append(
      input,
      this.button('Adicionar registro UI', () => {
        const value = registrationChange(data, this.registrationDraft || input.value);
        this.registrationDraft = '';
        this.commit(this.host.documentFor(source), [{ path: ['ui_defs'], value }]);
      }),
    );
    for (const row of rows
      .filter(row => !this.query || String(row.value).toLowerCase().includes(this.query.toLowerCase()))
      .slice(this.page * 50, this.page * 50 + 50)) {
      const entry = el('article');
      entry.append(
        el('strong', String(row.value)),
        el(
          'p',
          row.error ||
            (!row.exists
              ? 'Arquivo ausente'
              : (row.namespace || 'Namespace não identificado') +
                ' · ' +
                row.definitions.length +
                ' definições') + (row.duplicate ? ' · registro duplicado' : ''),
        ),
        this.button('Abrir arquivo registrado', () => {
          if (!row.file) throw Error('Arquivo não encontrado nas fontes carregadas.');
          const found = this.index.sources.find(source => source.path === row.file.path);
          if (found) this.host.open(found, []);
        }),
        this.button('Corrigir caminho do registro', () => {
          if (!input.value) throw Error('Informe o novo caminho no campo de registro.');
          this.commit(this.host.documentFor(source), [
            { path: ['ui_defs'], value: registrationChange(data, input.value, 'replace', row.index) },
          ]);
        }),
        this.button('Remover apenas o registro', () =>
          this.commit(this.host.documentFor(source), [
            { path: ['ui_defs'], value: registrationChange(data, '', 'remove', row.index) },
          ]),
        ),
      );
      this.list.append(entry);
    }
    this.list.append(
      this.button('Página anterior', () => {
        this.page = Math.max(0, this.page - 1);
        this.renderRows();
      }),
      this.button('Próxima página', () => {
        this.page = Math.min(Math.max(0, Math.ceil(rows.length / 50) - 1), this.page + 1);
        this.renderRows();
      }),
    );
    this.detail.replaceChildren(el('h3', 'Arquivos sem registro explícito nesta lista'));
    const registered = new Set(rows.map(row => row.path));
    for (const file of this.host
      .files()
      .filter(
        file =>
          file.role !== 'vanilla' &&
          /\.json$/.test(file.relative) &&
          !registered.has(file.relative) &&
          this.index.sources.some(source => source.path === file.path && source.data.namespace),
      )
      .slice(0, 100))
      this.detail.append(
        this.button('Registrar ' + file.relative, () =>
          this.commit(this.host.documentFor(source), [
            { path: ['ui_defs'], value: registrationChange(data, file.relative) },
          ]),
        ),
      );
    this.detail.append(
      el(
        'p',
        'Arquivos vanilla com nomes reconhecidos pelo jogo podem não precisar de registro explícito. Registrar não copia arquivos; a exportação do pack inclui os arquivos e os registros editados.',
      ),
    );
  }
}
