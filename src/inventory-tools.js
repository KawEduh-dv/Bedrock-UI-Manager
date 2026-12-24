import { InventoryLibrary } from './inventory-library.js';
import { PREVIEW_FONT_DEFAULT } from './text.js';
import { slotComponent } from './geometry.js';
import { parseRecipes, matchRecipe } from './recipes.js';
import { parseUI } from './model.js';
export class InventoryTools {
  constructor(host) {
    this.host = host;
    this.hover = null;
    this.drag = null;
    this.enabled = false;
    try {
      this.dragPreference = localStorage.getItem('bedrock-inventory-drag') !== 'false';
    } catch {
      this.dragPreference = true;
    }
  }
  enablePreferred() {
    this.enabled = this.dragPreference;
  }
  openLibrary() {
    this.enablePreferred();
    this.library ??= new InventoryLibrary(this);
    return this.library.open();
  }
  clearGhost() {
    this.ghost?.remove();
    this.ghost = null;
  }
  startGhost(event) {
    this.clearGhost();
    const s = this.drag,
      item = s && this.host.state.get(this.host.doc(), s.collection, s.index),
      img = item && this.host.preview.assets.images.get(item.texture);
    if (!item || !img) return;
    const ghost = document.createElement('div'),
      image = document.createElement('img'),
      count = document.createElement('span');
    image.src = img.src;
    image.style.cssText = 'width:100%;height:100%;image-rendering:pixelated';
    count.textContent = item.count > 1 ? item.count : '';
    count.style.cssText = 'position:absolute;right:0;bottom:0;color:white;text-shadow:1px 1px black';
    const size = 18 * this.host.preview.options.zoom;
    ghost.style.cssText =
      'position:fixed;left:0;top:0;pointer-events:none;z-index:450;width:' +
      size +
      'px;height:' +
      size +
      'px';
    ghost.append(image, count);
    document.body.append(ghost);
    this.ghost = ghost;
    this.moveGhost(event);
  }
  moveGhost(event) {
    if (this.ghost)
      this.ghost.style.transform = 'translate(' + (event.clientX + 8) + 'px,' + (event.clientY + 8) + 'px)';
  }
  slots() {
    return this.host
      .scene()
      .items.filter(
        n => n.value.renderer === 'inventory_item_renderer' && !n.hidden && !n.stateHidden && n.alpha > 0,
      )
      .map(n => ({
        node: n,
        rect: slotComponent(n) || n,
        collection: n.collectionName || n.vars.$item_collection_name,
        index: n.vars['#collection_index'] || 0,
      }))
      .filter(s => typeof s.collection === 'string' && !/^[#$]/.test(s.collection));
  }
  hit(p) {
    if (p.x < 0 || p.y < 0 || p.x > this.host.preview.options.width || p.y > this.host.preview.options.height)
      return null;
    return this.slots()
      .reverse()
      .find(
        s =>
          p.x >= s.rect.x &&
          p.x <= s.rect.x + s.rect.w &&
          p.y >= s.rect.y &&
          p.y <= s.rect.y + s.rect.h &&
          (!s.node.clip ||
            (p.x >= s.node.clip.x &&
              p.x <= s.node.clip.x + s.node.clip.w &&
              p.y >= s.node.clip.y &&
              p.y <= s.node.clip.y + s.node.clip.h)),
      );
  }
  draw() {
    if (this.document !== this.host.doc()) {
      this.document = this.host.doc();
      this.library?.close();
      this.enabled = false;
      this.pointerClient = null;
      this.drag = null;
      this.hover = null;
      this.clearGhost();
    }
    if (this.pointerClient)
      this.hover = this.hit(
        this.host.preview.point({ clientX: this.pointerClient.x, clientY: this.pointerClient.y }),
      );
    if (!this.hover) return;
    const c = this.host.preview.canvas,
      ctx = c.getContext('2d'),
      n = this.hover.rect || this.hover.node,
      scale = this.host.preview.options.zoom * devicePixelRatio;
    ctx.save();
    ctx.setTransform(...this.host.preview.coordinates().drawing);
    if (this.hover.node.clip) {
      const r = this.hover.node.clip;
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.clip();
    }
    ctx.fillStyle = '#65ca3b66';
    ctx.fillRect(n.x, n.y, n.w, n.h);
    ctx.strokeStyle = '#8be451';
    ctx.lineWidth = 1;
    ctx.strokeRect(n.x, n.y, n.w, n.h);
    const item = this.host.state.get(this.host.doc(), this.hover.collection, this.hover.index);
    if (item) {
      ctx.font = '8px ' + PREVIEW_FONT_DEFAULT;
      ctx.fillStyle = '#160b20ee';
      ctx.fillRect(n.x + 12, n.y - 13, Math.max(50, String(item.label || item.id).length * 5), 11);
      ctx.fillStyle = 'white';
      ctx.fillText(item.label || item.id, n.x + 14, n.y - 5);
    }
    ctx.restore();
  }
  consumeRecipe() {
    const c = this.crafting,
      h = this.host;
    for (const s of this.slots().filter(s => s.collection === c.input)) {
      const item = h.state.get(h.doc(), c.input, s.index);
      if (item)
        h.state.set(h.doc(), c.input, s.index, item.count > 1 ? { ...item, count: item.count - 1 } : null);
    }
    this.recipeStamp = null;
    this.updateRecipe();
  }
  updateRecipe() {
    const c = this.crafting,
      h = this.host;
    if (!c || c.document !== h.doc()) return;
    const stamp = JSON.stringify([h.state.export(h.doc()), this.recipes, c.input, c.output]);
    if (stamp === this.recipeStamp) return;
    this.recipeStamp = stamp;
    const slots = this.slots().filter(s => s.collection === c.input),
      size = Math.max(1, ...slots.map(s => s.index + 1)),
      grid = Array.from({ length: size }, (_, i) => h.state.get(h.doc(), c.input, i)),
      result = matchRecipe(this.recipes || [], grid, Math.round(Math.sqrt(size)) || 3),
      item = result && h.catalog().find(i => i.id === result.id);
    h.state.set(h.doc(), c.output, 0, item ? { ...item, count: result.count } : null);
  }
  open() {
    this.enablePreferred();
    const h = this.host,
      dialog = document.createElement('dialog');
    dialog.className = 'symbol-browser';
    const title = document.createElement('h2');
    title.textContent = 'Inventário de teste · não altera JSON';
    const hint = document.createElement('p');
    hint.textContent =
      'Coleções e slots detectados no preview. Ícones vêm dos recursos do pack. Ative arraste para trocar itens; desative para editar controles.';
    const error = document.createElement('p'),
      search = document.createElement('input'),
      items = document.createElement('select'),
      slots = document.createElement('select'),
      count = document.createElement('input'),
      locked = document.createElement('input');
    search.placeholder = 'Buscar item';
    search.setAttribute('aria-label', 'Buscar item de teste');
    items.size = 8;
    items.style.width = '100%';
    items.setAttribute('aria-label', 'Item de teste');
    slots.setAttribute('aria-label', 'Slot de teste');
    count.type = 'number';
    count.min = 1;
    count.max = 999;
    count.value = 1;
    count.setAttribute('aria-label', 'Quantidade do item');
    locked.type = 'checkbox';
    locked.setAttribute('aria-label', 'Item bloqueado');
    const slotData = this.slots();
    slotData.forEach((s, i) =>
      slots.append(
        new Option(s.collection + ' [' + s.index + '] · ' + s.node.parent?.runtimeName, String(i)),
      ),
    );
    const durabilityTotal = document.createElement('input'),
      durabilityRemaining = document.createElement('input');
    for (const [field, label] of [
      [durabilityTotal, 'Durabilidade máxima'],
      [durabilityRemaining, 'Durabilidade restante'],
    ]) {
      field.type = 'number';
      field.min = 0;
      field.value = 0;
      field.setAttribute('aria-label', label);
      dialog.append(label, field);
    }
    const catalog = h.catalog(),
      gallery = document.createElement('div');
    gallery.className = 'inventory-item-gallery';
    gallery.setAttribute('aria-label', 'Ícones dos itens de teste');
    gallery.setAttribute('data-user-content', '');
    let generation = 0;
    const filter = () => {
      const token = ++generation,
        matches = catalog.filter(i =>
          (i.id + ' ' + i.label).toLocaleLowerCase().includes(search.value.toLocaleLowerCase()),
        );
      items.replaceChildren(...matches.slice(0, 300).map(i => new Option(i.label + ' · ' + i.id, i.id)));
      if (items.options.length) items.selectedIndex = 0;
      gallery.replaceChildren();
      for (const item of matches.slice(0, 72)) {
        const cell = document.createElement('button'),
          img = document.createElement('img'),
          label = document.createElement('span');
        cell.type = 'button';
        cell.title = item.label + ' · ' + item.id + (item.unresolvedIcon ? ' · Textura não resolvida' : '');
        cell.setAttribute('aria-pressed', String(item.id === items.value));
        img.alt = '';
        label.textContent = item.label;
        cell.append(img, label);
        cell.onclick = () => {
          items.value = item.id;
          for (const button of gallery.children) button.setAttribute('aria-pressed', String(button === cell));
        };
        gallery.append(cell);
        (item.texture ? h.preview.assets.load(item.texture) : Promise.resolve(null)).then(image => {
          if (token === generation && cell.isConnected && image) img.src = image.src;
        });
      }
    };
    search.oninput = filter;
    filter();
    const selected = () => {
      const s = slotData[Number(slots.value)];
      if (!s) throw Error('Nenhum slot com coleção disponível nesta raiz.');
      return s;
    };
    const button = (label, run) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = async () => {
        try {
          await run();
          h.change();
        } catch (e) {
          error.textContent = e.message;
        }
      };
      return b;
    };
    dialog.append(
      title,
      hint,
      button('Biblioteca lateral de itens', () => {
        dialog.close();
        dialog.remove();
        this.openLibrary();
      }),
      search,
      gallery,
      items,
      slots,
      ' Quantidade ',
      count,
      ' Bloqueado ',
      locked,
      button('Colocar no slot', () => {
        const s = selected(),
          item = catalog.find(i => i.id === items.value);
        if (item)
          h.state.set(h.doc(), s.collection, s.index, {
            ...item,
            count: Number(count.value),
            locked: locked.checked,
            durabilityTotal: Number(durabilityTotal.value),
            durabilityRemaining: Number(durabilityRemaining.value),
          });
      }),
      button('Remover do slot', () => {
        const s = selected();
        h.state.set(h.doc(), s.collection, s.index, null);
      }),
      button('Preencher slots detectados', () => {
        slotData.forEach((s, i) => {
          if (catalog.length)
            h.state.set(h.doc(), s.collection, s.index, {
              ...catalog[i % catalog.length],
              count: Number(count.value),
            });
        });
      }),
      button('Limpar inventário simulado', () => h.state.state(h.doc()).clear()),
    );
    const mode = document.createElement('label'),
      check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = this.enabled;
    check.setAttribute('aria-label', 'Arrastar itens no preview');
    check.onchange = () => {
      this.enabled = check.checked;
      this.dragPreference = check.checked;
      try {
        localStorage.setItem('bedrock-inventory-drag', String(check.checked));
      } catch {}
      h.change();
    };
    mode.append(check, ' Arrastar itens no preview (modo separado da edição)');
    dialog.append(document.createElement('br'), mode);
    const inputCollection = document.createElement('select'),
      outputCollection = document.createElement('select');
    inputCollection.setAttribute('aria-label', 'Coleção de ingredientes');
    outputCollection.setAttribute('aria-label', 'Coleção do resultado');
    const collections = [...new Set(slotData.map(s => s.collection))];
    for (const c of collections) {
      inputCollection.append(new Option(c, c));
      outputCollection.append(new Option(c, c));
    }
    inputCollection.value = collections.find(c => /craft.*input/.test(c)) || collections[0] || '';
    outputCollection.value = collections.find(c => /craft.*(output|result)/.test(c)) || '';
    dialog.append(
      document.createElement('br'),
      button('Importar receita JSON', async () => {
        const asset = await window.studio.entityAsset('recipes');
        if (asset) {
          const parsed = parseUI(asset.text);
          if (parsed.issues.length) throw Error('Receita JSON inválida.');
          this.recipes ??= [];
          this.recipes.push(...parseRecipes(parsed.data));
          error.textContent = this.recipes.length + ' receita(s) carregada(s).';
        }
      }),
      ' Ingredientes ',
      inputCollection,
      ' Resultado ',
      outputCollection,
      button('Visualizar receitas carregadas', () => {
        const box = document.createElement('dialog'),
          list = document.createElement('select'),
          text = document.createElement('pre'),
          close = document.createElement('button');
        list.size = 10;
        list.setAttribute('aria-label', 'Receitas carregadas');
        (this.recipes || []).forEach((r, i) =>
          list.append(new Option(r.id + ' → ' + r.result.id + ' ×' + r.result.count, String(i))),
        );
        list.onchange = () => {
          text.textContent = JSON.stringify(this.recipes[Number(list.value)], null, 2);
        };
        if (list.options.length) {
          list.selectedIndex = 0;
          list.onchange();
        }
        close.textContent = 'Fechar receitas';
        close.onclick = () => {
          box.close();
          box.remove();
        };
        box.append(list, text, close);
        document.body.append(box);
        box.showModal();
      }),
      button('Receita simulada em JSON', () => {
        const box = document.createElement('dialog'),
          field = document.createElement('textarea'),
          error = document.createElement('p');
        field.setAttribute('aria-label', 'JSON da receita simulada');
        field.rows = 12;
        field.cols = 65;
        field.value = JSON.stringify(
          {
            'minecraft:recipe_shaped': {
              description: { identifier: 'editor:recipe' },
              pattern: ['AAA', 'AAA', 'AAA'],
              key: { A: { item: 'minecraft:oak_log' } },
              result: { item: 'minecraft:oak_planks', count: 4 },
            },
          },
          null,
          2,
        );
        const apply = document.createElement('button');
        apply.textContent = 'Adicionar receita simulada';
        apply.onclick = () => {
          try {
            this.recipes ??= [];
            this.recipes.push(...parseRecipes(parseUI(field.value).data));
            this.recipeStamp = null;
            box.close();
            box.remove();
            h.change();
          } catch (e) {
            error.textContent = e.message;
          }
        };
        box.append(field, apply, error);
        document.body.append(box);
        box.showModal();
      }),
      button('Ativar resultado de receita verificada', () => {
        if (
          !inputCollection.value ||
          !outputCollection.value ||
          inputCollection.value === outputCollection.value
        )
          throw Error('Escolha coleções diferentes para entrada e resultado.');
        this.crafting = { document: h.doc(), input: inputCollection.value, output: outputCollection.value };
        this.updateRecipe();
      }),
    );
    const name = document.createElement('input');
    name.placeholder = 'Nome do cenário';
    name.setAttribute('aria-label', 'Nome do inventário de teste');
    const scenarios = document.createElement('select');
    scenarios.setAttribute('aria-label', 'Cenário de inventário');
    const loadList = async () => {
      const lib = await window.studio.library();
      scenarios.replaceChildren(...(lib.inventories || []).map((s, i) => new Option(s.name, String(i))));
    };
    loadList();
    dialog.append(
      document.createElement('br'),
      name,
      button('Salvar inventário de teste', async () => {
        const lib = await window.studio.library();
        lib.inventories ??= [];
        lib.inventories.push({ name: name.value || 'Inventário', items: h.state.export(h.doc()) });
        await window.studio.library(lib);
        await loadList();
      }),
      scenarios,
      button('Carregar inventário de teste', async () => {
        const lib = await window.studio.library(),
          scenario = lib.inventories?.[Number(scenarios.value)];
        if (scenario) h.state.import(h.doc(), scenario.items);
      }),
      error,
      button('Fechar', () => {
        dialog.close();
        dialog.remove();
      }),
    );
    document.body.append(dialog);
    dialog.showModal();
  }
}
