const catalogs = new WeakMap();
export const vanillaAuxItems = {
  48627712: ['netherite_ingot', 'netherite_ingot'],
  25427968: ['emerald', 'emerald'],
  17301504: ['diamond', 'diamond'],
  17432576: ['gold_ingot', 'gold_ingot'],
  17367040: ['iron_ingot', 'iron_ingot'],
};
export function itemCatalog(assets) {
  const cached = catalogs.get(assets);
  if (
    cached?.files === assets.files &&
    cached.locale === assets.locale &&
    cached.revision === assets.revision
  )
    return cached.items;
  const result = new Map(),
    data = assets.textureMetadata('textures/item_texture')?.texture_data || {};
  for (const [id, v] of Object.entries(data)) {
    let texture = v.textures;
    if (Array.isArray(texture)) texture = texture[0];
    if (typeof texture === 'object') texture = texture?.path;
    if (typeof texture === 'string') result.set(id, { id, label: id, texture, count: 1 });
  }
  for (const key of assets.paths.keys())
    if (key.startsWith('textures/items/') && !key.endsWith('.png')) {
      const id = key.split('/').at(-1);
      if (!result.has(id)) result.set(id, { id, label: id, texture: key, count: 1 });
    }
  for (const [id, v] of Object.entries(
    assets.textureMetadata('textures/terrain_texture')?.texture_data || {},
  )) {
    let texture = v.textures;
    if (Array.isArray(texture)) texture = texture[0];
    if (typeof texture === 'object') texture = texture?.path;
    if (typeof texture === 'string' && !result.has(id))
      result.set(id, { id, label: id + ' [bloco 2D]', texture, count: 1 });
    if (typeof texture === 'string') {
      const name = texture.split('/').at(-1),
        match = name.match(/^(planks|log)_([a-z_]+)$/);
      if (match) {
        const alias = match[2] + '_' + match[1];
        if (!result.has(alias))
          result.set(alias, { id: alias, label: alias + ' [bloco 2D]', texture, count: 1 });
      }
    }
  }
  for (const definition of assets.itemDefinitions || []) {
    const value = definition.value,
      id = value.description?.identifier;
    if (typeof id !== 'string') continue;
    const components = value.components || {},
      icon = components['minecraft:icon'],
      key = typeof icon === 'string' ? icon : icon?.textures?.default || icon?.texture,
      atlas = typeof key === 'string' ? result.get(key) : null,
      display = components['minecraft:display_name'],
      name = typeof display === 'string' ? display : display?.value;
    result.set(id, {
      id,
      label: id,
      texture: atlas?.texture || '',
      count: 1,
      displayName: name,
      category: value.description?.menu_category?.category,
      source: definition.source,
      definition: definition.path,
      unresolvedIcon: !atlas?.texture,
    });
  }
  const items = [...result.values()];
  for (const item of items) {
    const id = item.id.replace(/^minecraft:/, ''),
      keys = [
        ...(item.displayName ? [item.displayName] : []),
        'item.' + item.id + '.name',
        'item.' + id + '.name',
        'tile.' + item.id + '.name',
        'tile.' + id + '.name',
      ];
    if (item.displayName) item.label = item.displayName;
    for (const key of keys) {
      const label = assets.translate?.(key);
      if (label && label !== key) {
        item.label = label;
        break;
      }
    }
  }
  catalogs.set(assets, { files: assets.files, locale: assets.locale, revision: assets.revision, items });
  return items;
}
export function auxItem(vars, assets) {
  const entry = vanillaAuxItems[vars['#item_id_aux']];
  if (!entry) return null;
  const catalog = itemCatalog(assets);
  return (
    catalog.find(i => i.id === entry[0]) || {
      id: entry[0],
      label: entry[0],
      texture: 'textures/items/' + entry[1],
      count: 1,
    }
  );
}
export class InventoryState {
  constructor() {
    this.documents = new WeakMap();
  }
  state(document) {
    if (!this.documents.has(document)) this.documents.set(document, new Map());
    return this.documents.get(document);
  }
  key(collection, index) {
    return String(collection) + '|' + Number(index);
  }
  get(document, collection, index) {
    return this.state(document).get(this.key(collection, index));
  }
  set(document, collection, index, item) {
    if (!collection) throw Error('Slot sem coleção identificável.');
    const map = this.state(document),
      key = this.key(collection, index);
    if (item) map.set(key, { ...item, count: Math.max(1, Math.min(999, Number(item.count) || 1)) });
    else map.delete(key);
  }
  move(document, from, to, half = false) {
    const map = this.state(document),
      a = this.key(...from),
      b = this.key(...to),
      item = map.get(a),
      other = map.get(b);
    if (a === b || item?.locked || other?.locked) return false;
    if (half && item && !other) {
      const count = Math.ceil(item.count / 2);
      this.set(document, ...to, { ...item, count });
      if (item.count > count) this.set(document, ...from, { ...item, count: item.count - count });
      else map.delete(a);
      return true;
    }
    if (item && other && item.id === other.id) {
      const amount = Math.min(999 - other.count, half ? Math.ceil(item.count / 2) : item.count);
      if (amount <= 0) return false;
      this.set(document, ...to, { ...other, count: other.count + amount });
      if (amount < item.count) this.set(document, ...from, { ...item, count: item.count - amount });
      else map.delete(a);
      return true;
    }
    if (other) map.set(a, other);
    else map.delete(a);
    if (item) map.set(b, item);
    else map.delete(b);
    return true;
  }
  export(document) {
    return [...this.state(document)];
  }
  import(document, rows) {
    if (!Array.isArray(rows) || rows.length > 5000) throw Error('Cenário de inventário inválido.');
    this.documents.set(document, new Map(rows));
  }
}

export function durabilityBindings(item) {
  const total = Math.max(0, Number(item?.durabilityTotal) || 0),
    remaining = Math.max(0, Math.min(total, Number(item?.durabilityRemaining ?? total) || 0)),
    visible = !!item && total > 0 && remaining < total;
  return {
    '#item_durability_visible': visible,
    '#touch_progress_bar_visible': visible,
    '#item_durability_total_amount': total,
    '#progress_bar_total_amount': total,
    '#item_durability_current_amount': remaining,
    '#progress_bar_current_amount': remaining,
  };
}
