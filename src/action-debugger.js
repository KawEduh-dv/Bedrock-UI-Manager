import { inspectInteractions, interactionEventRows } from './action-debugger-model.js';
import { commandIcon } from './workspace-chrome.js';
import './action-debugger.css';
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
export class ActionDebugger {
  constructor(host) {
    this.host = host;
    this.renders = 0;
    this.analyses = 0;
    this.graphBuilds = 0;
    this.frame = 0;
  }
  icon(label, name, run) {
    const button = el('button');
    button.type = 'button';
    button.title = button.ariaLabel = label;
    button.append(commandIcon(name));
    button.onclick = () => {
      try {
        run();
      } catch (error) {
        this.status.textContent = error.message;
      }
    };
    return button;
  }
  open() {
    if (this.dialog?.open) {
      this.dialog.focus();
      return;
    }
    const dialog = el('dialog');
    this.dialog = dialog;
    dialog.className = 'studio-tool action-debugger';
    dialog.ariaLabel = 'Depurar interações';
    const header = el('header');
    header.append(
      el('h2', 'Depurar interações'),
      this.icon('Adicionar vínculo', 'new', () => {
        this.dialog.close();
        this.chooseSource();
      }),
      this.icon('Atualizar relações', 'refresh', () => {
        this.structure = null;
        this.render();
      }),
      this.icon('Fechar', 'close', () => dialog.close()),
    );
    this.search = el('input');
    this.search.type = 'search';
    this.search.ariaLabel = this.search.placeholder = 'Buscar origem, evento ou destino';
    this.search.oninput = () => this.render();
    this.status = el('p');
    this.status.role = 'status';
    this.graph = el('section');
    this.graph.ariaLabel = 'Conexões reais da composição';
    this.log = el('section');
    this.log.ariaLabel = 'Eventos da simulação';
    dialog.append(
      header,
      el(
        'p',
        'As relações vêm dos eventos, anims e bindings resolvidos. O registro abaixo é da simulação do aplicativo; não é um log do Minecraft.',
      ),
      this.search,
      this.status,
      this.graph,
      this.log,
    );
    dialog.addEventListener(
      'close',
      () => {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        dialog.remove();
        this.dialog = null;
        this.graphBuilt = false;
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    this.render();
    this.host.opened?.();
  }
  detach(edge) {
    const properties = ['alpha', 'offset', 'size', 'color', 'uv', 'clip_ratio'].filter(
      property => edge.target.raw?.[property] === edge.reference,
    );
    if (!properties.length) return this.host.remove(edge.target, edge.reference, this.signature);
    const revision = this.signature;
    this.dialog.close();
    const dialog = el('dialog');
    dialog.className = 'studio-tool animation-event-dialog';
    dialog.ariaLabel = 'Desvincular animação';
    const select = el('select');
    select.ariaLabel = 'Valor após desvincular';
    select.append(
      new Option('Remover a propriedade', 'remove'),
      new Option('Manter valor inicial', 'from'),
      new Option('Manter valor final', 'to'),
    );
    const status = el('p');
    status.role = 'status';
    const apply = el('button');
    apply.title = apply.ariaLabel = 'Confirmar desvínculo';
    apply.append(commandIcon('apply'));
    apply.onclick = () => {
      try {
        this.host.remove(edge.target, edge.reference, revision, { endpoint: select.value });
        dialog.close();
        this.open();
      } catch (error) {
        status.textContent = error.message;
      }
    };
    const cancel = el('button');
    cancel.title = cancel.ariaLabel = 'Cancelar desvínculo';
    cancel.append(commandIcon('close'));
    cancel.onclick = () => dialog.close();
    const field = el('label', 'Valor da propriedade');
    field.append(select);
    const footer = el('footer');
    footer.append(apply, cancel);
    dialog.append(
      el('h2', 'Desvincular animação'),
      el('p', edge.reference + ' → ' + properties.join(', ')),
      el(
        'p',
        'Escolha o valor que ficará neste controle. A definição da animação e seus outros usos serão preservados.',
      ),
      field,
      status,
      footer,
    );
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }
  chooseSource() {
    const owner = this.host.document(),
      revision = owner.revision,
      dialog = el('dialog');
    dialog.className = 'studio-tool animation-event-dialog';
    dialog.ariaLabel = 'Adicionar vínculo';
    const search = el('input'),
      select = el('select'),
      status = el('p');
    search.type = 'search';
    search.ariaLabel = search.placeholder = 'Buscar controle de origem';
    select.ariaLabel = 'Controle de origem do vínculo';
    status.role = 'status';
    const accept = el('button');
    accept.title = accept.ariaLabel = 'Configurar vínculo';
    accept.append(commandIcon('next'));
    accept.onclick = () => {
      try {
        if (this.host.document() !== owner || owner.revision !== revision)
          throw Error('O documento mudou. Reabra para revisar a ação.');
        const source = this.host.scene().items.find(node => node.key === select.value);
        if (!source) throw Error('Origem não está disponível nesta composição.');
        dialog.close();
        this.host.edit(source);
      } catch (error) {
        status.textContent = error.message;
      }
    };
    const filter = () => {
      const previous = select.value,
        query = search.value.toLocaleLowerCase();
      select.replaceChildren();
      for (const node of this.host.scene().items)
        if (
          ['button', 'toggle', 'edit_box', 'text_edit', 'label'].includes(node.value.type) &&
          (node.runtimeName || node.name).toLocaleLowerCase().includes(query)
        )
          select.add(new Option((node.runtimeName || node.name) + ' · ' + node.value.type, node.key));
      if ([...select.options].some(option => option.value === previous)) select.value = previous;
      accept.disabled = !select.options.length;
      status.textContent = accept.disabled ? 'Nenhuma origem compatível encontrada.' : '';
    };
    search.oninput = filter;
    const cancel = el('button');
    cancel.title = cancel.ariaLabel = 'Cancelar vínculo';
    cancel.append(commandIcon('close'));
    cancel.onclick = () => dialog.close();
    const field = el('label', 'Controle de origem');
    field.append(select);
    const footer = el('footer');
    footer.append(accept, cancel);
    dialog.append(el('h2', 'Adicionar vínculo'), search, field, status, footer);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    filter();
    dialog.showModal();
  }
  notify() {
    if (!this.dialog?.open || this.frame) return;
    const key = this.host.revision();
    if (key === this.signature) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.dialog?.open) this.render();
    });
  }
  render() {
    this.signature = this.host.revision();
    this.renders++;
    const owner = this.host.document?.(),
      structure = this.host.structureRevision?.() ?? this.signature,
      query = this.search.value.toLocaleLowerCase(),
      changed = owner !== this.cachedOwner || structure !== this.structure;
    if (changed || !this.structureModel) {
      this.cachedOwner = owner;
      this.structure = structure;
      this.structureModel = inspectInteractions(this.host.scene(), this.host.registry, [], 2000, owner?.data);
      this.analyses++;
    }
    const model = {
        ...this.structureModel,
        events: interactionEventRows(this.structureModel.edges, this.host.events()),
      },
      graphChanged = changed || this.graphQuery !== query || !this.graphBuilt;
    this.model = model;
    this.log.replaceChildren(el('h3', 'Eventos recentes'));
    this.status.textContent =
      model.edges.length +
      ' relações · ' +
      model.inspected +
      ' controles' +
      (model.truncated ? ' · catálogo parcial: limite de 2000 controles' : '');
    if (graphChanged) {
      this.graphBuilt = true;
      this.graphQuery = query;
      this.graphBuilds++;
      this.graph.replaceChildren();
      for (const edge of model.edges) {
        const target = edge.target.runtimeName || edge.target.name,
          origin =
            edge.sources.map(n => n.runtimeName || n.name).join(', ') || edge.source || 'Origem externa';
        if (
          ![target, origin, edge.event, edge.reference, edge.property]
            .join(' ')
            .toLocaleLowerCase()
            .includes(query)
        )
          continue;
        const card = el('article');
        card.className = 'action-relation';
        const route = el('div');
        route.className = 'action-route';
        route.append(
          el('strong', origin),
          el('span', '→'),
          el(
            'span',
            edge.kind === 'animation'
              ? edge.event || 'Inicialização do controle'
              : edge.property + ' → ' + edge.destination,
          ),
          el('span', '→'),
          el('strong', target),
        );
        card.append(route, el('small', edge.kind === 'animation' ? edge.reference : edge.classification));
        if (edge.kind === 'animation') card.append(el('small', edge.classification));
        const tools = el('div');
        tools.className = 'action-relation-tools';
        for (const source of edge.sources)
          tools.append(
            this.icon('Selecionar origem ' + (source.runtimeName || source.name), 'select', () => {
              this.dialog.close();
              this.host.select(source);
            }),
          );
        tools.append(
          this.icon('Selecionar destino ' + target, 'select', () => {
            this.dialog.close();
            this.host.select(edge.target);
          }),
        );
        if (edge.sources[0])
          tools.append(
            this.icon('Testar origem ' + origin, 'simulate', () => this.host.activate(edge.sources[0])),
          );
        if (edge.kind === 'animation' && this.host.reconnect)
          tools.append(
            this.icon('Corrigir origem desta animação', 'settings', () => {
              this.dialog.close();
              this.host.reconnect(edge);
            }),
          );
        else if (edge.kind === 'binding' && this.host.editBinding)
          tools.append(
            this.icon('Editar vínculo de dados', 'settings', () => {
              this.dialog.close();
              this.host.editBinding(edge);
            }),
          );
        else if (edge.sources[0])
          tools.append(
            this.icon('Adicionar ação nesta origem', 'settings', () => {
              this.dialog.close();
              this.host.edit(edge.sources[0]);
            }),
          );
        if (edge.kind === 'animation' && this.host.definition)
          tools.append(
            this.icon('Abrir definição da animação', 'code', () => {
              this.dialog.close();
              this.host.definition(edge.reference, edge.target);
            }),
          );
        if (edge.kind === 'animation')
          tools.append(this.icon('Desvincular esta animação', 'trash', () => this.detach(edge)));
        card.append(tools);
        this.graph.append(card);
      }
      const notes = el('details');
      notes.append(el('summary', 'Diagnósticos · ' + model.diagnostics.length));
      for (const diagnostic of model.diagnostics) {
        const row = el('div');
        row.append(el('p', diagnostic.message));
        if (diagnostic.reference && this.host.definition)
          row.append(
            this.icon('Abrir definição ' + diagnostic.reference, 'code', () => {
              this.dialog.close();
              this.host.definition(diagnostic.reference, diagnostic.target);
            }),
          );
        notes.append(row);
      }
      for (const shared of model.sharedEvents)
        notes.append(
          el(
            'p',
            'Evento compartilhado: ' +
              shared.event +
              ' · ' +
              shared.sources.map(node => node.runtimeName || node.name).join(', ') +
              '. Essas origens emitem o mesmo ID; isso pode ser intencional.',
          ),
        );
      this.graph.append(notes);
      if (!model.edges.length)
        this.graph.prepend(
          el('p', 'Nenhuma relação de animação ou binding de view foi encontrada na composição atual.'),
        );
    }
    for (const event of [...model.events].reverse()) {
      const row = el('p');
      row.textContent =
        event.control +
        ' → ' +
        event.event +
        ' → ' +
        (event.receivers.length
          ? event.receivers.map(r => r.reference + ' em ' + r.target).join('; ')
          : 'Sem receptor de animação local; pode ser handler do contexto') +
        (event.simulatedOnly ? ' · somente simulação' : '');
      this.log.append(row);
    }
  }
}
