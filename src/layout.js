import { containerProfile } from './container-profile.js';
import { collectionName as collectionIdentity } from './collection-name.js';
import { labelValue, boundLabel } from './label-value.js';
import { parseDimension, evaluateDimension } from './dimension.js';
export function intersect(a, b) {
  if (!a) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const x = Math.max(a.x, b.x),
    y = Math.max(a.y, b.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
    h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y),
  };
}
import { auxItem } from './inventory.js';
import { resolveBindings, controlValues, hasControlBindings } from './reactive.js';
import { controls, get, keyOf, rootCandidates } from './model.js';
import { evaluate, scope, identifier } from './expression.js';
import { engineProfile } from './context.js';
import { activeControl } from './interaction.js';
import { applyAnimations } from './animations.js';
import { measure as measureText, textStyle, textLines } from './text.js';
export const variable = evaluate;
export function beaconProfile() {
  const row = { '#button_visible': true, '#active': true, '#inactive': false, '#selected': false };
  return Object.assign(
    { '#supports_netherite': true },
    ...['speed', 'haste', 'resist', 'jump', 'strength', 'regen', 'extra', 'confirm', 'cancel'].map(name => ({
      ['#' + name]: [{ ...row }],
    })),
  );
}
export const desktopProfile = {
  $desktop_screen: true,
  $pocket_screen: false,
  $touch: false,
  $gamepad: false,
  $keyboard: true,
  $education_edition: false,
  $is_edu: false,
  $is_mobile: false,
  $is_console: false,
  $left_horizontal_safezone_size: [0, '100%'],
  $right_horizontal_safezone_size: [0, '100%'],
  $top_vertical_safezone_size: ['100%', 0],
  $bottom_vertical_safezone_size: ['100%', 0],
};
export const previewBindings = {
  '#keyboard_being_used': true,
  '#gamepad_being_used': false,
  '#touch_being_used': false,
  '#touch_joystick_tap_being_used': false,
  '#touch_classic_dpad_being_used': false,
  '#touch_joystick_crosshair_being_used': false,
  '#tts_enabled': false,
  '#inventory_stack_count': '',
  '#inventory_selected_item_stack_count': '',
  '#progressive_select_text': '',
  '#section_title': '',
  '#screen_header_title': '',
  '#visible': false,
};
// A dimension is a sum of terms, each with its own base: % of the parent,
// %c/%cm of the content, %s/%sm of the siblings, %x/%y of the element's own
// width/height, and px (samples: "50%x + 50% + 3px", "100%c - 50%y + 24px").
// The syntax is read by src/dimension.js, the same parser the Inspector uses
// to check typed values (INS-011), so preview and validation agree.
/**
 * Resolves one size or offset dimension.
 * `bases` may name the base of each unit (c, cm, s, sm, x, y); a missing one
 * falls back to `content` for c/cm/s/sm and to `cross` for x/y.
 */
export function dimension(value, parent, fallback = 0, content = fallback, cross = parent, bases) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return fallback;
  const syntax = parseDimension(value);
  if (!syntax) return fallback;
  if (syntax.fill) return parent;
  // Lazy: only the bases the value names are computed (%cm measures the children).
  return evaluateDimension(syntax, {
    parent,
    get c() {
      return bases?.c ?? content;
    },
    get cm() {
      return bases?.cm ?? content;
    },
    get s() {
      return bases?.s ?? content;
    },
    get sm() {
      return bases?.sm ?? content;
    },
    get x() {
      return bases?.x ?? cross;
    },
    get y() {
      return bases?.y ?? cross;
    },
  });
}
/**
 * Diz se um stack_panel usa as âncoras dos filhos no eixo cruzado. Só o booleano true liga,
 * como clips_children e propagate_alpha: texto, número ou variável sem valor contam como
 * desligado. Prévia, faixa Restrições de layout e gestos leem daqui, para não discordarem.
 *
 * Exemplo: `childAnchorsEnabled({ type: 'stack_panel', use_child_anchors: true })` é true.
 * Exemplo: `childAnchorsEnabled({ use_child_anchors: '$x' })` é false.
 *
 * Aviso: o que o jogo faz com um valor que não é booleano não foi confirmado no jogo.
 */
export function childAnchorsEnabled(stack) {
  return stack?.use_child_anchors === true;
}
// Eixos em que o pai decide a posição do filho, como place() faz: grid nos dois; stack no eixo
// dela e, sem use_child_anchors, também no cruzado. Nesses eixos o filho começa no início do
// espaço dele e anchor_to não conta.
export function flowAxes(node) {
  const parent = node?.parent?.value;
  if (parent?.type === 'grid') return [true, true];
  if (parent?.type !== 'stack_panel') return [false, false];
  const primary = parent.orientation === 'horizontal' ? 0 : 1;
  return [0, 1].map(axis => axis === primary || !childAnchorsEnabled(parent));
}
// Fração do próprio tamanho que fica antes do ponto de ancoragem, por eixo: 0 nos eixos de fluxo.
export function placementAnchor(node) {
  const to = anchor(node?.value?.anchor_to),
    flow = flowAxes(node);
  return to.map((factor, axis) => (flow[axis] ? 0 : factor));
}
// Grid shape shared by the generated cells, the measurement and the placement:
// without grid_dimensions a grid has one cell (none with maximum_grid_items 0).
function gridDimension(v, axis) {
  if (Array.isArray(v.grid_dimensions)) return Math.max(0, Number(v.grid_dimensions[axis]) || 0);
  return v.maximum_grid_items === 0 ? 0 : 1;
}
// Item i fills row by row, or column by column with grid_fill_direction "vertical"
// (chat_screen, hud_screen).
function gridCell(v, i, cols, rows) {
  return v.grid_fill_direction === 'vertical'
    ? [Math.floor(i / rows), i % rows]
    : [i % cols, Math.floor(i / cols)];
}
// grid_position com os dois eixos em número (ou texto numérico). Outro valor, como ['a', 2],
// devolve null e o controle fica com a célula automática (FID-19); o jogo não foi conferido.
function gridCellOf(value) {
  if (!Array.isArray(value)) return null;
  const cell = value
    .slice(0, 2)
    .map(part =>
      typeof part === 'number' ? part : typeof part === 'string' && part.trim() ? Number(part) : NaN,
    );
  return cell.length === 2 && cell.every(Number.isFinite) ? cell : null;
}
function gridOrder(v, x, y, cols, rows) {
  return v.grid_fill_direction === 'vertical' ? x * rows + y : y * cols + x;
}
export function anchor(name = 'center') {
  name = typeof name === 'string' ? name : 'center';
  return [
    name.includes('left') ? 0 : name.includes('right') ? 1 : 0.5,
    name.includes('top') ? 0 : name.includes('bottom') ? 1 : 0.5,
  ];
}
function layoutPass(data, rootName, registry, width, height, globalVars = {}, options = {}) {
  const root =
      controls(data).find(n => n.name === rootName) ||
      rootCandidates(data, registry).find(n => n.name === rootName),
    items = [],
    bindingNodes = [],
    animationTracks = [],
    dependencies = new Set(),
    warnings = new Set();
  if (!root) return { items, warnings: [] };
  if (data.namespace === 'data_driven_container')
    for (const key of [...Object.keys(containerProfile(data)), '#container_items']) dependencies.add(key);
  const translate = options.translate || (s => s),
    states = options.states || new Map();
  const templateSize = (template, vars) => {
    if (!template) return null;
    const r = registry.resolve(template.name, template.value, template.data, new Set(), vars);
    return evaluate(r.value.size, scope(vars, r.value));
  };
  function build(node, context, inherited, parent, depth, lineage, ancestors = new Set()) {
    if (depth > 60 || items.length >= 5000) {
      warnings.add('Limite de profundidade/controles atingido.');
      return null;
    }
    const local = Object.assign(scope(inherited, node.value), options.overrides);
    const result = registry.patchInstance(
      registry.resolve(
        node.name,
        node.value,
        context,
        new Set(),
        local,
        options.overrides,
        node.originPath || node.path,
      ),
      node,
      context,
      data,
    );
    result.warnings.forEach(w => warnings.add(w));
    const raw = result.value,
      vars = Object.assign(scope(inherited, raw), node.row, options.overrides);
    Object.assign(vars, options.interactions?.bindings);
    const collectionName = collectionIdentity(raw.collection_name, vars) || parent?.collectionName;
    const gridPosition = gridCellOf(evaluate(raw.grid_position, vars)),
      gridIndex =
        parent?.value.type === 'grid' && gridPosition
          ? gridOrder(
              parent.value,
              gridPosition[0],
              gridPosition[1],
              Math.max(1, gridDimension(parent.value, 0)),
              Math.max(1, gridDimension(parent.value, 1)),
            )
          : undefined;
    const collectionIndex = Number(
      evaluate(raw.collection_index, vars) ??
        node.row?.['#collection_index'] ??
        gridIndex ??
        vars['#collection_index'] ??
        0,
    );
    vars['#collection_index'] = collectionIndex;
    const hydrate = name => {
      const rows = evaluate('#' + name, vars);
      if (Array.isArray(rows) && rows[collectionIndex] && typeof rows[collectionIndex] === 'object')
        Object.assign(vars, rows[collectionIndex]);
    };
    if (collectionName) {
      hydrate(collectionName);
      if (options.profiler) options.profiler.collectionsBuilt = (options.profiler.collectionsBuilt || 0) + 1;
    }
    const rawBindings = evaluate(raw.bindings, vars);
    if (Array.isArray(rawBindings))
      for (const b of rawBindings) {
        const collection = collectionIdentity(b.binding_collection_name, vars);
        if (collection) hydrate(collection);
      }
    let v = Object.fromEntries(Object.entries(raw).map(([k, val]) => [k, evaluate(val, vars)]));
    if (v.type === 'image' && !v.texture && parent?.value.renderer === 'hotbar_renderer')
      v.texture = 'textures/ui/hotbar_' + Math.min(8, Math.max(0, Number(vars['#collection_index']) || 0));
    const runtimeName = identifier(node.name.split('@')[0], vars),
      nodeKey = keyOf(node.path);
    const interaction = options.interactions?.states.get(nodeKey) || {};
    if (['toggle', 'dropdown'].includes(v.type))
      vars['#toggle_state'] =
        interaction.checked ??
        (Number(v.toggle_group_forced_index) >= 0
          ? Number(v.toggle_group_forced_index) === Number(v.toggle_group_default_selected || 0)
          : v.toggle_default_state === true);
    if (v.type === 'slider' && interaction.value !== undefined) vars['#slider_value'] = interaction.value;
    Object.assign(vars, options.interactions?.bindings, options.overrides);
    if (raw.property_bag && typeof raw.property_bag === 'object')
      for (const [key, value] of Object.entries(raw.property_bag))
        if (!(key in vars)) vars[key] = evaluate(value, vars);
    if (Array.isArray(rawBindings))
      for (const b of rawBindings) {
        const input = identifier(b.binding_name, vars),
          target = identifier(b.binding_name_override, vars);
        if (
          target === '#visible' &&
          typeof input === 'string' &&
          input.startsWith('#') &&
          vars[input] === undefined
        )
          warnings.add(
            context.namespace +
              '.' +
              runtimeName +
              ': visibilidade depende de dado de runtime não fornecido: ' +
              input,
          );
      }
    const bindingUpdates = resolveBindings(raw, vars, options, warnings, parent?.key || '', nodeKey);
    v = Object.fromEntries(Object.entries(raw).map(([k, val]) => [k, evaluate(val, vars)]));
    Object.assign(v, bindingUpdates);
    if (v.type === 'image' && !v.texture && parent?.value.renderer === 'hotbar_renderer')
      v.texture = 'textures/ui/hotbar_' + Math.min(8, Math.max(0, Number(vars['#collection_index']) || 0));
    if (!v.grid_dimensions && v.grid_dimension_binding) {
      const dims = evaluate(v.grid_dimension_binding, vars);
      if (Array.isArray(dims)) v.grid_dimensions = dims;
    }
    const transientPreview = !!node.transientPreview || !!parent?.transientPreview,
      scopedPlayback =
        transientPreview && !options.playback?.enabled
          ? { enabled: true, time: 0, event: options.playback?.event }
          : options.playback;
    v = applyAnimations(v, context, vars, registry, scopedPlayback, warnings, animationTracks, nodeKey);
    if (parent?.value.enabled === false) v.enabled = false;
    if (depth === 0 && options.rootSize) v.size = options.rootSize;
    Object.assign(v, options.nodeOverrides?.get(nodeKey));
    const pending = [
        node.name,
        ...Object.entries(raw)
          .filter(([k]) => k !== 'controls' && !k.startsWith('$'))
          .flatMap(([k, x]) => [k, x]),
      ],
      seenSymbols = new Set();
    while (pending.length) {
      const x = pending.pop();
      if (typeof x === 'string')
        for (const key of x.match(/[#\$][\w.]+/g) || []) {
          dependencies.add(key);
          if (!seenSymbols.has(key)) {
            seenSymbols.add(key);
            if (key.startsWith('$') || typeof vars[key] === 'string') pending.push(vars[key]);
          }
        }
      else if (x && typeof x === 'object') for (const item of Object.values(x)) pending.push(item);
    }
    if (collectionName) dependencies.add('#' + collectionName);
    const hidden = v.visible === false || v.ignored === true || parent?.hidden || node.inactive === true;
    const bindingIndex = bindingNodes.length;
    bindingNodes.push({
      ...node,
      raw,
      vars,
      value: v,
      runtimeName,
      hidden,
      parent,
      key: nodeKey,
      context,
      depth,
      editable: false,
    });
    const deferredBindings =
      !!parent?.deferredBindings ||
      (Array.isArray(rawBindings) &&
        rawBindings.some(b => b?.source_control_name && b?.resolve_sibling_scope));
    if (hidden && !options.includeHidden && !deferredBindings) return null;
    if (v.type === 'label') {
      v.text = labelValue(v.text, boundLabel(raw, bindingUpdates));
      if (typeof v.text === 'string' && /^[#$][\w.]+$/.test(v.text)) v.text = '';
      if (String(v.text).startsWith('#pre_process_')) {
        v.text = String(v.text).slice('#pre_process_'.length);
        warnings.add(
          'Texto pré-processado: tradução estática; ícones de entrada podem aparecer como marcadores de texto.',
        );
      }
      v.text =
        v.localize === false
          ? String(v.text ?? '')
          : translate(String(v.text ?? ''), v.localize_parameters || []);
    }
    const editable = lineage && get(data, node.path) === node.value;
    const item = {
      ...node,
      transientPreview,
      raw,
      value: v,
      vars,
      collectionName,
      origins: result.origins || {},
      controlOrigins: result.controlOrigins,
      context,
      runtimeName,
      hidden,
      deferredBindings,
      interaction,
      depth,
      editable,
      parent,
      key: nodeKey,
      kids: [],
      w: 0,
      h: 0,
      x: 0,
      y: 0,
      alpha: 1,
      layer: 0,
    };
    if (v.renderer === 'inventory_item_renderer')
      item.previewItem =
        options.inventory?.(collectionName || evaluate('$item_collection_name', vars), collectionIndex) ||
        (options.assets && auxItem(vars, options.assets));
    bindingNodes[bindingIndex] = item;
    items.push(item);
    if (options.profiler) options.profiler.controlsBuilt = (options.profiler.controlsBuilt || 0) + 1;
    for (const prop of ['visible', 'ignored', 'size', 'offset', 'text', 'texture'])
      if (typeof v[prop] === 'string' && /^[\$#(]/.test(v[prop]))
        warnings.add(node.name + ' • ' + prop + ': valor dinâmico não resolvido ' + v[prop]);
    const ref = evaluate(node.name.split('@')[1], vars);
    const controlOrigin = result.origins?.controls;
    const identity = ref
      ? String(ref) +
        '|' +
        (controlOrigin?.data?.namespace || context.namespace) +
        '|' +
        JSON.stringify(controlOrigin?.path || [])
      : null;
    if (identity && ancestors.has(identity)) {
      warnings.add('Recursão de controles interrompida: ' + identity);
      return item;
    }
    const nextAncestors = identity ? new Set([...ancestors, identity]) : ancestors;
    const declared = Array.isArray(node.value.controls);
    const kids = Array.isArray(v.controls) ? v.controls : [];
    const stateFields = [
      'default_control',
      'hover_control',
      'pressed_control',
      'locked_control',
      'unchecked_control',
      'checked_control',
      'unchecked_hover_control',
      'checked_hover_control',
      'unchecked_locked_control',
      'checked_locked_control',
      'locked_hover_control',
      'unchecked_locked_hover_control',
      'checked_locked_hover_control',
    ];
    const stateNames = new Set(stateFields.map(f => v[f]).filter(n => typeof n === 'string' && n));
    const activeState = activeControl(v, {
      ...interaction,
      checked: interaction.checked ?? vars['#toggle_state'],
    });
    for (let i = 0; i < kids.length; i++)
      if (kids[i] && typeof kids[i] === 'object')
        for (const [name, value] of Object.entries(kids[i])) {
          if (!value || typeof value !== 'object') continue;
          if (
            !options.retainStates &&
            stateNames.has(name.split('@')[0]) &&
            name.split('@')[0] !== activeState &&
            !options.includeHidden &&
            options.nodeOverrides?.get(keyOf([...node.path, 'controls', i, name]))?.visible !== true
          )
            continue;
          const origin = result.origins?.controls,
            entryOrigin = result.controlOrigins?.[i];
          const child = build(
            {
              name,
              value,
              inactive:
                !options.retainStates &&
                stateNames.has(name.split('@')[0]) &&
                name.split('@')[0] !== activeState &&
                options.nodeOverrides?.get(keyOf([...node.path, 'controls', i, name]))?.visible !== true,
              path: [...node.path, 'controls', i, name],
              originPath: entryOrigin
                ? [...entryOrigin.path, name]
                : [...(origin?.path || [...node.path, 'controls']), i, name],
            },
            entryOrigin?.data || origin?.data || result.context || context,
            vars,
            item,
            depth + 1,
            editable && declared,
            nextAncestors,
          );
          if (child) {
            if (options.retainStates && stateNames.has(name.split('@')[0]))
              child.stateBranch = { owner: item, name: name.split('@')[0] };
            item.kids.push(child);
          }
        }
    const factory = v.type === 'factory' ? v : v.factory;
    if (factory) {
      dependencies.add('#factory.' + (factory.name || node.name.split('@')[0]));
      dependencies.add('#form_type');
      if (factory.name === 'hud_title_text_factory') {
        dependencies.add('#hud_title_text_string');
        dependencies.add('#hud_subtitle_text_string');
      }
      if (factory.name === 'hud_actionbar_text_factory')
        for (const key of ['$actionbar_text', '#actionbar_text', '#hud_actionbar_text_string'])
          dependencies.add(key);
    }
    if (v.type === 'custom')
      for (const key of [
        '#preview_native_placeholders',
        '#preview_native_transients',
        '#preview_native_progress',
        '#health',
        '#hunger',
        '#armor',
        '#preview_jump_visible',
        '#preview_jump_progress',
        '#preview_effect_textures',
        '#touch_progress_bar_visible',
      ])
        dependencies.add(key);
    if (
      ((factory?.control_ids && typeof factory.control_ids === 'object') ||
        typeof factory?.control_name === 'string') &&
      !kids.length &&
      !(v.type === 'grid' && typeof v.grid_item_template === 'string')
    ) {
      const mapping = evaluate(factory.control_ids || { default: factory.control_name }, vars),
        collection = collectionIdentity(raw.collection_name, vars) || '';
      const rows = evaluate('#' + collection, vars);
      const hudTitle =
        factory.name === 'hud_title_text_factory' &&
        (String(evaluate('#hud_title_text_string', vars) || '').replace(/^#hud_title_text_string$/, '') ||
          String(evaluate('#hud_subtitle_text_string', vars) || '').replace(
            /^#hud_subtitle_text_string$/,
            '',
          ));
      const actionbar =
        factory.name === 'hud_actionbar_text_factory'
          ? ['$actionbar_text', '#actionbar_text', '#hud_actionbar_text_string']
              .map(key => evaluate(key, vars))
              .find(value => typeof value === 'string' && value && !/^[#$]/.test(value))
          : null;
      const selection = actionbar
        ? 'hud_actionbar_text'
        : hudTitle
          ? 'hud_title_text'
          : Object.hasOwn(mapping, evaluate('#form_type', vars))
            ? evaluate('#form_type', vars)
            : evaluate('#factory.' + (factory.name || node.name.split('@')[0]), vars);
      // #collection_length also drives a factory without collection_name (wiki,
      // dynamic content generation): a number repeats control_name, a list of
      // strings picks control_ids keys in order. max_children_size caps it.
      const length = v.collection_length,
        limit =
          Number(factory.max_children_size) > 0 ? Math.min(500, Number(factory.max_children_size)) : 500,
        keys = Array.isArray(length)
          ? length.filter(key => typeof key === 'string' && Object.hasOwn(mapping, key))
          : null,
        count =
          !keys && length !== undefined && length !== null && length !== '' && Number.isFinite(Number(length))
            ? Math.max(0, Math.floor(Number(length)))
            : null,
        driven = !collection && (keys || count !== null);
      const list = (
        collection
          ? Array.isArray(rows)
            ? rows
            : Array.from({ length: Math.min(500, Math.max(0, Number(length) || 0)) }, () => ({}))
          : keys
            ? keys.map(() => ({}))
            : count !== null
              ? Array.from({ length: Math.min(500, count) }, () => ({}))
              : Object.hasOwn(mapping, selection)
                ? [{}]
                : []
      ).slice(0, limit);
      for (let i = 0; i < list.length; i++) {
        const row = {
          ...(list[i] && typeof list[i] === 'object' ? list[i] : {}),
          ...(actionbar ? { $actionbar_text: actionbar } : {}),
        };
        const requested = collection
          ? row.type || Object.keys(mapping)[0]
          : keys
            ? keys[i]
            : driven && !Object.hasOwn(mapping, selection)
              ? Object.keys(mapping)[0]
              : selection;
        const id = Object.hasOwn(mapping, requested) ? requested : Object.keys(mapping)[0];
        const reference = evaluate(mapping[id], vars);
        if (typeof reference !== 'string') continue;
        const name = id + '_' + i + '@' + reference.replace(/^@/, '').split('@').at(-1);
        const child = build(
          {
            name,
            value: { collection_index: i },
            transientPreview: !!actionbar,
            row,
            path: [...node.path, '$factory', i, name],
          },
          result.context || context,
          vars,
          item,
          depth + 1,
          false,
          nextAncestors,
        );
        if (child) item.kids.push(child);
      }
      warnings.add(
        'Factories: instâncias e coleções usam dados editáveis de prévia; não são dados do servidor.',
      );
    }
    // A grid template is a real definition, not a list of populated inventory items.
    if (v.type === 'grid' && typeof v.grid_item_template === 'string' && !kids.length) {
      if (!Array.isArray(v.grid_dimensions) && Number(v.maximum_grid_items) > 0) {
        const template = registry.lookup(v.grid_item_template, context),
          size = templateSize(template, vars);
        if (Array.isArray(size) && size.every(x => typeof x === 'number' && x > 0)) {
          item.autoCellSize = size;
          item.autoGridCount = Math.min(900, Number(v.maximum_grid_items));
          v.grid_dimensions = [Math.min(30, item.autoGridCount), Math.ceil(item.autoGridCount / 30)];
        }
      }
      const dims = Array.isArray(v.grid_dimensions)
        ? v.grid_dimensions
        : v.maximum_grid_items === 0
          ? [0, 0]
          : [1, 1];
      const cols = Math.min(30, Math.max(0, Number(dims[0]) || 0)),
        rows = Math.min(30, Math.max(0, Number(dims[1]) || 0));
      if (!Array.isArray(v.size)) {
        const template = registry.lookup(v.grid_item_template, context);
        const size = templateSize(template, vars);
        if (Array.isArray(size) && size.every(x => typeof x === 'number'))
          v.size = [size[0] * cols, size[1] * rows];
      }
      for (let index = 0; index < cols * rows; index++) {
        if (item.autoGridCount && index >= item.autoGridCount) break;
        const [x, y] = gridCell(v, index, cols, rows);
        const name = 'slot_' + x + '_' + y + '@' + v.grid_item_template;
        const child = build(
          {
            name,
            value: { grid_position: [x, y], collection_index: index },
            row: { '#collection_index': index },
            path: [...node.path, '$preview', index],
          },
          result.context || context,
          vars,
          item,
          depth + 1,
          false,
          nextAncestors,
        );
        if (child) item.kids.push(child);
      }
      warnings.add(
        node.name +
          ': grade preenchida com células de prévia; itens podem ser configurados no Inventário de teste.',
      );
    }
    if (v.bindings || v.factory || v.type === 'factory')
      warnings.add('Bindings/factories dependentes do jogo usam apenas os valores estáticos de prévia.');
    return item;
  }
  const contentName = root.name.split('@')[0] + '_content',
    implicitContent =
      root.value.$screen_content === undefined && data[contentName]
        ? { $screen_content: data.namespace + '.' + contentName }
        : {};
  const scene = build(
    root,
    root.data || data,
    scope(
      {
        ...globalVars,
        ...implicitContent,
        ...desktopProfile,
        ...previewBindings,
        ...engineProfile,
        ...containerProfile(data, {
          ...globalVars,
          ...options.profile,
          ...options.bindings,
          ...options.overrides,
        }),
        ...(/^beacon(?:_pocket)?$/.test(data.namespace) ? beaconProfile() : {}),
        ...(data.namespace === 'progress'
          ? { '#title_text': 'Carregando', '#cancel_button_text': 'gui.cancel', '#cancel_text': 'gui.cancel' }
          : {}),
        ...(data.namespace === 'settings'
          ? { '#section_title': 'options.title', '#screen_header_title': 'options.title' }
          : {}),
        ...(data.namespace === 'how_to_play'
          ? { '#section_title': 'howtoplay.movingAround', '#screen_header_title': 'howtoplay.movingAround' }
          : {}),
        ...(data.namespace === 'chest' ? { $container_title: 'container.chest' } : {}),
        ...options.profile,
        ...options.bindings,
      },
      data,
    ),
    null,
    0,
    true,
  );
  if (!scene) return { items: [], warnings: [...warnings] };
  if (!options.includeHidden) {
    for (const item of items) item.kids = item.kids.filter(child => !child.hidden);
    const visible = items.filter(item => !item.hidden);
    items.splice(0, items.length, ...visible);
  }
  const arranged = arrange(scene, items, width, height, options);
  for (const item of items)
    if (
      item.path.includes('$factory') &&
      item.parent?.value.type === 'factory' &&
      item.sizeSpec?.some(
        (v, axis) =>
          typeof v === 'string' &&
          /^-?\d+(?:\.\d+)?%(?![csxy])/.test(v.replaceAll(' ', '')) &&
          (axis ? item.h : item.w) === 0 &&
          (axis ? item.parent.h : item.parent.w) === 0,
      )
    )
      warnings.add(
        'Tamanho percentual colapsado na instância ' +
          item.runtimeName +
          ': a factory ' +
          item.parent.runtimeName +
          ' tem dimensão zero. A prévia isolada pode ter outro tamanho; defina um tamanho explícito no template ou confira o contêiner da tela completa. Nenhuma dimensão foi alterada automaticamente.',
      );
  return {
    ...arranged,
    interactionStates: options.interactions?.states,
    dependencies,
    bindingNodes,
    animationTracks,
    warnings: [...warnings],
  };
}

function arrange(scene, items, width, height, options = {}) {
  const states = options.states || new Map();
  function natural(n, axis, available) {
    if (n.autoCellSize) return n.autoCellSize[axis] * (n.value.grid_dimensions?.[axis] || 1);
    if (n.value.type === 'image' && !n.kids.length)
      return options.textureSize?.(n.value.texture)?.[axis] || available;
    if (n.value.type === 'label') {
      const style = textStyle(n.value),
        lines = textLines(n.value, Math.max(1, n.w || available));
      // A default width is the text on one line, limited only by size or max_size: in_bed_screen
      // says "Size is defaulted to the size of the text fitting on one line".
      return axis === 0
        ? Math.max(
            1,
            ...String(n.value.text || '')
              .replace(/§./g, '')
              .split('\n')
              .map(line => measureText(line, style.font)),
          )
        : Math.max(1, lines.length) * style.lineHeight;
    }
    if (n.value.type === 'grid')
      return Math.max(0, ...n.kids.map(k => (axis ? k.h : k.w))) * gridDimension(n.value, axis);
    if (n.value.type === 'stack_panel' && (n.value.orientation === 'horizontal' ? 0 : 1) === axis)
      return n.kids.reduce((sum, k) => sum + (axis ? k.h : k.w), 0);
    return Math.max(
      0,
      ...n.kids.map(
        k => (axis ? k.h : k.w) + (typeof k.value.offset?.[axis] === 'number' ? k.value.offset[axis] : 0),
      ),
    );
  }
  // Lazy bases for one axis of n: only the units a value names are computed.
  function dimensionBases(n, axis, available) {
    const extent = k => (axis ? k.h : k.w),
      siblings = () => n.parent?.kids?.filter(k => k !== n) || [];
    return {
      get c() {
        return natural(n, axis, available);
      },
      get cm() {
        return Math.max(0, ...n.kids.map(extent));
      },
      get s() {
        return siblings().reduce((sum, k) => sum + extent(k), 0);
      },
      get sm() {
        return Math.max(0, ...siblings().map(extent));
      },
      get x() {
        return n.w;
      },
      get y() {
        return n.h;
      },
    };
  }
  // default_size_scales_to_ratio (store_common: size ["default", "100%"]): the
  // default axis follows the texture's proportion against the other axis.
  // Only applies when the other axis does not itself depend on this one.
  function ratioDefault(n, axis, sizes, p, cross) {
    const v = n.value;
    if (v.type !== 'image' || n.kids.length || v.default_size_scales_to_ratio !== true) return undefined;
    const other = 1 - axis,
      otherValue = evaluate(sizes[other], n.vars);
    if (otherValue === 'default' || /%[xyc]/.test(String(otherValue))) return undefined;
    const texture = options.textureSize?.(v.texture);
    if (!texture?.[0] || !texture?.[1]) return undefined;
    const otherSize = dimension(otherValue, cross, cross, 0, p, dimensionBases(n, other, cross));
    return Number.isFinite(otherSize) ? (Math.max(0, otherSize) * texture[axis]) / texture[other] : undefined;
  }
  // min_size/max_size of k on one axis, against the parent extent p.
  function clampToLimits(k, axis, size, p, cross) {
    const v = k.value,
      bases = dimensionBases(k, axis, p),
      min = v.min_size?.[axis],
      max = v.max_size?.[axis];
    if (min !== undefined) size = Math.max(size, dimension(min, p, 0, 0, cross, bases));
    if (max !== undefined) size = Math.min(size, dimension(max, p, Infinity, 0, cross, bases));
    return Math.max(0, Number.isFinite(size) ? size : 0);
  }
  // inherit_max_sibling_width/height: the child takes the largest extent among
  // its siblings on that axis, after they are measured.
  function inheritSiblingExtents(n, pw, ph) {
    for (const [axis, field, flag] of [
      [0, 'w', 'inherit_max_sibling_width'],
      [1, 'h', 'inherit_max_sibling_height'],
    ]) {
      const heirs = n.kids.filter(k => k.value[flag] === true);
      if (!heirs.length) continue;
      const largest = Math.max(0, ...n.kids.map(k => k[field]));
      for (const k of heirs)
        if (k[field] !== largest) {
          const keep = axis ? { w: k.w } : { h: k.h };
          measure(k, pw, ph, { ...keep, [field]: largest });
        }
    }
  }
  function measure(n, pw, ph, allocated = {}) {
    const v = n.value,
      sizes = Array.isArray(v.size)
        ? v.size
        : v.type === 'label'
          ? ['default', 'default']
          : v.type === 'stack_panel'
            ? ['100%', '100%c']
            : !v.type
              ? ['100%c', '100%c']
              : ['100%', '100%'];
    n.sizeSpec = sizes;
    const calc = (axis, p, cross) => {
      const value = evaluate(sizes[axis], n.vars);
      if (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        v.min_size?.[axis] === undefined &&
        v.max_size?.[axis] === undefined
      )
        return Math.max(0, Math.min(100000, Number.isFinite(value) ? value : 0));
      const contentDefault =
        ['label', 'image', 'grid'].includes(v.type) ||
        (v.type === 'stack_panel' && (v.orientation === 'horizontal' ? 0 : 1) === axis);
      const bases = dimensionBases(n, axis, p),
        fallback =
          value === 'default'
            ? contentDefault
              ? (ratioDefault(n, axis, sizes, p, cross) ?? natural(n, axis, p))
              : p
            : /%c/.test(String(value))
              ? bases.c
              : p;
      let size = dimension(value, p, fallback, 0, cross, bases);
      const min = v.min_size?.[axis],
        max = v.max_size?.[axis];
      if (min !== undefined) size = Math.max(size, dimension(min, p, 0, 0, cross, bases));
      if (max !== undefined) size = Math.min(size, dimension(max, p, Infinity, 0, cross, bases));
      return Math.max(0, Math.min(100000, Number.isFinite(size) ? size : 0));
    };
    n.w = allocated.w ?? calc(0, pw, ph);
    n.h = allocated.h ?? calc(1, ph, pw);
    if (String(sizes[0]).includes('%y')) n.w = allocated.w ?? calc(0, pw, ph);
    if (n.autoGridCount) {
      const cols = Math.max(1, Math.min(30, Math.floor(n.w / n.autoCellSize[0])));
      n.value.grid_dimensions = [cols, Math.ceil(n.autoGridCount / cols)];
    }
    const childWidth = n.w || (allocated.w === undefined && /default|%[cs]/.test(String(sizes[0])) ? pw : 0),
      childHeight = n.h || (allocated.h === undefined && /default|%[cs]/.test(String(sizes[1])) ? ph : 0);
    const gridCols = v.type === 'grid' ? Math.max(1, Number(v.grid_dimensions?.[0]) || 1) : 1,
      gridRows = v.type === 'grid' ? Math.max(1, Number(v.grid_dimensions?.[1]) || 1) : 1;
    for (let i = 0; i < n.kids.length; i++) {
      const k = n.kids[i];
      if (n.autoGridCount) k.value.grid_position = gridCell(v, i, gridCols, gridRows);
      measure(
        k,
        n.autoCellSize?.[0] || (v.grid_rescaling_type === 'horizontal' ? childWidth : childWidth / gridCols),
        n.autoCellSize?.[1] || (v.grid_rescaling_type === 'vertical' ? childHeight : childHeight / gridRows),
      );
    }
    inheritSiblingExtents(n, childWidth, childHeight);
    n.w = allocated.w ?? calc(0, pw, ph);
    n.h = allocated.h ?? calc(1, ph, pw);
    if (String(sizes[0]).includes('%y')) n.w = allocated.w ?? calc(0, pw, ph);
    if (v.type === 'stack_panel') {
      const axis = v.orientation === 'horizontal' ? 0 : 1,
        field = axis ? 'h' : 'w',
        cross = axis ? n.w : n.h;
      const fillers = n.kids.filter(k => k.sizeSpec[axis] === 'fill');
      let remaining = Math.max(
        0,
        n[field] - n.kids.filter(k => k.sizeSpec[axis] !== 'fill').reduce((sum, k) => sum + k[field], 0),
      );
      // Share the free space evenly, but a filler stopped by its min_size or
      // max_size keeps that limit and the rest is shared among the others.
      const share = new Map(),
        open = [...fillers];
      while (open.length) {
        const each = remaining / open.length,
          limited = open.filter(k => {
            const size = clampToLimits(k, axis, each, n[field], cross);
            if (size === each) return false;
            share.set(k, size);
            return true;
          });
        if (!limited.length) {
          open.forEach(k => share.set(k, each));
          break;
        }
        for (const k of limited) {
          remaining = Math.max(0, remaining - share.get(k));
          open.splice(open.indexOf(k), 1);
        }
      }
      fillers.forEach(k => measure(k, n.w, n.h, { [field]: share.get(k) }));
      if (fillers.length) inheritSiblingExtents(n, n.w, n.h);
    }
  }
  let geometry;
  for (let pass = 0; pass < 4; pass++) {
    measure(scene, width, height);
    let stable = !!geometry;
    if (geometry)
      for (let i = 0; i < items.length; i++)
        if (items[i].w !== geometry[i * 2] || items[i].h !== geometry[i * 2 + 1]) {
          stable = false;
          break;
        }
    if (stable) break;
    geometry = items.flatMap(n => [n.w, n.h]);
  }

  function place(n, parent, forced) {
    const v = n.value,
      from = anchor(v.anchor_from),
      to = anchor(v.anchor_to),
      offset = Array.isArray(v.offset) ? v.offset : [0, 0];
    n.parent = parent;
    const ox = dimension(offset[0], parent.w, 0, 0, 0, dimensionBases(n, 0, parent.w)),
      oy = dimension(offset[1], parent.h, 0, 0, 0, dimensionBases(n, 1, parent.h));
    n.x = (forced?.x ?? parent.x + parent.w * from[0] - n.w * to[0]) + ox;
    n.y = (forced?.y ?? parent.y + parent.h * from[1] - n.h * to[1]) + oy;
    n.layoutPosition = { x: n.x - ox, y: n.y - oy };
    n.localPosition = { x: n.x - parent.x, y: n.y - parent.y };
    n.ownOffset = { x: ox, y: oy };
    n.globalPosition = { x: n.x, y: n.y };
    const inheritedAlpha = parent.childAlpha ?? 1;
    n.alpha = inheritedAlpha * (typeof v.alpha === 'number' ? Math.max(0, Math.min(1, v.alpha)) : 1);
    n.childAlpha = v.propagate_alpha === true ? n.alpha : inheritedAlpha;
    n.layer = parent.layer + (Number(v.layer) || 0);
    n.clip = parent.childClip || null;
    n.childClip = v.clips_children === true || v.type === 'scroll_view' ? intersect(n.clip, n) : n.clip;
    let cursor = 0;
    for (let i = 0; i < n.kids.length; i++) {
      const k = n.kids[i];
      let forcedChild;
      if (v.type === 'stack_panel')
        forcedChild =
          v.orientation === 'horizontal'
            ? {
                x: n.x + cursor,
                y: childAnchorsEnabled(v)
                  ? n.y + n.h * anchor(k.value.anchor_from)[1] - k.h * anchor(k.value.anchor_to)[1]
                  : n.y,
              }
            : {
                x: childAnchorsEnabled(v)
                  ? n.x + n.w * anchor(k.value.anchor_from)[0] - k.w * anchor(k.value.anchor_to)[0]
                  : n.x,
                y: n.y + cursor,
              };
      if (v.type === 'grid') {
        const dims = v.grid_dimensions || [1, 1],
          cols = Math.max(1, Number(dims[0]) || 1),
          rows = Math.max(1, Number(dims[1]) || 1),
          p = gridCellOf(k.value.grid_position) || gridCell(v, i, cols, rows);
        forcedChild = {
          x: n.x + p[0] * (n.autoCellSize?.[0] || n.w / cols),
          y: n.y + p[1] * (n.autoCellSize?.[1] || n.h / rows),
        };
      }
      if (n.childClip && states.has(n.key))
        forcedChild = {
          x:
            forcedChild?.x ?? n.x + n.w * anchor(k.value.anchor_from)[0] - k.w * anchor(k.value.anchor_to)[0],
          y:
            (forcedChild?.y ??
              n.y + n.h * anchor(k.value.anchor_from)[1] - k.h * anchor(k.value.anchor_to)[1]) -
            states.get(n.key),
        };
      place(k, n, forcedChild);
      if (v.type === 'stack_panel') cursor += v.orientation === 'horizontal' ? k.w : k.h;
    }
  }
  place(scene, { x: 0, y: 0, w: width, h: height, alpha: 1, layer: 0, childClip: null }, null);
  return { viewport: { x: 0, y: 0, w: width, h: height }, items: items.sort((a, b) => a.layer - b.layer) };
}

export function relayoutScene(source, width, height, options = {}) {
  const copies = new Map(
    source.items.map(node => [
      node,
      { ...node, value: { ...node.value, ...options.properties?.get(node.key) }, w: 0, h: 0, kids: [] },
    ]),
  );
  for (const [node, copy] of copies) {
    copy.parent = copies.get(node.parent) || node.parent;
    copy.kids = node.kids.map(child => copies.get(child)).filter(Boolean);
    if (node.stateBranch)
      copy.stateBranch = {
        ...node.stateBranch,
        owner: copies.get(node.stateBranch.owner) || node.stateBranch.owner,
      };
  }
  const root = [...copies.values()].find(node => node.depth === 0);
  if (!root) return { ...source, viewport: { x: 0, y: 0, w: width, h: height }, items: [] };
  return { ...source, ...arrange(root, [...copies.values()], width, height, options), geometryReused: true };
}

const animationOrder = new WeakMap();
export function projectAnimationProperties(source, properties, options = {}) {
  // A size change needs measurement (percent/content/fill/grid/stack). Offsets
  // and paint properties leave sizes and sibling flow intact, so only placement,
  // inherited alpha and clipping need updating.
  if ([...properties.values()].some(v => Object.hasOwn(v, 'size')))
    return relayoutScene(source, source.viewport.w, source.viewport.h, { ...options, properties });
  // Offsets measured against content or siblings need the full layout pass.
  const measured = offset => Array.isArray(offset) && offset.some(part => /%[cs]/.test(String(part)));
  for (const node of source.items) {
    const next = properties.get(node.key)?.offset;
    if (!next) continue;
    if (measured(next) || measured(node.value.offset))
      return relayoutScene(source, source.viewport.w, source.viewport.h, { ...options, properties });
    const parent = node.parent,
      v = parent?.value;
    if (!v) continue;
    const sizes = Array.isArray(v.size)
      ? v.size
      : v.type === 'stack_panel'
        ? ['100%', '100%c']
        : !v.type
          ? ['100%c', '100%c']
          : ['100%', '100%'];
    for (let axis = 0; axis < 2; axis++) {
      if (
        dimension(next[axis], axis ? parent.h : parent.w, 0, 0, 0, { x: node.w, y: node.h }) ===
        dimension(node.value.offset?.[axis], axis ? parent.h : parent.w, 0, 0, 0, { x: node.w, y: node.h })
      )
        continue;
      const content = [sizes[axis], v.min_size?.[axis], v.max_size?.[axis]].some(
        x => /%c(?!m)/.test(String(x)) || x === 'default',
      );
      if (content && !(v.type === 'stack_panel' && (v.orientation === 'horizontal' ? 0 : 1) === axis))
        return relayoutScene(source, source.viewport.w, source.viewport.h, { ...options, properties });
    }
  }
  let ordered = animationOrder.get(source);
  if (!ordered) {
    ordered = source.items.slice().sort((a, b) => a.depth - b.depth);
    animationOrder.set(source, ordered);
  }
  const copies = new Map();
  for (const old of ordered) {
    const changes = properties.get(old.key),
      value = changes ? { ...old.value, ...changes } : old.value,
      parent = copies.get(old.parent) || old.parent,
      offset = Array.isArray(value.offset) ? value.offset : [0, 0],
      prior = Array.isArray(old.value.offset) ? old.value.offset : [0, 0],
      dx = (parent?.x || 0) - (old.parent?.x || 0),
      dy = (parent?.y || 0) - (old.parent?.y || 0),
      own = { x: old.w, y: old.h },
      ox = dimension(offset[0], parent.w, 0, 0, 0, own),
      oy = dimension(offset[1], parent.h, 0, 0, 0, own),
      x = old.x + dx + ox - dimension(prior[0], parent.w, 0, 0, 0, own),
      y = old.y + dy + oy - dimension(prior[1], parent.h, 0, 0, 0, own),
      inherited = parent.childAlpha ?? 1;
    const node = {
      ...old,
      value,
      parent,
      x,
      y,
      layoutPosition: old.layoutPosition
        ? { x: old.layoutPosition.x + dx, y: old.layoutPosition.y + dy }
        : old.layoutPosition,
      localPosition: { x: x - parent.x, y: y - parent.y },
      globalPosition: { x, y },
      ownOffset: { x: ox, y: oy },
      alpha: inherited * (typeof value.alpha === 'number' ? Math.max(0, Math.min(1, value.alpha)) : 1),
      clip: parent.childClip || null,
    };
    node.childAlpha = value.propagate_alpha === true ? node.alpha : inherited;
    node.childClip =
      value.clips_children === true || value.type === 'scroll_view' ? intersect(node.clip, node) : node.clip;
    copies.set(old, node);
  }
  for (const [old, node] of copies) {
    node.kids = (old.kids || []).map(n => copies.get(n) || n);
    if (old.stateBranch)
      node.stateBranch = {
        ...old.stateBranch,
        owner: copies.get(old.stateBranch.owner) || old.stateBranch.owner,
      };
  }
  return {
    ...source,
    items: source.items.map(n => copies.get(n)),
    bindingNodes: source.bindingNodes?.map(n => copies.get(n) || n),
    geometryReused: true,
    animationPlacementOnly: true,
  };
}

export function layout(data, rootName, registry, width, height, globals = {}, options = {}) {
  let scene = layoutPass(data, rootName, registry, width, height, globals, options);
  const cross = (scene.bindingNodes || scene.items).some(n => hasControlBindings(n.raw, n.vars));
  if (!cross) return scene;
  let values = controlValues(scene);
  const same = (a, b) =>
    a &&
    b &&
    a.size === b.size &&
    [...a].every(([key, value]) => JSON.stringify(value) === JSON.stringify(b.get(key)));
  if (same(values, options.controlValues)) {
    scene.passes = 1;
    scene.controlSnapshot = values;
    return scene;
  }
  for (let pass = 0; pass < 6; pass++) {
    const next = layoutPass(data, rootName, registry, width, height, globals, {
        ...options,
        controlValues: values,
      }),
      nextValues = controlValues(next);
    scene = next;
    scene.passes = pass + 2;
    scene.controlSnapshot = nextValues;
    if (same(nextValues, values)) return scene;
    values = nextValues;
  }
  scene.warnings.push(
    'Dependências entre controles não estabilizaram em 6 passos; possível ciclo ou dados do motor ausentes.',
  );
  return scene;
}
