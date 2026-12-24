import { Interactions } from './interaction.js';
import './reference-book.css';
import {
  referenceSections,
  referenceSection,
  referenceSubsection,
  referenceCatalog,
  referenceSearch,
  referenceExample,
  referenceTexture,
  ReferenceObservationIndex,
  referenceSnippet,
} from './reference-book-model.js';
import { Registry, parseUI } from './model.js';
import { layout } from './layout.js';
import { Preview } from './renderer.js';
import { commandIcon } from './workspace-chrome.js';
import { userGuideEntries } from './user-guides.js';
// Guias de uso (docs/*.md) entram no build como texto e viram entradas da Biblioteca (BIB-20).
const guideFiles = import.meta.glob('../docs/*.md', { query: '?raw', import: 'default', eager: true });
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
export class ReferenceBook {
  constructor(host) {
    this.host = host;
    this.catalog = [...referenceCatalog(), ...userGuideEntries(guideFiles)];
    this.observed = [];
    this.index = new ReferenceObservationIndex();
    this.generation = 0;
    this.frame = 0;
    try {
      this.personal = JSON.parse(localStorage.getItem('studio-reference-personal') || '{}');
    } catch {
      this.personal = {};
    }
    if (!this.personal || typeof this.personal !== 'object' || Array.isArray(this.personal))
      this.personal = {};
    this.dialog = el('dialog');
    this.dialog.className = 'studio-tool reference-book';
    this.dialog.id = 'reference-book';
    this.dialog.addEventListener('close', () => {
      this.stop();
      this.demoObserver?.disconnect();
      this.generation++;
    });
    document.body.append(this.dialog);
  }
  t(value) {
    return this.host.translate?.(value) ?? value;
  }
  // Nome, descrição e passos no idioma da interface: em inglês, a versão do catálogo quando existe
  // (receitas e descrições escritas nos dois idiomas); senão o texto passa pelo dicionário.
  localized(entry) {
    const english = this.host.locale?.() === 'en';
    return {
      name: (english && entry.englishName) || entry.name,
      description: english && entry.englishDescription ? entry.englishDescription : this.t(entry.description),
      steps: (english && entry.englishSteps) || entry.steps,
    };
  }
  // Seções de um guia de uso: título, parágrafos e passos, no estilo dos passos das receitas.
  guideSections(sections) {
    for (const section of sections) {
      if (section.title) this.detail.append(this.text('h4', section.title));
      for (const paragraph of section.paragraphs) this.detail.append(this.text('p', paragraph));
      if (!section.list.length) continue;
      const list = el('ol');
      list.className = 'reference-steps';
      for (const item of section.list) list.append(this.text('li', item));
      this.detail.append(list);
    }
  }
  text(tag, value) {
    return el(tag, this.t(value));
  }
  action(label, icon, run) {
    const button = el('button');
    button.type = 'button';
    button.title = button.ariaLabel = this.t(label);
    button.append(commandIcon(icon));
    button.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(error => {
          this.status.textContent = error.message;
        });
    return button;
  }
  persist() {
    try {
      const entries = Object.entries(this.personal).filter(([, value]) => value?.favorite || value?.note);
      this.personal = Object.fromEntries(entries);
      localStorage.setItem('studio-reference-personal', JSON.stringify(this.personal));
    } catch {
      this.status.textContent = this.t('Não foi possível guardar as notas locais.');
    }
  }
  invalidateSources() {
    if (!this.observed.length && !this.scanGeneration) return;
    this.generation++;
    this.scanGeneration = null;
    this.observed = [];
    this.observedRevision = null;
    if (this.selectedEntry?.samples) {
      this.selectedEntry = null;
      this.detail?.replaceChildren();
    }
    if (this.dialog.open) {
      this.renderList();
      this.select(this.catalog.find(entry => entry.id === 'property:alpha'));
      this.status.textContent = this.t('As fontes mudaram; indexe novamente as ocorrências do workspace.');
    }
  }
  open() {
    if (this.assetRevision !== this.host.revision?.()) {
      this.assetRevision = this.host.revision?.();
      if (this.demoAssets && this.demoBaseImages) this.demoAssets.images = new Map(this.demoBaseImages);
      this.demoRequested = new Set();
    }
    if (this.observed.length && this.host.revision?.() !== this.observedRevision) this.invalidateSources();
    if (this.dialog.open) {
      this.search.focus();
      return;
    }
    this.stop();
    this.dialog.replaceChildren();
    this.dialog.ariaLabel = this.t('Biblioteca de referência offline');
    const header = el('div');
    header.className = 'reference-header';
    header.append(
      this.text('h2', 'Biblioteca de referência offline'),
      this.action('Indexar ocorrências do workspace', 'refresh', () => this.scan()),
      this.action('Fechar', 'close', () => this.dialog.close()),
    );
    this.search = el('input');
    this.search.type = 'search';
    this.search.placeholder = this.search.ariaLabel = this.t('Buscar propriedades, controles e exemplos');
    this.category = el('select');
    this.category.ariaLabel = this.t('Categoria');
    for (const [key, label] of [['all', 'Todas'], ...referenceSections])
      this.category.append(new Option(this.t(label), key));
    this.favorites = this.action('Somente favoritos', 'star', () => {
      this.onlyFavorites = !this.onlyFavorites;
      this.favorites.setAttribute('aria-pressed', String(!!this.onlyFavorites));
      this.renderList();
    });
    this.favorites.setAttribute('aria-pressed', String(!!this.onlyFavorites));
    const tools = el('div');
    tools.className = 'reference-tools';
    tools.append(this.search, this.category, this.favorites);
    this.search.oninput = this.category.onchange = () => this.renderList();
    this.status = el('p');
    this.status.className = 'reference-status';
    this.status.setAttribute('role', 'status');
    const columns = el('div');
    columns.className = 'reference-columns';
    this.list = el('div');
    this.list.className = 'reference-list';
    this.list.ariaLabel = this.t('Entradas da biblioteca');
    this.detail = el('section');
    this.detail.className = 'reference-detail';
    columns.append(this.list, this.detail);
    this.dialog.append(
      header,
      this.text(
        'small',
        'Catálogo local do aplicativo. Compatibilidade nativa por versão ainda não verificada; uma ocorrência no pack não comprova suporte da engine.',
      ),
      tools,
      this.status,
      columns,
    );
    this.selectedId = this.chosenId ?? this.selectedId ?? 'property:size';
    this.dialog.showModal();
    this.renderList();
    if (this.selectedId && !this.detail.childElementCount)
      this.select(this.entries().find(entry => entry.id === this.selectedId));
    this.search.focus();
  }
  /**
   * Abre a Biblioteca já na entrada pedida, sem depender de internet.
   *
   * Exemplos:
   *   book.openEntry('property:text_alignment') // true; mostra a entrada local
   *   book.openEntry('symbol:#hyperlink')       // true quando a wiki lista o nome
   *
   * Avisos:
   *   - Devolve false, sem abrir nada, quando o id não existe no catálogo.
   *   - Com a Biblioteca já aberta, limpa busca e filtros que esconderiam a entrada.
   *   - O link para a fonte online fica dentro da entrada ("Abrir fonte online").
   * @param {string} id id da entrada, como 'property:size'
   * @returns {boolean}
   */
  openEntry(id) {
    const entry = this.catalog.find(row => row.id === id);
    if (!entry) return false;
    this.chosenId = this.selectedId = id;
    if (!this.dialog.open) {
      this.open();
      if (this.selectedEntry?.id !== id) this.select(entry);
      return true;
    }
    this.search.value = '';
    this.category.value = 'all';
    if (this.onlyFavorites) {
      this.onlyFavorites = false;
      this.favorites.setAttribute('aria-pressed', 'false');
    }
    this.renderList();
    this.select(entry);
    return true;
  }
  entries() {
    return [...this.catalog, ...this.observed];
  }
  renderList() {
    const favorites = this.onlyFavorites
        ? new Set(
            Object.entries(this.personal)
              .filter(([, value]) => value.favorite)
              .map(([id]) => id),
          )
        : undefined,
      query = this.search.value.trim(),
      filtered = !!query || this.category.value !== 'all' || !!favorites,
      rows = referenceSearch(this.entries(), this.search.value, this.category.value, favorites);
    this.list.replaceChildren();
    this.status.textContent = rows.length + ' / ' + this.entries().length + ' ' + this.t('entradas');
    // Group every row before showing it, so each category appears once. Without a
    // query the categories follow the book order; with one, the best match leads.
    const order = referenceSections.map(([id]) => id),
      sections = new Map();
    for (const entry of rows) {
      const section = referenceSection(entry);
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push(entry);
    }
    const keys = [...sections.keys()];
    if (!query) keys.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    // Keep the entry the person chose; a filter only picks another while it hides it.
    if (this.dialog.open && rows.length) {
      const chosen = !filtered && rows.find(entry => entry.id === this.chosenId);
      if (chosen && chosen.id !== this.selectedId) this.selectedId = chosen.id;
      // A seção Animações também reúne propriedades; o filtro abre primeiro uma entrada da própria categoria.
      else if (!rows.some(entry => entry.id === this.selectedId))
        this.selectedId = (rows.find(entry => entry.category === this.category.value) || rows[0]).id;
    }
    const entryButton = entry => {
      const button = el('button');
      button.type = 'button';
      button.dataset.entry = entry.id;
      button.className = 'reference-entry';
      button.setAttribute('aria-pressed', String(entry.id === this.selectedId));
      button.append(
        el('strong', this.localized(entry).name),
        el(
          'small',
          this.t(
            {
              overview: 'Visão geral',
              binding: 'Propriedades de runtime',
              property: 'Propriedades',
              control: 'Controles',
              animation: 'Animações',
              easing: 'Curvas',
              recipe: 'Exemplos práticos',
              symbol: 'Nomes do jogo',
              observed: 'Chaves observadas',
              renderer: 'Renderers observados',
              variable: 'Variáveis observadas',
            }[entry.category],
          ),
        ),
      );
      if (entry.metadata?.legacy) button.append(el('small', this.t('Legado')));
      button.onclick = () => this.select(entry);
      return button;
    };
    const group = (key, label, entries) => {
      const section = el('details');
      section.className = 'reference-group';
      section.dataset.group = key;
      section.open = filtered || entries.some(entry => entry.id === this.selectedId);
      section.append(el('summary', this.t(label) + ' (' + entries.length + ')'));
      return section;
    };
    for (const key of keys) {
      const entries = sections.get(key),
        section = group(key, referenceSections.find(([id]) => id === key)?.[1] || key, entries);
      // Long categories fill in when opened, so the closed list stays light.
      const fill = () => {
        if (section.dataset.filled) return;
        section.dataset.filled = 'true';
        const subsections = new Map();
        for (const entry of entries) {
          const sub = referenceSubsection(entry);
          if (!sub) {
            section.append(entryButton(entry));
            continue;
          }
          if (!subsections.has(sub)) subsections.set(sub, []);
          subsections.get(sub).push(entry);
        }
        for (const [sub, children] of subsections) {
          const inner = group(key + '/' + sub, sub, children);
          inner.append(...children.map(entryButton));
          section.append(inner);
        }
      };
      if (section.open) fill();
      section.addEventListener('toggle', () => section.open && fill());
      this.list.append(section);
    }
    if (!rows.length) this.list.append(this.text('p', 'Nenhuma entrada encontrada.'));
    if (this.dialog.open) {
      if (!rows.length) {
        this.stop();
        this.demoVersion = (this.demoVersion || 0) + 1;
        this.selectedId = this.selectedEntry = null;
        this.preview = this.demoScene = null;
        this.detail.replaceChildren(this.text('p', 'Nenhuma entrada encontrada.'));
      } else if (this.selectedEntry?.id !== this.selectedId)
        this.select(
          rows.find(entry => entry.id === this.selectedId),
          { automatic: true },
        );
    }
  }
  async scan() {
    const generation = ++this.generation;
    this.scanGeneration = generation;
    this.status.textContent = this.t('Indexando objetos já carregados…');
    const result = await this.index.collect(this.host.documents(), data => this.host.source(data), {
      cancelled: () => generation !== this.generation || !this.dialog.open,
    });
    if (this.scanGeneration === generation) this.scanGeneration = null;
    if (result.cancelled || generation !== this.generation) return;
    this.observedRevision = this.host.revision?.();
    this.observed = result.rows;
    this.renderList();
    this.status.textContent =
      result.files +
      ' ' +
      this.t('arquivos indexados') +
      ' · ' +
      result.rows.length +
      ' ' +
      this.t('entradas observadas') +
      (result.truncated ? ' · ' + this.t('Limite de indexação atingido; catálogo parcial.') : '');
  }
  select(entry, { automatic = false } = {}) {
    if (!entry) return;
    if (!automatic) this.chosenId = entry.id;
    this.stop();
    this.demoObserver?.disconnect();
    this.selectedId = entry.id;
    this.selectedEntry = entry;
    this.demoVersion = (this.demoVersion || 0) + 1;
    this.preview =
      this.demoData =
      this.code =
      this.canvas =
      this.seek =
      this.demoStatus =
      this.playButton =
        null;
    this.detail.replaceChildren();
    let shown = false;
    for (const button of this.list.querySelectorAll('[data-entry]')) {
      button.setAttribute('aria-pressed', String(button.dataset.entry === entry.id));
      if (button.dataset.entry === entry.id) {
        shown = true;
        for (let parent = button.parentElement; parent && parent !== this.list; parent = parent.parentElement)
          if (parent.tagName === 'DETAILS') parent.open = true;
      }
    }
    // A closed category has no buttons yet; opening it fills the list.
    if (!shown)
      for (const section of this.list.querySelectorAll(':scope > details'))
        if (section.dataset.group === referenceSection(entry)) section.open = true;
    const title = el('div');
    title.className = 'reference-title';
    const favorite = this.action('Favorito', 'star', () => {
      const item = this.personal[entry.id] || {};
      item.favorite = !item.favorite;
      this.personal[entry.id] = item;
      this.persist();
      favorite.setAttribute('aria-pressed', String(item.favorite));
    });
    favorite.setAttribute('aria-pressed', String(!!this.personal[entry.id]?.favorite));
    title.append(el('h3', this.localized(entry).name), favorite);
    if (entry.source)
      title.append(this.action('Abrir fonte online', 'open', () => this.host.documentation?.(entry.source)));
    this.detail.append(title, el('p', this.localized(entry).description));
    if (entry.provenance)
      this.detail.append(el('small', [entry.provenance, entry.source].filter(Boolean).join(' · ')));
    if (entry.retrievedOn)
      this.detail.append(el('small', this.t('Wiki consultada em') + ' ' + entry.retrievedOn));
    if (entry.related?.length) {
      const related = el('div');
      related.className = 'reference-related tool-row';
      related.setAttribute('aria-label', this.t('Relacionados'));
      related.append(this.text('strong', 'Relacionados'));
      for (const id of entry.related) {
        const target = this.catalog.find(row => row.id === id);
        if (!target) continue;
        const link = el('button', target.name);
        link.type = 'button';
        link.onclick = () => this.openEntry(id);
        related.append(link);
      }
      this.detail.append(related);
    }
    const metadata = entry.metadata;
    if (metadata?.legacy) {
      const badge = this.text(
        'p',
        'Legado: a wiki lista esta propriedade como sem efeito nas versões atuais do jogo.',
      );
      badge.className = 'reference-legacy';
      this.detail.append(badge);
    }
    if (metadata) {
      const table = el('dl');
      for (const [label, value] of [
        ['Tipo esperado', metadata.kindLabel ? this.t(metadata.kindLabel) : metadata.kind],
        ['Valores', metadata.choices?.join(', ')],
        ['Nomes vistos nos samples', metadata.namedValues?.join(', ')],
        ['Padrão documentado', metadata.documentedDefault],
        ['Sugestão de autoria do aplicativo', metadata.authoringDefault],
      ])
        if (value !== undefined) {
          table.append(
            this.text('dt', label),
            el('dd', typeof value === 'string' ? value : JSON.stringify(value)),
          );
        }
      this.detail.append(table);
    }
    if (entry.category === 'binding')
      this.detail.append(
        this.text(
          'p',
          'Nomes com # representam dados de binding ou propriedades de runtime. A fonte pode ser a tela do jogo, uma coleção, outro controle ou um property_bag explícito. O nome sozinho não comprova disponibilidade em todas as telas. O exemplo declara um valor local no property_bag; não simula uma fonte nativa desconhecida.',
        ),
      );
    if (entry.samples?.some(sample => sample.sourceKind === 'property_bag'))
      this.detail.append(
        this.text(
          'p',
          'Origem encontrada: valor declarado em property_bag no controle. Confira o arquivo e o escopo abaixo.',
        ),
      );
    if (entry.samples) {
      this.detail.append(
        el('p', entry.occurrences + ' ' + this.t('ocorrências literais; não são validação nativa.')),
      );
      for (const sample of entry.samples) {
        const origin = sample.origin || {},
          label =
            (origin.relative || origin.path || sample.namespace || 'workspace') +
            ' · ' +
            sample.path.join(' / '),
          button = el('button', label);
        button.className = 'reference-origin';
        button.onclick = () => {
          if (!this.host.documents().includes(sample.data)) {
            this.invalidateSources();
            return;
          }
          this.dialog.close();
          try {
            this.host.origin(sample.data, sample.path);
          } catch (error) {
            this.open();
            this.status.textContent = error.message;
          }
        };
        this.detail.append(button);
        const code = el('pre');
        let value;
        try {
          value = referenceSnippet(sample.value);
        } catch {
          value = '';
        }
        code.textContent = String(value).slice(0, 5000);
        this.detail.append(code);
      }
    }
    const example = referenceExample(entry);
    if (example) this.mountDemo(example);
    else if (entry.sections) this.guideSections(entry.sections);
    else
      this.detail.append(
        this.text(
          'p',
          'Esta entrada ainda não possui demonstração executável isolada. Use a origem e os valores observados; dependências de runtime não são inventadas.',
        ),
      );
    const localSteps = this.localized(entry).steps;
    if (localSteps) {
      const steps = el('ol');
      steps.className = 'reference-steps';
      for (const step of localSteps) steps.append(this.text('li', step));
      this.detail.append(steps);
    }
    this.detail.scrollTop = 0;
    const label = this.text('label', 'Notas pessoais locais');
    this.note = el('textarea');
    this.note.className = 'reference-notes';
    this.note.maxLength = 4000;
    this.note.ariaLabel = this.t('Notas pessoais locais');
    this.note.value = this.personal[entry.id]?.note || '';
    this.note.onchange = () => {
      const item = this.personal[entry.id] || {};
      item.note = this.note.value;
      this.personal[entry.id] = item;
      this.persist();
    };
    label.append(this.note);
    const notes = el('details');
    notes.className = 'reference-notes-panel';
    notes.append(this.text('summary', 'Notas pessoais locais'), label);
    this.detail.append(notes);
  }
  mountDemo(data) {
    const initialText = JSON.stringify(data, null, 2);
    this.demoInteractions = new Interactions();
    this.demoEvents = [];
    this.demoEventPlayback = false;
    this.demoData = data;
    this.demoRegistry = new Registry();
    this.demoRegistry.set([data]);
    this.preview = null;
    const controls = el('div');
    controls.className = 'reference-demo-tools';
    this.playButton = this.action('Reproduzir exemplo', 'simulate', () => {
      if (this.playing) this.stop();
      else {
        this.demoEventPlayback = false;
        this.playing = true;
        this.playButton.setAttribute('aria-pressed', 'true');
        this.playAt = performance.now() - Number(this.seek.value) * 1000;
        this.tick();
      }
    });
    this.playButton.setAttribute('aria-pressed', 'false');
    this.seek = el('input');
    this.seek.type = 'range';
    this.seek.min = '0';
    this.seek.max = '1';
    this.seek.step = '.01';
    this.seek.value = '0';
    this.seek.ariaLabel = this.t('Tempo da demonstração');
    this.seek.oninput = () => {
      this.stop();
      this.drawDemo();
    };
    controls.append(
      this.playButton,
      this.seek,
      this.text('small', 'Simulação isolada do aplicativo'),
      (this.boundsButton = this.action('Mostrar limites da demonstração', 'grid', () => {
        this.demoBounds = !this.demoBounds;
        this.boundsButton.setAttribute('aria-pressed', String(this.demoBounds));
        this.drawDemo();
      })),
    );
    this.boundsButton.setAttribute('aria-pressed', String(!!this.demoBounds));
    this.canvas = el('canvas');
    this.canvas.ariaLabel = this.t('Prévia isolada da referência');
    this.canvas.className = 'reference-canvas';
    this.canvas.onclick = event => {
      if (!this.demoScene) return;
      const hit = this.demoInteractions.hit(this.demoScene.items, this.preview.point(event));
      if (!hit || !['button', 'toggle', 'dropdown'].includes(hit.value.type)) return;
      this.demoEvents = this.demoInteractions.activate(hit, this.demoScene.items);
      if (
        Object.values(this.demoData).some(
          value => value?.anim_type && this.demoEvents.includes(value.play_event),
        )
      ) {
        this.stop();
        this.demoEventPlayback = true;
        this.seek.value = '0';
        this.playAt = performance.now();
        this.playing = true;
        this.playButton.setAttribute('aria-pressed', 'true');
        this.tick();
      } else this.drawDemo();
      if (this.demoEvents.length)
        this.demoStatus.textContent += ' · ' + this.t('Evento simulado') + ': ' + this.demoEvents.join(', ');
    };
    this.canvas.onpointermove = event => {
      if (!this.demoScene) return;
      const hit = this.demoInteractions.hit(this.demoScene.items, this.preview.point(event));
      if (this.demoInteractions.move(hit)) this.drawDemo();
    };
    this.canvas.onpointerleave = () => {
      if (this.demoInteractions.move(null)) this.drawDemo();
    };
    this.code = el('textarea');
    this.code.className = 'reference-code';
    this.code.ariaLabel = this.t('JSON da demonstração');
    this.code.value = initialText;
    this.code.spellcheck = false;
    this.demoStatus = el('p');
    this.demoStatus.setAttribute('role', 'status');
    controls.append(
      this.action('Aplicar JSON somente na demonstração', 'format', () => this.applyDemo()),
      this.action('Restaurar exemplo', 'undo', () => {
        this.code.value = initialText;
        for (const { spec, input } of this.demoInputs || []) {
          input.value = spec.value;
          this.demoValues[spec.binding] = spec.value;
        }
        this.applyDemo();
      }),
    );
    if (this.selectedEntry?.openable && this.host.openExample)
      controls.append(
        this.action('Abrir exemplo no editor', 'file', () => {
          const data = structuredClone(this.demoData);
          this.dialog.close();
          this.host.openExample(data, this.selectedEntry);
        }),
      );
    this.demoValues = {};
    this.demoInputs = [];
    this.demoPropertyControls(controls);
    for (const spec of this.selectedEntry?.inputs || []) {
      const label = this.text('label', spec.label),
        input = el('input');
      input.type = 'text';
      input.ariaLabel = this.t(spec.label);
      input.maxLength = 512;
      input.value = spec.value;
      this.demoValues[spec.binding] = spec.value;
      input.oninput = () => {
        this.demoValues[spec.binding] = input.value;
        this.drawDemo();
      };
      label.append(input);
      controls.append(label);
      this.demoInputs.push({ spec, input });
    }
    this.demoHint = this.text('small', 'Clique nos controles da prévia para testar seus estados.');
    const source = el('details');
    source.className = 'reference-source-panel';
    source.append(this.text('summary', 'JSON do exemplo'), this.code);
    this.detail.append(
      controls,
      this.demoHint,
      this.canvas,
      this.demoStatus,
      source,
      this.text(
        'small',
        'A textura quadriculada é gerada só para este laboratório; não é um recurso exportável do pack. Nenhum arquivo do projeto é alterado.',
      ),
    );
    this.demoObserver?.disconnect();
    this.demoObserver = new ResizeObserver(() => this.drawDemo());
    this.demoObserver.observe(this.canvas);
    if (this.demoAssets) {
      this.preview = new Preview(this.canvas, this.demoAssets);
      this.drawDemo();
      return;
    }
    const generation = this.generation,
      version = this.demoVersion;
    this.demoAssetPromise ??= new Promise((resolve, reject) => {
      const canvas = el('canvas');
      canvas.width = 64;
      canvas.height = 16;
      const context = canvas.getContext('2d');
      for (let i = 0; i < 4; i++) {
        context.fillStyle = ['#70b948', '#d6b95c', '#4da4c4', '#c16387'][i];
        context.fillRect(i * 16, 0, 16, 16);
        context.fillStyle = '#1b252c';
        context.fillRect(i * 16 + 3, 3, 10, 10);
      }
      const image = new Image(),
        white = new Image(),
        solid = el('canvas');
      solid.width = solid.height = 1;
      solid.getContext('2d').fillStyle = 'white';
      solid.getContext('2d').fillRect(0, 0, 1, 1);
      white.src = solid.toDataURL();
      image.src = canvas.toDataURL();
      Promise.all([image.decode(), white.decode()]).then(
        () =>
          resolve({
            images: new Map([
              [referenceTexture, image],
              ['textures/ui/white', white],
              ['textures/ui/button_borderless_light', image],
              ['textures/ui/button_borderless_lighthover', image],
            ]),
            imageStatus: new Map(),
            textureMetadata: texture => this.host.assets?.textureMetadata(texture) || {},
          }),
        reject,
      );
    });
    this.demoAssetPromise
      .then(assets => {
        this.demoBaseImages ??= new Map(assets.images);
        this.demoAssets = assets;
        if (generation === this.generation && version === this.demoVersion && this.dialog.open) {
          this.preview = new Preview(this.canvas, assets);
          this.drawDemo();
        }
      })
      .catch(error => {
        this.demoAssetPromise = null;
        if (version === this.demoVersion && this.demoStatus) this.demoStatus.textContent = error.message;
      });
  }
  demoPropertyControls(controls) {
    const entry = this.selectedEntry,
      control =
        this.demoData.main?.controls?.[0]?.example ||
        this.demoData.main?.controls?.[0]?.container?.controls?.[0]?.example;
    if (!control || entry?.category !== 'property') return;
    const update = () => {
      this.code.value = JSON.stringify(this.demoData, null, 2);
      this.drawDemo();
    };
    if (entry.name === 'alpha') {
      const label = this.text('label', 'Opacidade'),
        input = el('input'),
        output = el('output');
      label.className = 'reference-property-widget';
      input.type = 'range';
      input.min = '0';
      input.max = '1';
      input.step = '.01';
      input.value = String(control.alpha);
      input.ariaLabel = this.t('Opacidade');
      output.textContent = input.value;
      input.oninput = () => {
        control.alpha = Number(input.value);
        output.textContent = input.value;
        update();
      };
      label.append(input, output);
      controls.append(label);
      this.propertyInput = input;
    }
    if (['anchor_from', 'anchor_to'].includes(entry.name)) {
      const grid = el('div');
      grid.className = 'reference-anchor-grid reference-property-widget';
      grid.role = 'group';
      grid.ariaLabel = this.t('Posição da âncora');
      const names = [
          'top_left',
          'top_middle',
          'top_right',
          'left_middle',
          'center',
          'right_middle',
          'bottom_left',
          'bottom_middle',
          'bottom_right',
        ],
        icons = ['↖', '↑', '↗', '←', '·', '→', '↙', '↓', '↘'];
      for (const [index, name] of names.entries()) {
        const button = el('button', icons[index]);
        button.type = 'button';
        button.title = button.ariaLabel = name;
        button.setAttribute('aria-pressed', String(control[entry.name] === name));
        button.onclick = () => {
          control[entry.name] = name;
          for (const b of grid.children) b.setAttribute('aria-pressed', String(b === button));
          update();
        };
        grid.append(button);
      }
      controls.append(grid);
    }
  }
  loadDemoTextures(scene) {
    const assets = this.host.assets;
    if (!assets) return;
    this.demoRequested ??= new Set();
    const paths = new Set(scene.items.filter(n => n.value.type === 'image').map(n => n.value.texture));
    for (const texture of paths) {
      if (
        typeof texture !== 'string' ||
        texture === referenceTexture ||
        this.demoRequested.has(texture) ||
        !assets.texturePath(texture)
      )
        continue;
      this.demoRequested.add(texture);
      const version = this.demoVersion,
        revision = this.assetRevision;
      assets
        .load(texture)
        .then(image => {
          if (!image || revision !== this.assetRevision) return;
          this.demoAssets?.images.set(texture, image);
          if (version === this.demoVersion && this.dialog.open) this.drawDemo();
        })
        .catch(() => {});
    }
  }
  applyDemo() {
    this.stop();
    if (this.code.value.length > 12000) {
      this.demoStatus.textContent = this.t('Exemplo limitado a 12000 caracteres.');
      return;
    }
    const parsed = parseUI(this.code.value);
    if (parsed.issues.length || !parsed.data?.main) {
      this.demoStatus.textContent = this.t('JSON inválido ou sem definição main; última prévia preservada.');
      return;
    }
    try {
      const registry = new Registry();
      registry.set([parsed.data]);
      layout(parsed.data, 'main', registry, 320, 180);
      this.demoData = parsed.data;
      this.demoRegistry = registry;
      const tools = this.detail.querySelector('.reference-demo-tools');
      tools?.querySelectorAll('.reference-property-widget').forEach(n => n.remove());
      if (tools) this.demoPropertyControls(tools);
      this.demoInteractions = new Interactions();
      this.demoEvents = [];
      this.drawDemo();
    } catch (error) {
      this.demoStatus.textContent = error.message;
    }
  }
  drawDemo() {
    if (!this.preview || !this.dialog.open) return;
    try {
      const size = this.demoData.main?.size,
        width = Number.isFinite(size?.[0]) ? size[0] : 320,
        height = Number.isFinite(size?.[1]) ? size[1] : 180;
      const scene = layout(
        this.demoData,
        'main',
        this.demoRegistry,
        width,
        height,
        {},
        {
          overrides: this.demoValues,
          interactions: this.demoInteractions,
          playback: {
            enabled: true,
            time: Number(this.seek.value),
            event: this.demoEvents[0] || 'screen.enter',
            eventBatch: { primary: this.demoEvents[0] || 'screen.enter', events: this.demoEvents },
          },
          textureMetadata: texture => this.host.assets?.textureMetadata(texture) || {},
          // Same language files as the main preview, so the localize demo shows the difference.
          translate: (text, parameters) => this.host.assets?.translate?.(text, parameters) ?? text,
        },
      );
      this.demoScene = scene;
      if (this.demoHint)
        this.demoHint.hidden = !scene.items.some(
          n => !n.hidden && !n.stateHidden && ['button', 'toggle', 'dropdown'].includes(n.value.type),
        );
      this.loadDemoTextures(scene);
      this.preview.draw(scene, {
        width,
        height,
        zoom: Math.max(0.25, Math.min(2, (this.canvas.clientWidth || 480) / width)),
        grid: !!this.demoBounds,
        debug: !!this.demoBounds,
        clean: !this.demoBounds,
        quality: 'auto',
        interactionStates: this.demoInteractions.states,
      });
      this.demoStatus.textContent =
        scene.items.length +
        ' ' +
        this.t('controles calculados; simulação não comprova fidelidade nativa.') +
        // Avisos da prévia, como a curva spring desenhada linear, chegam até a Biblioteca.
        (scene.warnings || []).map(warning => ' · ' + this.t(warning)).join('');
      this.demoRenders = (this.demoRenders || 0) + 1;
    } catch (error) {
      this.stop();
      this.demoStatus.textContent = error.message;
    }
  }
  tick() {
    if (!this.playing || !this.dialog.open) return;
    const elapsed = (performance.now() - this.playAt) / 1000;
    this.seek.value = this.demoEventPlayback ? Math.min(1, elapsed) : elapsed % 1;
    this.drawDemo();
    if (this.demoEventPlayback && elapsed >= 1) this.stop();
    if (this.playing) this.frame = requestAnimationFrame(() => this.tick());
  }
  stop() {
    this.playing = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.playButton?.setAttribute('aria-pressed', 'false');
  }
}
