import { evaluate, variableBranches, withVariableBranch } from './expression.js';

const labels = {
  default_control: 'Normal',
  hover_control: 'Hover',
  pressed_control: 'Pressionado',
  locked_control: 'Desabilitado',
  locked_hover_control: 'Desabilitado · hover',
  unchecked_control: 'Desmarcado',
  checked_control: 'Marcado',
  unchecked_hover_control: 'Desmarcado · hover',
  checked_hover_control: 'Marcado · hover',
  unchecked_locked_control: 'Desmarcado · desabilitado',
  checked_locked_control: 'Marcado · desabilitado',
  unchecked_locked_hover_control: 'Desmarcado · desabilitado · hover',
  checked_locked_hover_control: 'Marcado · desabilitado · hover',
};
const symbol = /^\$[\w.]+$/;
const alias = value => (typeof value === 'string' ? value.split('@')[0] : '');
const within = (node, root) => {
  for (let current = node; current?.key; current = current.parent) if (current.key === root.key) return true;
  return false;
};
const mappings = node =>
  Object.entries(node.value || {}).filter(
    ([field, name]) =>
      field.endsWith('_control') &&
      typeof name === 'string' &&
      node.kids?.some(child => alias(child.runtimeName || child.name) === alias(name)),
  );
const images = node => {
  const result = [],
    visit = current => {
      if (result.length >= 128) return;
      if (
        current.value?.type === 'image' &&
        (typeof current.raw.texture === 'string' ||
          typeof current.value.texture === 'string' ||
          textureBinding(current))
      )
        result.push(current);
      for (const child of current.kids || []) visit(child);
    };
  visit(node);
  return result;
};

export function textureBinding(node) {
  return Array.isArray(node.value?.bindings)
    ? node.value.bindings.find(
        binding =>
          binding.target_property_name === '#texture' ||
          binding.binding_name_override === '#texture' ||
          binding.binding_name === '#texture',
      )
    : null;
}
export function textureParameterChain(node) {
  const chain = [],
    seen = new Set();
  let value = node.raw.texture;
  while (typeof value === 'string' && symbol.test(value) && !seen.has(value) && chain.length < 32) {
    seen.add(value);
    chain.push(value);
    value = node.vars?.[value];
  }
  return chain;
}
function parameterNode(node, name) {
  let holder = node.vars;
  while (holder && !Object.hasOwn(holder, name)) holder = Object.getPrototypeOf(holder);
  for (let current = node; current?.key; current = current.parent)
    if (current.vars === holder && Object.keys(current.raw || {}).some(key => key.split('|')[0] === name))
      return current;
  // Worker snapshots and unresolved runtime parameters may not retain an owning scope.
  for (let current = node; current?.key; current = current.parent)
    if (Object.keys(current.raw || {}).some(key => key.split('|')[0] === name)) return current;
  return null;
}
function textureRow(owner, image, field, branch) {
  const chain = textureParameterChain(image),
    parameter = chain.at(-1),
    declaration = parameter && parameterNode(image, parameter);
  return {
    id: JSON.stringify([owner.key, field, image.key]),
    owner,
    image,
    branch,
    field,
    label: labels[field] || field.replace(/_control$/, '').replaceAll('_', ' '),
    raw: image.raw.texture,
    resolved: image.value.texture || '',
    chain,
    parameter,
    parameterNode: declaration || owner,
    parameterKey: declaration && Object.keys(declaration.raw).find(key => key.split('|')[0] === parameter),
    binding: textureBinding(image),
  };
}
function conditionalRows(image) {
  const chain = textureParameterChain(image),
    rows = [];
  for (let current = image; current?.key; current = current.parent)
    // Lista de condições ou uma condição só, como objeto: as duas formas valem na prévia (INS-031).
    variableBranches(current.raw.variables).forEach((branch, index) => {
      if (!branch || typeof branch !== 'object') return;
      for (const parameter of chain)
        if (Object.hasOwn(branch, parameter)) {
          const vars = Object.assign(Object.create(image.vars || null), branch),
            row = textureRow(current, image, 'condition', current);
          Object.assign(row, {
            id: JSON.stringify([current.key, 'variables', index, parameter, image.key]),
            label: 'Condição: ' + String(branch.requires ?? 'padrão'),
            resolved: evaluate(image.raw.texture, vars),
            parameter,
            parameterNode: current,
            parameterKey: parameter,
            variant: { node: current, index, parameter, requires: branch.requires },
          });
          rows.push(row);
        }
    });
  return rows;
}

// Read the actual state-to-control mappings. Names of packs, files and textures
// play no role; retained inactive branches are intentionally included.
export function textureStateGroups(scene, selected) {
  if (!selected) return [];
  let root = selected;
  for (let current = selected; current?.key; current = current.parent) {
    if (current.stateBranch) {
      root = current.stateBranch.owner;
      break;
    }
    if (mappings(current).length) {
      root = current;
      break;
    }
  }
  const owners = scene.items.filter(node => within(node, root) && mappings(node).length).slice(0, 24),
    groups = [],
    seen = new Set();
  for (const owner of owners) {
    const rows = [];
    for (const [field, name] of mappings(owner)) {
      const branch = owner.kids.find(child => alias(child.runtimeName || child.name) === alias(name));
      for (const image of images(branch)) {
        // A nested button owns its own state branches.
        let nearest;
        for (let current = image; current?.key && current !== owner; current = current.parent)
          if (current.stateBranch) {
            nearest = current.stateBranch.owner;
            break;
          }
        if (nearest && nearest !== owner) continue;
        const row = textureRow(owner, image, field, branch);
        rows.push(
          row,
          ...conditionalRows(image).map(variant => ({
            ...variant,
            label: row.label + ' · ' + variant.label,
          })),
        );
        seen.add(image.key);
      }
    }
    if (rows.length) groups.push({ owner, label: owner.runtimeName || owner.name, rows });
  }
  const common = images(root).filter(image => !seen.has(image.key)),
    variants = common.flatMap(conditionalRows);
  if (
    common.length > 1 ||
    variants.length ||
    (!groups.length && common.some(image => textureParameterChain(image).length || textureBinding(image)))
  )
    groups.push({
      owner: root,
      label: 'Imagens / parâmetros do controle',
      // Imagens soltas dentro do controle, sem estado de botão ou toggle que as escolha.
      kind: 'images',
      rows: [...common.map(image => textureRow(root, image, 'image', root)), ...variants],
    });
  return groups;
}

export function stateTextureChange(row, texture, { target = 'parameter', definition = false } = {}) {
  if (typeof texture !== 'string' || !texture.trim())
    throw Error('Informe o caminho da textura ou um parâmetro JSON UI.');
  if (row.binding)
    throw Error(
      'A textura é controlada por binding. Altere os dados da coleção/cenário ou edite explicitamente o binding.',
    );
  if (row.variant) {
    const variables = withVariableBranch(
      row.variant.node.raw.variables,
      row.variant.index,
      row.variant.parameter,
      texture,
    );
    return { node: row.variant.node, property: 'variables', properties: { variables } };
  }
  if (target === 'parameter' && row.parameter) {
    const property = (definition && row.parameterKey) || row.parameter;
    return { node: row.parameterNode, property, properties: { [property]: texture } };
  }
  return { node: row.image, property: 'texture', properties: { texture } };
}
export function textureStatePreview(field) {
  if (!(field in labels)) return null;
  const state = { hover: field.includes('hover'), pressed: field === 'pressed_control' };
  if (field.startsWith('checked_')) state.checked = true;
  else if (field.startsWith('unchecked_')) state.checked = false;
  return { state, enabled: !field.includes('locked') };
}
