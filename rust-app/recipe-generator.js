(() => {
  'use strict';

  const stations = {
    crafting_table: 'Bancada de trabalho',
    stonecutter: 'Cortador de pedras',
    furnace: 'Fornalha',
    blast_furnace: 'Alto-forno',
    smoker: 'Defumador',
    campfire: 'Fogueira',
    soul_campfire: 'Fogueira das almas',
    brewing_stand: 'Suporte de poções',
    smithing_table: 'Mesa de ferraria',
  };
  const types = {
    shaped: ['Crafting com formato', ['crafting_table']],
    shapeless: ['Crafting sem ordem', ['crafting_table', 'stonecutter']],
    furnace: ['Cozimento', ['furnace', 'blast_furnace', 'smoker', 'campfire', 'soul_campfire']],
    brewing_mix: ['Poção: mistura', ['brewing_stand']],
    brewing_container: ['Poção: recipiente', ['brewing_stand']],
    smithing_transform: ['Melhoria de equipamento', ['smithing_table']],
    smithing_trim: ['Ornamento de armadura', ['smithing_table']],
  };

  function node(tag, text, attrs = {}) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    return element;
  }

  function field(parent, caption, control) {
    const label = node('label');
    label.append(node('span', caption), control);
    parent.append(label);
    return control;
  }

  window.__openRecipeGenerator = async ({ call, compose }) => {
    const dialog = node('dialog', '', { class: 'recipe-generator', 'aria-label': 'Gerador de receitas' });
    const header = node('header');
    const body = node('div', '', { class: 'recipe-generator-body' });
    const library = node('aside');
    const form = node('section', '', { class: 'recipe-generator-form' });
    const preview = node('section');
    const status = node('p', 'Carregando itens…', { role: 'status' });
    const title = node('h2', 'Gerador de receitas');

    function button(caption, run) {
      const control = node('button', caption, { type: 'button' });
      control.onclick = async () => {
        try {
          await run();
        } catch (error) {
          status.textContent = error.message || String(error);
        }
      };
      return control;
    }

    function input(label, attrs = {}) {
      return node('input', '', { 'aria-label': label, ...attrs });
    }

    const settings = node('div', '', { class: 'recipe-generator-fields' });
    const id = field(
      settings,
      'ID da nova receita',
      input('ID da nova receita', { value: 'meu_addon:nova_receita' }),
    );
    const kind = field(settings, 'Tipo', node('select', '', { 'aria-label': 'Tipo da nova receita' }));
    const station = field(
      settings,
      'Estação',
      node('select', '', { 'aria-label': 'Estação da nova receita' }),
    );
    for (const [value, [caption]] of Object.entries(types)) kind.add(new Option(caption, value));

    const board = node('div', '', { class: 'recipe-generator-board' });
    const boardTitle = node('h3');
    const flow = node('div', '', { class: 'recipe-generator-flow' });
    const slots = node('div', '', { class: 'recipe-generator-grid' });
    const arrow = node('span', '→', { 'aria-hidden': 'true', class: 'recipe-generator-arrow' });
    const primaryResult = node('div', '', { class: 'recipe-generator-result' });
    const result = input('Item produzido', { placeholder: 'minecraft:iron_sword' });
    const count = input('Quantidade produzida', { type: 'number', min: '1', max: '65535', value: '1' });
    const dynamic = node('p', 'O resultado usa a armadura, o molde e o material escolhidos.');
    primaryResult.append(node('strong', 'Resultado'), result, count, dynamic);
    flow.append(slots, arrow, primaryResult);
    board.append(boardTitle, flow);

    const cells = [];
    let active;
    function bindItemField(control) {
      control.onfocus = () => {
        if (active) delete active.dataset.recipeTarget;
        active = control;
        control.dataset.recipeTarget = 'true';
      };
      control.ondragover = event => event.preventDefault();
      control.ondrop = event => {
        event.preventDefault();
        control.value = event.dataTransfer.getData('text/plain');
        changed();
      };
    }
    for (let i = 0; i < 9; i++) {
      const cell = node('div', '', { class: 'recipe-generator-slot' });
      const control = input('Ingrediente ' + (i + 1));
      const caption = node('span', String(i + 1));
      const icon = node('img', '', { alt: '', hidden: '' });
      bindItemField(control);
      cell.append(icon, caption, control);
      slots.append(cell);
      cells.push({ cell, control, caption, icon });
    }
    bindItemField(result);
    active = cells[0].control;

    const advanced = node('details', '', { class: 'recipe-generator-advanced' });
    advanced.append(node('summary', 'Configurações da receita'));
    const customStations = field(
      advanced,
      'Tags de estações extras',
      input('Tags de estações extras', {
        placeholder: 'Separe as tags com vírgulas',
      }),
    );
    const craftOptions = node('div');
    const group = field(craftOptions, 'Grupo no livro de receitas', input('Grupo no livro de receitas'));
    const priority = field(craftOptions, 'Prioridade', input('Prioridade', { type: 'number', step: '1' }));
    const symmetry = input('Permitir espelhar o padrão', { type: 'checkbox', checked: '' });
    const symmetryRow = node('label', 'Permitir espelhar o padrão');
    symmetryRow.append(symmetry);
    craftOptions.append(symmetryRow);
    const unlockStyle = node('select', '', { 'aria-label': 'Condição de desbloqueio' });
    for (const [value, name] of [
      ['', 'Usar padrão do jogo'],
      ['AlwaysUnlocked', 'Sempre desbloqueada'],
      ['PlayerInWater', 'Entrar na água'],
      ['PlayerHasManyItems', 'Carregar muitos itens'],
      ['item', 'Obter um item'],
    ])
      unlockStyle.add(new Option(name, value));
    field(craftOptions, 'Desbloqueio', unlockStyle);
    const unlockItem = field(craftOptions, 'Item de desbloqueio', input('Item de desbloqueio'));
    bindItemField(unlockItem);
    advanced.append(craftOptions);

    const outputs = node('div', '', { class: 'recipe-generator-outputs' });
    const extraRows = [];
    const addOutput = button('Adicionar resultado', () => {
      const row = node('div');
      const item = input('Item do resultado adicional', { placeholder: 'namespace:item' });
      const quantity = input('Quantidade adicional', { type: 'number', min: '1', max: '65535', value: '1' });
      const entry = { item, quantity };
      bindItemField(item);
      row.append(
        item,
        quantity,
        button('Remover', () => {
          extraRows.splice(extraRows.indexOf(entry), 1);
          row.remove();
          addOutput.disabled = false;
          changed();
        }),
      );
      extraRows.push(entry);
      outputs.insertBefore(row, addOutput);
      addOutput.disabled = extraRows.length >= 8;
      item.focus();
      changed();
    });
    outputs.append(addOutput);
    craftOptions.append(outputs);

    const search = input('Buscar itens para a receita', {
      type: 'search',
      placeholder: 'Buscar pelo nome ou ID',
    });
    const vanilla = input('Somente itens vanilla', { type: 'checkbox' });
    const items = node('div', '', { class: 'recipe-generator-items' });
    const countItems = node('small', '', { role: 'status' });
    library.append(node('h3', 'Itens disponíveis'), search);
    field(library, 'Somente vanilla', vanilla);
    library.append(
      countItems,
      items,
      node(
        'p',
        'Escolha um campo e clique em um item, ou arraste o item para o campo. Use #namespace:tag para inserir uma tag.',
      ),
    );

    const image = node('div', '', { class: 'recipe-generator-preview' });
    const raw = node('pre');
    const source = node('details');
    source.append(node('summary', 'JSON da receita'), raw);
    const outputIndex = node('select', '', { 'aria-label': 'Resultado exibido na prévia' });
    outputIndex.hidden = true;
    preview.append(node('h3', 'Prévia da estação'), image, outputIndex, source);

    const itemIcons = new Map();
    const templates = new Map();
    let draft = null;
    let previewGeneration = 0;
    let queryGeneration = 0;
    let previewTimer;
    let queryTimer;
    let observer;

    async function loadIcons(ids) {
      const missing = [...new Set(ids)].filter(id => id && !id.startsWith('#') && !itemIcons.has(id));
      for (let i = 0; i < missing.length; i += 12) {
        const icons = await call({ action: 'generatorIcons', ids: missing.slice(i, i + 12) });
        for (const [id, icon] of Object.entries(icons)) itemIcons.set(id, icon?.data || '');
        while (itemIcons.size > 192) itemIcons.delete(itemIcons.keys().next().value);
      }
    }

    async function refreshItems() {
      const ticket = ++queryGeneration;
      const rows = await call({
        action: 'generatorItems',
        query: search.value,
        vanillaOnly: vanilla.checked,
      });
      if (ticket !== queryGeneration || !dialog.open) return;
      observer?.disconnect();
      const loaded = new WeakMap();
      observer = new IntersectionObserver(
        async entries => {
          const visible = entries.filter(entry => entry.isIntersecting);
          visible.forEach(entry => observer?.unobserve(entry.target));
          try {
            await loadIcons(visible.map(entry => loaded.get(entry.target)));
            if (ticket !== queryGeneration || !dialog.open) return;
            for (const { target } of visible) {
              const data = itemIcons.get(loaded.get(target));
              if (target.isConnected && data) target.src = data;
            }
          } catch (error) {
            status.textContent = error.message;
          }
        },
        { root: items, rootMargin: '100px' },
      );
      items.replaceChildren();
      for (const row of rows.items) {
        const item = button('', () => {
          if (!active || active.closest('[hidden]')) active = cells[0].control;
          active.value = row.id;
          active.focus();
          changed();
        });
        const art = node('img', '', { alt: '' });
        const labels = node('span');
        labels.append(node('strong', row.name), node('small', row.id));
        item.append(art, labels);
        item.title = row.id;
        item.draggable = true;
        item.ondragstart = event => event.dataTransfer.setData('text/plain', row.id);
        items.append(item);
        loaded.set(art, row.id);
        observer.observe(art);
      }
      countItems.textContent = rows.total + ' itens encontrados · até 60 por pesquisa';
    }

    function syncBoard() {
      const brewing = kind.value.startsWith('brewing');
      const smithing = kind.value.startsWith('smithing');
      const trim = kind.value === 'smithing_trim';
      const crafting = ['shaped', 'shapeless'].includes(kind.value);
      const roles = brewing
        ? ['Poção de entrada', 'Reagente']
        : smithing
          ? ['Molde', 'Equipamento', 'Material']
          : station.value === 'stonecutter' || kind.value === 'furnace'
            ? ['Entrada']
            : [];
      boardTitle.textContent = stations[station.value] || station.value;
      board.dataset.layout = roles.length ? 'row' : 'grid';
      cells.forEach(({ cell, control, caption }, index) => {
        cell.hidden = roles.length > 0 && index >= roles.length;
        caption.textContent = roles[index] || String(index + 1);
        control.setAttribute('aria-label', roles[index] || 'Ingrediente ' + (index + 1));
      });
      result.hidden = trim;
      count.hidden = !crafting;
      dynamic.hidden = !trim;
      craftOptions.hidden = !crafting;
      symmetryRow.hidden = kind.value !== 'shaped';
      unlockItem.parentElement.hidden = unlockStyle.value !== 'item';
    }

    function value() {
      return {
        id: id.value.trim(),
        kind: kind.value,
        station: station.value,
        stations: customStations.value
          .split(',')
          .map(tag => tag.trim())
          .filter(Boolean),
        slots: cells.map(({ cell, control }) => (cell.hidden ? '' : control.value.trim())),
        result: result.value.trim(),
        count: count.hidden ? 1 : Number(count.value),
        group: group.value.trim(),
        priority: priority.value ? Number(priority.value) : null,
        symmetry: symmetry.checked,
        unlock: unlockStyle.value === 'item' ? unlockItem.value.trim() : unlockStyle.value,
        extraResults: extraRows.map(({ item, quantity }) => ({
          item: item.value.trim(),
          count: Number(quantity.value),
        })),
      };
    }

    async function paint(data, ticket) {
      const rendered = await compose(data, {
        scale: 3,
        station: station.value,
        labels: true,
        slots: true,
        transparent: false,
        outputIndex: Number(outputIndex.value),
      });
      if (dialog.open && ticket === previewGeneration) image.replaceChildren(rendered.canvas);
    }

    async function render(strict = false) {
      clearTimeout(previewTimer);
      const ticket = ++previewGeneration;
      const input = value();
      let result;
      try {
        result = await call({ action: 'draftRecipe', value: input });
      } catch (error) {
        if (ticket !== previewGeneration || !dialog.open) return;
        if (strict) status.textContent = error.message || String(error);
        const key = input.kind + ':' + input.station;
        if (!templates.has(key))
          templates.set(
            key,
            await call({ action: 'generatorLayout', kind: input.kind, station: input.station }),
          );
        const template = templates.get(key);
        template.classicLayout.title = stations[input.station];
        await paint(template, ticket);
        return;
      }
      if (!dialog.open || ticket !== previewGeneration) return;
      draft = result;
      const names = result.view.resolved.slice(result.view.recipe.inputs.length).map(row => row.name);
      outputIndex.replaceChildren(...names.map((name, index) => new Option(name, index)));
      outputIndex.hidden = names.length < 2;
      raw.textContent = JSON.stringify(result.document, null, 2);
      save.disabled = false;
      await paint(result.view, ticket);
      if (!dialog.open || ticket !== previewGeneration) return;
      status.textContent = 'Receita válida. Pronta para exportar.';
    }

    async function paintSlots() {
      const values = cells.map(({ cell, control }) => (cell.hidden ? '' : control.value.trim()));
      await loadIcons(values);
      for (const [index, { control, icon }] of cells.entries()) {
        if (values[index] !== control.value.trim() || !dialog.open) continue;
        const src = itemIcons.get(values[index]);
        icon.hidden = !src;
        if (src) icon.src = src;
        else icon.removeAttribute('src');
      }
    }

    function changed() {
      draft = null;
      clearTimeout(previewTimer);
      ++previewGeneration;
      save.disabled = true;
      raw.textContent = '';
      outputIndex.hidden = true;
      status.textContent = '';
      previewTimer = setTimeout(() => {
        void Promise.all([render(), paintSlots()]).catch(error => {
          status.textContent = error.message;
        });
      }, 240);
    }

    function changeType() {
      const available = types[kind.value][1];
      station.replaceChildren(...available.map(value => new Option(stations[value], value)));
      syncBoard();
      changed();
    }

    const inspect = button('Conferir receita', () => render(true));
    const save = button('Exportar nova receita JSON', async () => {
      if (!draft) return;
      const saved = await call({ action: 'exportRecipe', value: value() });
      if (saved) status.textContent = 'Receita exportada.';
    });
    const formActions = node('div', '', { class: 'recipe-generator-actions' });
    formActions.append(inspect, save);
    form.append(settings, board, advanced, formActions);
    body.append(library, form, preview);
    header.append(
      title,
      button('Fechar gerador', () => dialog.close()),
    );
    dialog.append(header, body, status);
    dialog.addEventListener(
      'close',
      () => {
        clearTimeout(queryTimer);
        clearTimeout(previewTimer);
        ++previewGeneration;
        ++queryGeneration;
        observer?.disconnect();
        dialog.remove();
      },
      { once: true },
    );

    kind.onchange = changeType;
    station.onchange = unlockStyle.onchange = () => {
      syncBoard();
      changed();
    };
    form.addEventListener('input', changed);
    search.oninput = () => {
      clearTimeout(queryTimer);
      queryTimer = setTimeout(
        () =>
          refreshItems().catch(error => {
            status.textContent = error.message;
          }),
        180,
      );
    };
    vanilla.onchange = () =>
      refreshItems().catch(error => {
        status.textContent = error.message;
      });
    outputIndex.onchange = () => {
      if (draft) void paint(draft.view, ++previewGeneration);
    };
    save.disabled = true;
    document.body.append(dialog);
    dialog.showModal();
    try {
      await refreshItems();
      if (dialog.open) changeType();
    } catch (error) {
      status.textContent = error.message || String(error);
    }
  };
})();
