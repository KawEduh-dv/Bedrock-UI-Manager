export function parseRecipes(data) {
  const list = [];
  for (const kind of ['minecraft:recipe_shaped', 'minecraft:recipe_shapeless'])
    if (data?.[kind]) {
      const r = data[kind],
        result = Array.isArray(r.result) ? r.result[0] : r.result;
      if (!result?.item) throw Error('Receita sem resultado item.');
      list.push({
        kind,
        id: r.description?.identifier || 'recipe',
        pattern: r.pattern,
        key: r.key,
        ingredients: r.ingredients,
        result: { id: result.item.replace(/^minecraft:/, ''), count: result.count || 1 },
      });
    }
  if (!list.length)
    throw Error(
      'Use recipe_shaped ou recipe_shapeless. Tags e receitas especiais sem dados não são inferidas.',
    );
  return list;
}
const id = v => (typeof v === 'string' ? v.replace(/^minecraft:/, '') : v?.item?.replace(/^minecraft:/, ''));
export function matchRecipe(recipes, grid, width = 3) {
  const ids = grid.map(i => i?.id?.replace(/^minecraft:/, '') || null);
  for (const r of recipes) {
    if (r.kind === 'minecraft:recipe_shapeless') {
      if ((r.ingredients || []).some(i => i.count && i.count !== 1)) continue;
      const want = (r.ingredients || []).map(id);
      if (want.some(v => !v)) continue;
      const have = ids.filter(Boolean);
      if (want.length === have.length && [...want].sort().join('|') === [...have].sort().join('|'))
        return r.result;
    } else {
      const p = r.pattern || [],
        h = p.length,
        w = Math.max(0, ...p.map(s => s.length));
      if (!h || w > width || h > Math.ceil(grid.length / width)) continue;
      for (let oy = 0; oy <= Math.ceil(grid.length / width) - h; oy++)
        for (let ox = 0; ox <= width - w; ox++)
          for (const mirror of [false, true]) {
            let valid = true;
            for (let i = 0; i < ids.length; i++) {
              const x = (i % width) - ox,
                y = Math.floor(i / width) - oy,
                ch = x >= 0 && x < w && y >= 0 && y < h ? p[y]?.[mirror ? w - 1 - x : x] : ' ';
              const expected = ch && ch !== ' ' ? id(r.key?.[ch]) : null;
              if ((ch !== ' ' && ch && !expected) || ids[i] !== expected) {
                valid = false;
                break;
              }
            }
            if (valid) return r.result;
          }
    }
  }
  return null;
}
