import { identifier } from './expression.js';
export const inventoryCategories = ['construct', 'equipment', 'items', 'nature', 'search'];
export function inventoryBindings(mode = 'recipe', category = 'construct', table = false, count = 0) {
  const creative = mode === 'creative';
  return Object.assign(
    {
      '$top_half_variant': table ? 'crafting.crafting_panel_top_half' : 'crafting.survival_panel_top_half',
      '#is_survival_layout': mode === 'survival',
      '#is_recipe_book_layout': mode === 'recipe',
      '#is_creative_layout': creative,
      '#is_creative_mode': creative,
      '#is_creative_and_recipe_book_layout': false,
      '#is_creative_and_creative_layout': creative,
      '#needs_crafting_table': table,
      '#is_left_tab_inventory': false,
      '#recipe_book_total_items': count,
      '#crafting_label_text': 'container.crafting',
      '#tab_label_text':
        category === 'search'
          ? 'craftingScreen.tab.allItems'
          : 'craftingScreen.tab.' +
            ({ construct: 'construction', equipment: 'equipment', items: 'items', nature: 'nature' }[
              category
            ] || 'allItems'),
      '#construction_tab_visible': true,
      '#equipment_tab_visible': true,
      '#items_tab_visible': true,
      '#nature_tab_visible': true,
      '#scroll_bar_visible': count > 40,
    },
    ...inventoryCategories.map(k => ({ ['#is_left_tab_' + k]: k === category })),
  );
}
export class InventoryWorkbench {
  constructor(host) {
    this.host = host;
    this.docs = new WeakMap();
  }
  state() {
    const doc = this.host.doc();
    if (!this.docs.has(doc))
      this.docs.set(doc, { mode: 'recipe', category: 'construct', table: false, rows: {}, search: '' });
    return this.docs.get(doc);
  }
  adoptContext() {
    if (this.host.doc().data?.namespace !== 'crafting') return;
    const state = this.state(),
      values = this.host.simulator.values;
    if (typeof values['#needs_crafting_table'] === 'boolean') state.table = values['#needs_crafting_table'];
    const mode = ['creative', 'recipe', 'survival'].find(
      mode => values['#is_' + (mode === 'recipe' ? 'recipe_book' : mode) + '_layout'] === true,
    );
    if (mode) state.mode = mode;
    return state;
  }
  apply(notify = true) {
    const s = this.state(),
      items = (
        s.rows[s.category] ||
        (s.category === 'search'
          ? [
              ...new Map(
                Object.values(s.rows)
                  .flat()
                  .map(i => [i.id, i]),
              ).values(),
            ]
          : [])
      ).filter(i => !s.search || i.id.includes(s.search)),
      values = this.host.simulator.values;
    delete values['#visible'];
    const bindings = inventoryBindings(s.mode, s.category, s.table, items.length);
    if (this.host.simulator.applyValues) this.host.simulator.applyValues(bindings);
    else Object.assign(values, bindings);
    values['#recipe_book'] = items.map(i => ({
      '#recipe_hover_text': i.id,
      '#recipe_craftable_count': i.count || 1,
      '#recipe_group_visible': false,
    }));
    const inventory = this.host.inventory;
    for (const key of [...inventory.state(this.host.doc()).keys()])
      if (key.startsWith('recipe_book|')) inventory.state(this.host.doc()).delete(key);
    items.forEach((item, index) => inventory.set(this.host.doc(), 'recipe_book', index, item));
    if (notify) this.host.change();
  }
  text(item, text) {
    if (
      this.host.doc().data?.namespace === 'crafting' &&
      item?.value.property_bag?.['#property_field'] === '#item_name'
    ) {
      this.state().search = String(text);
      this.apply();
    }
  }
  activate(item, notify = true) {
    if (this.host.doc().data?.namespace !== 'crafting') return;
    this.adoptContext();
    const key = identifier(item.raw.$toggle_state_binding_name || '$toggle_state_binding_name', item.vars);
    const category = inventoryCategories.find(k => key === '#is_left_tab_' + k);
    if (category) {
      this.state().category = category;
      this.apply(notify);
    } else if (['#is_creative_layout', '#is_recipe_book_layout', '#is_survival_layout'].includes(key)) {
      this.state().mode =
        key === '#is_creative_layout' ? 'creative' : key === '#is_survival_layout' ? 'survival' : 'recipe';
      this.apply(notify);
    }
  }
  open() {
    if (this.host.doc().data?.namespace !== 'crafting')
      throw Error('Abra inventory_screen.json ou crafting_screen.json da base/pack.');
    this.adoptContext();
    const d = document.createElement('dialog');
    d.className = 'dynamic-scenarios';
    const s = this.state(),
      el = (tag, text) => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        return e;
      },
      button = (text, fn) => {
        const b = el('button', text);
        b.onclick = () => {
          try {
            fn();
          } catch (e) {
            status.textContent = e.message;
          }
        };
        return b;
      },
      status = el('p');
    d.append(
      el('h2', 'Inventário completo · áreas e estados'),
      el(
        'p',
        'SIMULAÇÃO: configura abas e dados locais. Para editar aparência/estrutura, escolha um controle no Inspector ou em Todos os elementos. As categorias abaixo contêm os itens de teste que você atribuir; não são o catálogo oficial do jogo.',
      ),
    );
    const mode = el('select');
    mode.setAttribute('aria-label', 'Layout do inventário');
    for (const [l, v] of [
      ['Sobrevivência', 'survival'],
      ['Livro de receitas + inventário', 'recipe'],
      ['Criativo', 'creative'],
    ])
      mode.append(new Option(l, v));
    mode.value = s.mode;
    mode.onchange = () => {
      s.mode = mode.value;
      this.apply();
    };
    const cat = el('select');
    cat.setAttribute('aria-label', 'Categoria esquerda');
    for (const [i, k] of inventoryCategories.entries())
      cat.append(new Option(['Construção', 'Equipamento', 'Itens', 'Natureza', 'Busca'][i], k));
    cat.value = s.category;
    cat.onchange = () => {
      s.category = cat.value;
      refresh();
      this.apply();
    };
    const table = el('input');
    table.type = 'checkbox';
    table.checked = s.table;
    table.setAttribute('aria-label', 'Crafting 3 por 3');
    table.onchange = () => {
      s.table = table.checked;
      this.apply();
    };
    const search = el('input');
    search.setAttribute('aria-label', 'Busca no inventário');
    search.placeholder = 'Buscar nos itens de teste';
    search.value = s.search;
    search.oninput = () => {
      s.search = search.value;
      this.apply();
    };
    d.append(mode, cat, ' Crafting 3×3 ', table, search);
    const list = el('select');
    list.size = 8;
    list.setAttribute('aria-label', 'Itens da categoria');
    const picker = el('select');
    picker.setAttribute('aria-label', 'Adicionar item à categoria');
    for (const item of this.host.catalog()) picker.append(new Option(item.label, item.id));
    const refresh = () =>
      list.replaceChildren(
        ...(s.rows[s.category] || []).map(
          (item, i) => new Option(i + ' · ' + (item.label || item.id) + ' · ' + item.id, String(i)),
        ),
      );
    d.append(
      picker,
      button('Adicionar à categoria', () => {
        const item = this.host.catalog().find(i => i.id === picker.value);
        if (item) {
          (s.rows[s.category] ??= []).push({ ...item });
          refresh();
          this.apply();
        }
      }),
      button('Preencher categoria (40 amostras)', () => {
        s.rows[s.category] = this.host
          .catalog()
          .slice(0, 40)
          .map(i => ({ ...i }));
        refresh();
        this.apply();
      }),
      list,
      button('Remover da categoria', () => {
        if (list.selectedIndex >= 0) {
          s.rows[s.category].splice(list.selectedIndex, 1);
          refresh();
          this.apply();
        }
      }),
      button('Limpar categoria', () => {
        s.rows[s.category] = [];
        refresh();
        this.apply();
      }),
      button('Aplicar estado', () => this.apply()),
      button('Editar todos os detalhes / elementos', () => {
        d.close();
        d.remove();
        this.host.elements.open();
      }),
      button('Itens, slots e receitas de crafting', () => {
        d.close();
        d.remove();
        this.host.items.open();
      }),
      status,
      button('Fechar', () => {
        d.close();
        d.remove();
      }),
    );
    document.body.append(d);
    refresh();
    d.showModal();
  }
}
