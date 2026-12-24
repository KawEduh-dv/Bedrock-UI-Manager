import { containerProfile } from './container-profile.js';
import { scanSymbols } from './symbols.js';
import { evaluate, identifier } from './expression.js';
import { engineProfile } from './context.js';
import { desktopProfile, previewBindings } from './layout.js';
function element(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}
export class Simulation {
  constructor(panel, context, change) {
    this.panel = panel;
    this.context = context;
    this.change = change;
    this.entries = new Map();
    this.values = Object.create(null);
    const hint = element(
      'p',
      'Valores de prévia: não alteram o JSON. Use # para bindings e $ para variáveis. Textos, números, booleanos e arrays são aplicados em tempo real.',
      'hint',
    );
    const tools = element('div', undefined, 'sim-tools');
    this.search = element('input');
    this.search.placeholder = 'Buscar #binding ou $variável…';
    this.search.oninput = () => {
      if (/^[#$]/.test(this.search.value)) this.kind.value = this.search.value[0];
      this.renderList();
    };
    this.kind = element('select');
    for (const [label, value] of [
      ['# bindings', '#'],
      ['$ variáveis', '$'],
      ['Todos', 'all'],
      ['Personalizados', 'custom'],
    ])
      this.kind.append(new Option(label, value));
    this.kind.onchange = () => this.renderList();
    this.kind.value = 'all';
    const reset = element('button', 'Restaurar');
    reset.onclick = () => {
      this.entries.clear();
      this.values = Object.create(null);
      this.change();
      this.renderList();
    };
    this.scope = element('select');
    this.scope.ariaLabel = 'Escopo da simulação';
    this.scope.append(
      new Option('Seleção + filhos + dependências', 'selection'),
      new Option('Arquivo + dependências visíveis', 'file'),
      new Option('Perfil completo do motor', 'profile'),
    );
    this.scope.title =
      'Filtro da lista de parâmetros; substituições explícitas são dados de cenário do documento.';
    this.scope.onchange = () => this.renderList();
    tools.append(this.kind, this.scope, reset);
    const add = element('div', undefined, 'sim-add');
    this.name = element('input');
    this.name.placeholder = '#title_text ou $container_title';
    const create = element('button', '＋');
    create.title = 'Adicionar parâmetro de simulação';
    create.onclick = () => {
      const key = this.name.value.trim();
      if (!/^[#$][\w.]+$/.test(key)) {
        this.name.setCustomValidity('Comece com # ou $; use letras, números e _.');
        this.name.reportValidity();
        return;
      }
      this.name.setCustomValidity('');
      this.entries.set(key, { type: 'text', value: '' });
      this.values[key] = '';
      this.name.value = '';
      this.search.value = key;
      this.kind.value = 'all';
      this.change();
      this.renderList();
    };
    add.append(this.name, create);
    this.count = element('p', '', 'sim-count');
    this.list = element('div');
    this.list.id = 'simulation-values';
    panel.append(hint, tools, this.search, add, this.count, this.list);
    const hud = element('details');
    const heading = element('summary', 'HUD · elementos temporários');
    hud.append(heading);
    hud.append(
      element(
        'p',
        'Mostre os estados e teste o desaparecimento. Paperdoll é uma projeção 2D da skin; pulo e efeitos usam dados de exemplo.',
        'hint',
      ),
    );
    const flags = [
      ['Chat', '#factory.chat_item_factory', 'chat_item'],
      ['Paperdoll', '#paper_doll_visible', true],
      ['Barra de pulo', '#preview_jump_visible', true],
      ['Efeitos', '#status_effects_visible', true],
    ];
    const checks = [];
    const apply = () => {
      flags.forEach(([, key, on], i) => {
        this.values[key] = checks[i].checked ? on : key.startsWith('#factory.') ? '' : false;
        this.entries.delete(key);
      });
      this.change();
      this.renderList();
    };
    for (const [label] of flags) {
      const row = element('label', label + ' ');
      const input = element('input');
      input.type = 'checkbox';
      input.setAttribute('aria-label', 'HUD ' + label);
      input.onchange = () => {
        clearTimeout(this.hudTimer);
        apply();
      };
      checks.push(input);
      row.append(input);
      hud.append(row, element('br'));
    }
    const duration = element('input');
    duration.type = 'number';
    duration.min = '.1';
    duration.max = '600';
    duration.step = '.1';
    duration.value = '5';
    duration.setAttribute('aria-label', 'HUD duração em segundos');
    const play = element('button', 'Mostrar e desaparecer');
    play.onclick = () => {
      clearTimeout(this.hudTimer);
      checks.forEach(c => (c.checked = true));
      apply();
      const seconds = Math.max(0.1, Math.min(600, Number(duration.value) || 5));
      this.hudTimer = setTimeout(() => {
        checks.forEach(c => (c.checked = false));
        apply();
      }, seconds * 1000);
    };
    const hide = element('button', 'Ocultar');
    hide.onclick = () => {
      clearTimeout(this.hudTimer);
      checks.forEach(c => (c.checked = false));
      apply();
    };
    hud.append(element('span', 'Duração (s) '), duration, play, hide);
    panel.insertBefore(hud, tools);
    const gauges = element('details');
    gauges.append(element('summary', 'HUD · vida, experiência e boss'));
    for (const [label, key, max, initial] of [
      ['Vida', '#health', 20, 20],
      ['Fome', '#hunger', 20, 20],
      ['Armadura', '#armor', 20, 10],
      ['Experiência (recorte)', '#exp_progress', 1, 0.6],
    ]) {
      const row = element('label', label + ' '),
        slider = element('input'),
        output = element('output', String(initial));
      slider.type = 'range';
      slider.min = 0;
      slider.max = max;
      slider.step = max === 1 ? 0.01 : 1;
      slider.value = initial;
      slider.setAttribute('aria-label', 'HUD ' + label);
      slider.oninput = () => {
        output.value = slider.value;
        this.entries.set(key, { type: 'slider', value: Number(slider.value), min: 0, max });
        this.values[key] = Number(slider.value);
        this.change();
      };
      row.append(slider, output);
      gauges.append(row, element('br'));
    }
    const boss = element('button', 'Configurar barras de coleções reais…');
    boss.type = 'button';
    boss.onclick = () => this.playerPanelButton?.click();
    gauges.append(boss);
    panel.insertBefore(gauges, tools);
    this.containerPanel = element('details');
    this.containerPanel.append(element('summary', 'Contêiner · dados de teste'));
    const slotsLabel = element('label', 'Slots '),
      titleLabel = element('label', 'Título ');
    this.containerSlots = element('input');
    this.containerSlots.type = 'number';
    this.containerSlots.min = '1';
    this.containerSlots.max = '54';
    this.containerSlots.step = '1';
    this.containerSlots.ariaLabel = 'Quantidade de slots do contêiner';
    this.containerTitle = element('input');
    this.containerTitle.ariaLabel = 'Título do contêiner';
    const updateContainer = () => {
      const count = Number(this.containerSlots.value);
      if (!Number.isInteger(count) || count < 1 || count > 54) {
        this.containerSlots.setCustomValidity('Use de 1 a 54 slots.');
        this.containerSlots.reportValidity();
        return;
      }
      this.containerSlots.setCustomValidity('');
      for (let row = 1; row <= 6; row++) {
        delete this.values['$container_rows_' + row];
        this.entries.delete('$container_rows_' + row);
      }
      this.values.$container_size = count;
      this.values.$container_title = this.containerTitle.value;
      this.values.$localize_title = false;
      this.change();
      this.renderList();
    };
    this.containerSlots.onchange = this.containerTitle.onchange = updateContainer;
    slotsLabel.append(this.containerSlots);
    titleLabel.append(this.containerTitle);
    this.containerPanel.append(
      slotsLabel,
      titleLabel,
      element(
        'p',
        'Dados simulados do contêiner aberto. A quantidade define a linha de layout fornecida pelo jogo.',
        'hint',
      ),
    );
    panel.insertBefore(this.containerPanel, tools);
    this.hudPanel = hud;
    this.gauges = gauges;
    this.topic = 'movingAround';
    this.topicSelect = element('select');
    this.topicSelect.title = 'Tópico da prévia How to Play';
    this.topicSelect.hidden = true;
    this.topicSelect.onchange = () => {
      this.topic = this.topicSelect.value;
      this.values['#section_title'] = 'howtoplay.' + this.topic;
      this.change();
    };
    panel.insertBefore(this.topicSelect, this.count);
  }
  setDocument(document) {
    this.documentStates ??= new WeakMap();
    if (this.currentDocument === document) return;
    this.selectedSymbols = new Set();
    this.selectionLabel = '';
    if (this.currentDocument)
      this.documentStates.set(this.currentDocument, {
        entries: this.entries,
        values: this.values,
        topic: this.topic,
        scenarioKeys: this.scenarioKeys,
      });
    const saved = this.documentStates.get(document);
    this.entries = saved?.entries || new Map();
    this.values = saved?.values || Object.create(null);
    this.topic = saved?.topic || 'movingAround';
    this.scenarioKeys = saved?.scenarioKeys || new Set();
    this.currentDocument = document;
    clearTimeout(this.hudTimer);
  }
  applyValues(values, { scenario = false } = {}) {
    if (scenario) {
      for (const key of this.scenarioKeys || [])
        if (!Object.hasOwn(values, key)) {
          delete this.values[key];
          this.entries.delete(key);
        }
      this.scenarioKeys = new Set(Object.keys(values));
      delete this.values['#visible'];
      this.entries.delete('#visible');
    }
    for (const [key, value] of Object.entries(values)) {
      this.values[key] = structuredClone(value);
      this.entries.delete(key);
    }
  }
  discover() {
    const containerData = this.context().documentData;
    this.containerPanel.hidden = containerData?.namespace !== 'data_driven_container';
    if (!this.containerPanel.hidden) {
      const values = { ...containerProfile(containerData, this.values), ...this.values };
      if (document.activeElement !== this.containerSlots) this.containerSlots.value = values.$container_size;
      if (document.activeElement !== this.containerTitle) this.containerTitle.value = values.$container_title;
    }
    if (this.scope.value === 'selection' && (this.selectionLabel || this.focusedSymbol)) {
      this.detected = new Set(this.selectedSymbols);
      if (this.focusedSymbol) this.detected.add(this.focusedSymbol);
      return;
    }
    const { scene, globals, documentData } = this.context();
    this.detected = new Set([
      ...this.entries.keys(),
      ...Object.keys(this.values),
      ...(this.scope.value === 'profile'
        ? [
            ...Object.keys(engineProfile),
            ...Object.keys(desktopProfile),
            ...Object.keys(previewBindings),
            ...Object.keys(globals),
          ]
        : scanSymbols(documentData).map(r => r.symbol)),
    ]);
    const seen = new WeakSet();
    const scan = value => {
      if (typeof value === 'string') {
        for (const m of value.matchAll(/[#\$][\w.]+/g)) this.detected.add(m[0]);
      } else if (value && typeof value === 'object' && !seen.has(value)) {
        seen.add(value);
        for (const [k, v] of Object.entries(value))
          if (k !== 'controls') {
            scan(k);
            scan(v);
          }
      }
    };
    if (this.scope.value === 'profile') scan(this.context().documentText || '');
    for (const n of scene.items) scan(n.raw || n.value);
  }
  sourceNodes() {
    const context = this.context(),
      scene = context.scene,
      keys = context.selectedKeys || [],
      signature = JSON.stringify(keys);
    if (this.sourceOrder?.items === scene.items && this.sourceOrder.signature === signature)
      return this.sourceOrder.nodes;
    const selected = scene.items.filter(n => keys.includes(n.key)),
      ordered = [],
      seen = new Set();
    const add = n => {
      if (!n || seen.has(n)) return;
      seen.add(n);
      ordered.push(n);
    };
    selected.forEach(add);
    const children = n => {
      for (const child of n.kids || []) {
        add(child);
        children(child);
      }
    };
    selected.forEach(children);
    scene.items.forEach(add);
    this.sourceOrder = { items: scene.items, signature, nodes: ordered };
    return ordered;
  }
  sourceNode(key) {
    return this.sourceNodes().find(n => key in n.vars);
  }
  isComputed(key) {
    const node = this.sourceNode(key),
      bindings = node && evaluate(node.raw.bindings, node.vars);
    return (
      Array.isArray(bindings) &&
      bindings.some(
        b =>
          evaluate(b.binding_type, node.vars) === 'view' &&
          evaluate(b.ignored, node.vars) !== true &&
          evaluate(b.binding_condition, node.vars) !== 'none' &&
          identifier(b.target_property_name, node.vars) === key,
      )
    );
  }
  current(key) {
    const entry = this.entries.get(key),
      { globals } = this.context();
    let value = Object.hasOwn(previewBindings, key)
      ? previewBindings[key]
      : Object.hasOwn(desktopProfile, key)
        ? desktopProfile[key]
        : globals[key];
    if (Object.hasOwn(this.values, key)) value = this.values[key];
    else {
      const source = this.sourceNode(key);
      if (source) value = evaluate(key, source.vars);
    }
    if (value === undefined || value === key)
      value = /visible|enabled|state|^#is_|^#has_|being_used|\$touch|\$gamepad/.test(key)
        ? false
        : /alpha|progress|scale|count|index/.test(key)
          ? 0
          : '';
    return {
      type:
        typeof value === 'boolean'
          ? 'boolean'
          : typeof value === 'number'
            ? 'slider'
            : typeof value === 'object'
              ? 'json'
              : 'text',
      ...entry,
      value,
    };
  }
  refreshComputed(discover = false) {
    if (discover) {
      const previous = JSON.stringify([...(this.detected || [])].sort());
      this.discover();
      if (previous !== JSON.stringify([...this.detected].sort())) {
        this.renderList();
        return;
      }
    }
    for (const card of [...this.list.children]) {
      const key = card.dataset.parameter;
      if (!key || Object.hasOwn(this.values, key) || card.contains(document.activeElement)) continue;
      const config = this.current(key),
        signature = JSON.stringify([config.type, config.value, this.isComputed(key)]);
      if (card.dataset.computedSignature !== signature) card.replaceWith(this.card(key));
    }
  }
  refresh() {
    const topics = [
      ...new Set(
        [
          ...(this.context().documentText || '').matchAll(
            /"source_control_name"\s*:\s*"([^"]+)_button_toggle"/g,
          ),
        ].map(m => m[1]),
      ),
    ];
    this.topicSelect.hidden = !topics.length;
    this.topicSelect.replaceChildren(...topics.map(t => new Option(t, t)));
    this.topicSelect.value = this.topic;
    this.discover();
    const types = new Set(
      this.context()
        .scene.items.map(n => n.value.renderer)
        .filter(Boolean),
    );
    if (this.hudPanel)
      this.hudPanel.hidden =
        !types.has('hud_player_renderer') &&
        !types.has('horse_jump_renderer') &&
        !this.detected.has('#hud_visible');
    if (this.gauges)
      this.gauges.hidden =
        !['heart_renderer', 'armor_renderer', 'hunger_renderer'].some(t => types.has(t)) &&
        !this.detected.has('#exp_progress') &&
        !this.detected.has('#boss_grid_dimension');
    if (this.playerPanelButton)
      this.playerPanelButton.hidden =
        !this.detected.has('#level_number') &&
        !this.detected.has('#exp_progress') &&
        !this.detected.has('#hud_visible') &&
        !types.has('heart_renderer');
    this.renderList();
  }
  focusSymbol(symbol) {
    this.focusedSymbol = symbol;
    this.scope.value = 'selection';
    this.kind.value = 'all';
    this.search.value = symbol;
    this.renderList();
    const card = [...this.list.children].find(n => n.dataset.parameter === symbol);
    card?.scrollIntoView({ block: 'nearest' });
    card?.querySelector('input,textarea,select')?.focus();
  }
  renderList() {
    this.visibility?.refresh();
    this.discover();
    const q = this.search.value.toLowerCase();
    const keys = [...this.detected]
      .filter(
        k =>
          (this.kind.value === 'all' || this.kind.value === 'custom'
            ? this.kind.value !== 'custom' || this.entries.has(k)
            : k.startsWith(this.kind.value)) && k.toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          Number(this.selectedSymbols?.has(b)) - Number(this.selectedSymbols?.has(a)) ||
          Number(this.entries.has(b)) - Number(this.entries.has(a)) ||
          a.localeCompare(b),
      );
    this.count.textContent =
      (this.selectionLabel ? 'Selecionado: ' + this.selectionLabel + ' · ' : '') +
      keys.length +
      ' parâmetros · ' +
      Object.keys(this.values).length +
      ' substituições' +
      (keys.length > (this.limit || 60) ? ' · ' + (this.limit || 60) + ' exibidos' : '');
    this.list.replaceChildren(...keys.slice(0, this.limit || 60).map(key => this.card(key)));
    if (keys.length > (this.limit || 60)) {
      const more = element('button', 'Mostrar mais 60');
      more.onclick = () => {
        this.limit = (this.limit || 60) + 60;
        this.renderList();
      };
      this.list.append(more);
    }
  }
  card(key) {
    const computed = this.isComputed(key),
      overridden = Object.hasOwn(this.values, key),
      locked = computed && !overridden;
    const config = this.current(key),
      card = element('section', undefined, 'sim-card');
    card.dataset.parameter = key;
    card.dataset.computedSignature = JSON.stringify([config.type, config.value, computed]);
    card.dataset.valueSource = Object.hasOwn(this.values, key) ? 'override' : 'computed';
    if (this.selectedSymbols?.has(key)) card.classList.add('selected-dependency');
    const title = element('div', undefined, 'sim-title');
    const label = element('button', key);
    label.style.overflowWrap = 'anywhere';
    label.title = 'Destacar na prévia e localizar no JSON';
    label.onclick = () => this.trace?.(key);
    const reset = element('button', locked ? '✎' : '↺');
    reset.title = Object.hasOwn(this.values, key)
      ? 'Substituição ativa: remover para voltar ao valor calculado'
      : 'Valor calculado a partir do controle selecionado e de suas dependências';
    reset.setAttribute('aria-label', 'Restaurar ' + key);
    reset.disabled = !computed && !Object.hasOwn(this.values, key) && !this.entries.has(key);
    if (locked) {
      reset.title = 'Substituir resultado calculado neste cenário';
      reset.setAttribute('aria-label', 'Substituir ' + key);
    }
    reset.onclick = () => {
      if (locked) {
        this.values[key] = structuredClone(config.value);
        this.entries.set(key, { ...config });
        this.change();
        card.replaceWith(this.card(key));
      } else {
        this.entries.delete(key);
        delete this.values[key];
        this.change();
        this.renderList();
      }
    };
    title.append(label, reset);
    const type = element('select');
    for (const [value, label] of [
      ['text', 'Texto'],
      ['boolean', 'Booleano'],
      ['number', 'Número'],
      ['slider', 'Slider'],
      ['json', 'JSON / array / cor'],
    ])
      type.append(new Option(label, value));
    type.value = config.type;
    type.disabled = locked;
    type.title = 'Alterar o tipo cria uma substituição de cenário; não altera a expressão no JSON.';
    type.onchange = () => {
      const value =
        type.value === 'boolean'
          ? false
          : ['number', 'slider'].includes(type.value)
            ? Number(config.value) || 0
            : type.value === 'json'
              ? Array.isArray(config.value) || (config.value && typeof config.value === 'object')
                ? config.value
                : [1, 1, 1]
              : String(config.value);
      this.entries.set(key, { ...config, type: type.value, value });
      this.values[key] = value;
      this.change();
      card.replaceWith(this.card(key));
    };
    const update = value => {
      config.value = value;
      this.entries.set(key, config);
      this.values[key] = value;
      card.classList.add('overridden');
      card.dataset.valueSource = 'override';
      reset.disabled = false;
      reset.title = 'Substituição ativa: remover para voltar ao valor calculado';
      this.change();
    };
    card.append(title, type);
    if (key === '#visible')
      card.append(
        element(
          'p',
          'Escopo global: força a visibilidade de vários controles e pode sobrepor popups/estados alternativos. Prefira Ativar com ancestrais no elemento selecionado ou um cenário de inventário.',
          'hint',
        ),
      );
    if (config.type === 'boolean') {
      const row = element('label', undefined, 'sim-boolean'),
        input = element('input');
      input.type = 'checkbox';
      input.checked = !!config.value;
      const value = element('span', input.checked ? 'true' : 'false');
      input.onchange = () => {
        value.textContent = String(input.checked);
        update(input.checked);
      };
      row.append(input, value);
      card.append(row);
    } else if (config.type === 'number' || config.type === 'slider') {
      const number = element('input');
      number.type = 'number';
      number.step = 'any';
      number.value = Number(config.value) || 0;
      number.setAttribute('aria-label', key);
      let slider;
      if (config.type === 'slider') {
        slider = element('input');
        slider.type = 'range';
        slider.min = config.min ?? 0;
        slider.max =
          config.max ??
          (/alpha|opacity|progress|color/.test(key) ? 1 : Math.max(100, Number(config.value) * 2));
        slider.step = config.step ?? 0.01;
        slider.value = Number(config.value) || 0;
        slider.oninput = () => {
          number.value = slider.value;
          update(Number(slider.value));
        };
        card.append(slider);
        const limits = element('div', undefined, 'sim-limits');
        for (const prop of ['min', 'max', 'step']) {
          const field = element('input');
          field.type = 'number';
          field.value = slider[prop];
          field.title = prop;
          field.setAttribute('aria-label', key + ' ' + prop);
          field.onchange = () => {
            if (Number.isFinite(Number(field.value)) && (prop !== 'step' || Number(field.value) > 0)) {
              config[prop] = Number(field.value);
              slider[prop] = field.value;
              this.entries.set(key, config);
            }
          };
          limits.append(field);
        }
        card.append(limits);
      }
      number.oninput = () => {
        if (Number.isFinite(number.valueAsNumber)) {
          if (slider) slider.value = number.value;
          update(number.valueAsNumber);
        }
      };
      card.append(number);
    } else {
      const input = element(config.type === 'json' ? 'textarea' : 'input');
      input.value = config.type === 'json' ? JSON.stringify(config.value) : String(config.value);
      input.setAttribute('aria-label', key);
      input.oninput = () => {
        try {
          const value = config.type === 'json' ? JSON.parse(input.value) : input.value;
          input.setCustomValidity('');
          update(value);
        } catch {
          input.setCustomValidity('JSON incompleto; a prévia mantém o último valor válido.');
        }
      };
      card.append(input);
    }
    if (overridden) card.classList.add('overridden');
    if (locked) {
      card.classList.add('computed-output');
      for (const input of card.querySelectorAll('input,textarea')) {
        if (input.type === 'checkbox' || input.type === 'range') input.disabled = true;
        else input.readOnly = true;
        input.title = 'Resultado calculado; use o lápis para criar uma substituição de cenário.';
      }
    }
    return card;
  }
}
