import { collectionName as collectionIdentity } from './collection-name.js';
import { scenarioSchema } from './scenario-schema.js';
import { identifier, scope, evaluate } from './expression.js';
const cache = new WeakMap();
// Schema discovery only needs declarations. Avoid laying out hidden templates,
// decoding textures or creating every row of a runtime collection in the editor.
function templateDeclarations(entry, inherited, registry, collection) {
  const items = [];
  let limited = false;
  function visit(name, value, context, parentVars, parentCollection, ancestors, depth) {
    if (items.length >= 4096 || depth >= 48) {
      limited = true;
      return;
    }
    const result = registry.resolve(name, value, context, new Set(), scope(parentVars, value)),
      raw = result.value,
      vars = scope(parentVars, raw),
      origin = result.origins?.controls,
      identity = context.namespace + '|' + name + '|' + JSON.stringify(origin?.path || []);
    if (ancestors.has(identity)) return;
    const next = new Set([...ancestors, identity]),
      collectionName = collectionIdentity(raw.collection_name, vars) || parentCollection;
    items.push({
      raw,
      vars,
      context,
      runtimeName: identifier(name.split('@')[0], vars),
      collectionName,
      value: { type: evaluate(raw.type, vars), grid_fill_direction: evaluate(raw.grid_fill_direction, vars) },
    });
    const children = evaluate(raw.controls, vars);
    if (!Array.isArray(children)) return;
    for (const [index, child] of children.entries())
      if (child && typeof child === 'object')
        for (const [key, body] of Object.entries(child))
          if (body && typeof body === 'object' && !Array.isArray(body))
            visit(
              key,
              body,
              result.controlOrigins?.[index]?.data || origin?.data || result.context || context,
              vars,
              collectionName,
              next,
              depth + 1,
            );
  }
  visit(entry.name, entry.value, entry.data, inherited, collection, new Set(), 0);
  return { items, limited };
}
// Templates que um contêiner repete no runtime: o item do grid e os controles da factory
// (factory.control_name ou factory.control_ids). Sem linhas simuladas eles não entram na
// prévia, então os campos da coleção só aparecem lendo a declaração.
export function repeatedTemplates(node) {
  const refs = [],
    vars = node.vars || {};
  if (node.value?.type === 'grid') refs.push(identifier(node.raw?.grid_item_template, vars));
  const factory = evaluate(node.raw?.factory, vars);
  if (factory && typeof factory === 'object' && !Array.isArray(factory)) {
    refs.push(identifier(factory.control_name, vars));
    const ids = evaluate(factory.control_ids, vars);
    if (ids && typeof ids === 'object' && !Array.isArray(ids))
      for (const value of Object.values(ids)) refs.push(identifier(value, vars));
  }
  return [
    ...new Set(
      refs.filter(ref => typeof ref === 'string').map(ref => ref.replace(/^@/, '').split('@').at(-1)),
    ),
    // Nome local sem namespace também vale: registry.lookup usa o namespace do arquivo, como a prévia.
  ].filter(ref => /^\w+(\.\w+)?$/.test(ref));
}
export function discoverCollectionSchemas(scene, registry) {
  const hit = cache.get(scene);
  if (hit?.revision === registry.revision) return hit.schema;
  const schema = scenarioSchema(scene),
    seen = new Set(),
    queue = [{ scene, depth: 0 }];
  let expansions = 0;
  while (queue.length && expansions < 64) {
    const current = queue.shift();
    if (current.depth >= 4) continue;
    for (const node of current.scene.items)
      for (const ref of repeatedTemplates(node)) {
        const entry = registry.lookup(ref, node.context);
        if (!entry) continue;
        const globals = {};
        for (const key in node.vars) globals[key] = node.vars[key];
        const stamp =
          ref + '|' + JSON.stringify(Object.entries(globals).filter(([key]) => key.startsWith('$')));
        if (seen.has(stamp)) continue;
        seen.add(stamp);
        if (++expansions > 64) break;
        const owner = collectionIdentity(node.raw.collection_name, node.vars) || node.collectionName,
          sample = templateDeclarations(entry, globals, registry, owner),
          found = scenarioSchema(sample);
        for (const [name, row] of found.collections) {
          if (!schema.collections.has(name)) schema.collections.set(name, row);
          else {
            const existing = schema.collections.get(name);
            for (const [key, field] of row.fields)
              if (!existing.fields.has(key) || existing.fields.get(key).kind === 'unknown')
                existing.fields.set(key, field);
            for (const key of row.dimensions) existing.dimensions.add(key);
            for (const [key, value] of row.dimensionLayouts) existing.dimensionLayouts.set(key, value);
          }
        }
        if (sample.limited) schema.declarationsLimited = true;
        queue.push({ scene: sample, depth: current.depth + 1 });
      }
  }
  schema.discovery = { expansions, limited: expansions >= 64 || !!schema.declarationsLimited };
  cache.set(scene, { revision: registry.revision, schema });
  return schema;
}
export function collectionBars(collection, rows) {
  if (!Array.isArray(rows) || rows.length > 20) throw Error('Use de 0 a 20 barras por cenário.');
  const fields = [...collection.fields.values()],
    progress = fields.filter(
      field =>
        field.target === '#clip_ratio' ||
        ['#progress_bar_total_amount', '#progress_bar_current_amount'].includes(field.target),
    );
  if (!progress.length) throw Error('Nenhum binding nativo de progresso identificado nesta coleção.');
  const data = rows.map((row, index) => {
    if (!Number.isFinite(row.fill) || row.fill < 0 || row.fill > 1)
      throw Error('Preenchimento deve estar entre 0 e 1.');
    if (
      !Array.isArray(row.color) ||
      ![3, 4].includes(row.color.length) ||
      !row.color.every(value => Number.isFinite(value) && value >= 0 && value <= 1)
    )
      throw Error('Cor deve conter RGB/RGBA entre 0 e 1.');
    if (
      row.native !== undefined &&
      (!row.native || typeof row.native !== 'object' || Array.isArray(row.native))
    )
      throw Error('Dados nativos da barra devem ser um objeto.');
    const values = row.native ? structuredClone(row.native) : {};
    for (const field of fields) {
      if (field.kind === 'text') values[field.key] = String(row.text ?? 'Barra ' + (index + 1));
      else if (field.kind === 'boolean' && field.target === '#visible')
        values[field.key] = row.visible !== false;
      else if (field.target === '#color') values[field.key] = row.color;
      else if (field.target === '#clip_ratio') values[field.key] = 1 - row.fill;
      else if (field.target === '#progress_bar_total_amount') values[field.key] = 100;
      else if (field.target === '#progress_bar_current_amount') values[field.key] = row.fill * 100;
    }
    return values;
  });
  const values = { ['#' + collection.name]: data };
  for (const key of collection.dimensions) {
    const direction = collection.dimensionLayouts?.get(key)?.direction;
    if (!['vertical', 'horizontal'].includes(direction))
      throw Error('Direção do grid não determinada para ' + key + '. Configure suas dimensões no cenário.');
    values[key] = rows.length ? (direction === 'vertical' ? [1, rows.length] : [rows.length, 1]) : [0, 0];
  }
  return values;
}
export function collectionBarRows(collection, values) {
  const native = values['#' + collection.name];
  if (!Array.isArray(native))
    return [{ text: 'Barra de exemplo', fill: 0.75, color: [0.7, 0.2, 0.8], visible: true }];
  const fields = [...collection.fields.values()],
    text = fields.find(field => field.kind === 'text'),
    clip = fields.find(field => field.target === '#clip_ratio'),
    color = fields.find(field => field.target === '#color'),
    visible = fields.find(field => field.target === '#visible');
  return native.slice(0, 20).map((value, index) => {
    const row = value && typeof value === 'object' ? value : {},
      ratio = row[clip?.key],
      tint = row[color?.key];
    const editable = new Set(
        fields
          .filter(
            f =>
              f.kind === 'text' ||
              (f.kind === 'boolean' && f.target === '#visible') ||
              [
                '#color',
                '#clip_ratio',
                '#progress_bar_total_amount',
                '#progress_bar_current_amount',
              ].includes(f.target),
          )
          .map(f => f.key),
      ),
      native = Object.fromEntries(Object.entries(row).filter(([key]) => !editable.has(key)));
    return {
      text: String(row[text?.key] ?? 'Barra ' + (index + 1)),
      fill: typeof ratio === 'number' && Number.isFinite(ratio) ? Math.max(0, Math.min(1, 1 - ratio)) : 0.75,
      color:
        Array.isArray(tint) &&
        [3, 4].includes(tint.length) &&
        tint.every(v => Number.isFinite(v) && v >= 0 && v <= 1)
          ? [...tint]
          : [0.7, 0.2, 0.8],
      visible: row[visible?.key] !== false,
      ...(Object.keys(native).length ? { native: structuredClone(native) } : {}),
    };
  });
}
export function collectionBarsEditor(schema, host) {
  const compatible = [...schema.collections.values()].filter(
    row =>
      [...row.fields.values()].some(field => field.target === '#clip_ratio') &&
      [...row.fields.values()].some(field => field.kind === 'text'),
  );
  if (!compatible.length) return null;
  const group = document.createElement('section');
  group.setAttribute('aria-label', 'Barras de coleções reais');
  const title = document.createElement('h3');
  title.textContent = 'Barras de coleções reais · simulação';
  group.append(title);
  for (const collection of compatible) {
    const section = document.createElement('fieldset'),
      legend = document.createElement('legend');
    legend.textContent = collection.name;
    section.append(legend);
    const textarea = document.createElement('textarea');
    textarea.rows = 5;
    textarea.setAttribute('aria-label', 'Barras · ' + collection.name);
    let rows = collectionBarRows(collection, host.values());
    textarea.value = JSON.stringify(rows, null, 2);
    const apply = document.createElement('button');
    apply.textContent = 'Aplicar barras · ' + collection.name;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const editor = document.createElement('div'),
      count = document.createElement('input');
    count.type = 'number';
    count.min = 0;
    count.max = 20;
    count.step = 1;
    count.value = rows.length;
    count.setAttribute('aria-label', 'Quantidade de barras · ' + collection.name);
    const applyData = (refresh = false) => {
      try {
        const next = JSON.parse(textarea.value),
          values = collectionBars(collection, next),
          current = host.values();
        rows = next;
        count.value = rows.length;
        for (const field of collection.fields.values()) delete current[field.key];
        Object.assign(current, values);
        host.changed();
        if (refresh) render();
        status.textContent = 'Coleção e dimensões reais simuladas; JSON UI preservado.';
      } catch (error) {
        status.textContent = error.message;
      }
    };
    const sync = () => {
      textarea.value = JSON.stringify(rows, null, 2);
      applyData();
    };
    function render() {
      editor.replaceChildren();
      for (const [index, row] of rows.entries()) {
        const line = document.createElement('fieldset'),
          heading = document.createElement('legend');
        heading.textContent = 'Barra ' + (index + 1);
        line.append(heading);
        const field = (caption, type, value, change) => {
          const label = document.createElement('label'),
            input = document.createElement('input');
          label.className = 'field';
          input.type = type;
          input.setAttribute('aria-label', caption + ' ' + (index + 1) + ' · ' + collection.name);
          label.append(document.createTextNode(caption), input);
          if (type === 'checkbox') input.checked = value;
          else input.value = value;
          input.oninput = () => {
            change(type === 'checkbox' ? input.checked : input.value);
            sync();
          };
          line.append(label);
          return input;
        };
        field('Nome', 'text', row.text || '', value => (rows[index].text = value));
        const fill = field(
          'Preenchimento',
          'range',
          Math.round(row.fill * 100),
          value => (rows[index].fill = Number(value) / 100),
        );
        fill.min = 0;
        fill.max = 100;
        fill.step = 1;
        const colorField = field(
          'Cor',
          'color',
          '#' +
            row.color
              .slice(0, 3)
              .map(value =>
                Math.round(value * 255)
                  .toString(16)
                  .padStart(2, '0'),
              )
              .join(''),
          value => {
            const rgb = [1, 3, 5].map(offset => parseInt(value.slice(offset, offset + 2), 16) / 255);
            rows[index].color = rows[index].color.length === 4 ? [...rgb, rows[index].color[3]] : rgb;
          },
        );
        colorField.disabled = ![...collection.fields.values()].some(f => f.target === '#color');
        if (colorField.disabled) colorField.title = 'Esta coleção não expõe um binding de cor.';
        const visibleField = field(
          'Visível',
          'checkbox',
          row.visible !== false,
          value => (rows[index].visible = value),
        );
        visibleField.disabled = ![...collection.fields.values()].some(
          f => f.kind === 'boolean' && f.target === '#visible',
        );
        if (visibleField.disabled) visibleField.title = 'Esta coleção não expõe um binding de visibilidade.';
        editor.append(line);
      }
    }
    count.oninput = () => {
      const length = Number(count.value);
      if (!Number.isInteger(length) || length < 0 || length > 20) {
        status.textContent = 'Quantidade deve ser um inteiro de 0 a 20.';
        return;
      }
      rows = Array.from(
        { length },
        (_, index) =>
          rows[index] || { text: 'Barra ' + (index + 1), fill: 0.75, color: [0.7, 0.2, 0.8], visible: true },
      );
      render();
      sync();
    };
    apply.onclick = () => applyData(true);
    render();
    const note = document.createElement('p');
    note.textContent =
      'Cada linha alimenta a coleção real. Preenchimento de 0 a 100%; o editor converte o recorte nativo. A edição avançada usa text, fill (0–1), color e visible.';
    const advanced = document.createElement('details'),
      summary = document.createElement('summary');
    summary.textContent = 'Dados avançados das barras';
    advanced.append(summary, textarea);
    section.append(note, count, editor, advanced, apply, status);
    group.append(section);
  }
  return group;
}
