import { evaluate } from './expression.js';
import { propertyEnums } from './ui-schema.js';
import { wikiProperty } from './wiki-ui-catalog.js';
import { parameterDefinition } from './referenced-editing.js';

// Texto de botão: o que a pessoa vê é um label dentro de cada estado (normal, hover,
// pressionado, bloqueado). Editar um deles deixaria os outros para trás, então o
// Inspector olha para os labels do mesmo lugar e grava no parâmetro que todos leem.
export const typographyFields = [
  { property: 'text', label: 'Texto', kind: 'text' },
  {
    property: 'font_type',
    label: 'Tipo de fonte',
    kind: 'select',
    choices: wikiProperty('font_type')?.values || [],
  },
  { property: 'font_size', label: 'Tamanho da fonte', kind: 'select', choices: propertyEnums.font_size },
  { property: 'font_scale_factor', label: 'Escala da fonte', kind: 'number' },
  {
    property: 'text_alignment',
    label: 'Alinhamento do texto',
    kind: 'select',
    // Os valores que os samples usam. O catálogo da wiki traz outra coisa nesta propriedade.
    choices: ['left', 'center', 'right'],
  },
  { property: 'color', label: 'Cor do texto', kind: 'color' },
];
const symbol = /^\$[\w.]+$/;
const alias = value => (typeof value === 'string' ? value.split('@')[0] : '');
const hasStates = node =>
  Object.entries(node?.value || {}).some(
    ([field, name]) =>
      field.endsWith('_control') &&
      typeof name === 'string' &&
      node.kids?.some(child => alias(child.runtimeName || child.name) === alias(name)),
  );
function stateOwner(node) {
  for (let current = node; current?.key; current = current.parent) {
    if (current.stateBranch) return current.stateBranch.owner;
    if (hasStates(current)) return current;
  }
  return null;
}
function labelsOf(owner) {
  const found = [],
    visit = current => {
      // Botão dentro de botão responde pelos próprios estados.
      if (current !== owner && hasStates(current)) return;
      if (current.value?.type === 'label') found.push(current);
      for (const child of current.kids || []) visit(child);
    };
  visit(owner);
  return found;
}
const declaration = node => JSON.stringify([node.context?.namespace, node.originPath || node.path]);
// Botão feito à mão, com um label escrito em cada estado: juntos eles são o texto do botão.
function oneLabelPerState(owner, labels) {
  const branches = labels.map(label => {
    for (let current = label; current?.key && current !== owner; current = current.parent)
      if (current.stateBranch) return current.key;
    return null;
  });
  return !branches.includes(null) && new Set(branches).size === labels.length;
}
export function typographyTarget(node) {
  if (!node) return null;
  const owner = stateOwner(node) || (['button', 'toggle'].includes(node.value?.type) ? node : null);
  if (!owner) return node.value?.type === 'label' ? { owner: node, labels: [node] } : null;
  const labels = labelsOf(owner),
    groups = new Map();
  if (node.value?.type !== 'label' && labels.length > 1 && oneLabelPerState(owner, labels))
    return { owner, labels };
  for (const label of labels) {
    const key = declaration(label);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(label);
  }
  if (!groups.size) return null;
  const chosen = groups.get(declaration(node)) || [...groups.values()].sort((a, b) => b.length - a.length)[0];
  return { owner, labels: chosen };
}
function chainOf(node, value) {
  const chain = [],
    seen = new Set();
  while (typeof value === 'string' && symbol.test(value) && !seen.has(value) && chain.length < 32) {
    seen.add(value);
    chain.push(value);
    value = node.vars?.[value];
  }
  return chain;
}
const within = (node, root) => {
  for (let current = node; current?.key; current = current.parent) if (current.key === root.key) return true;
  return false;
};
// O parâmetro que dá para gravar no dono. Um valor fixado dentro do estado, como
// "$text_color": "$hover_text_color", só repassa: quem manda é o próximo da cadeia.
function ownerParameter(label, owner, chain) {
  for (const parameter of chain) {
    const origin = parameterDefinition(label, parameter);
    if (origin?.exact && origin.node !== owner && within(origin.node, owner)) continue;
    return parameter;
  }
  return null;
}
function lockedReason(label, property, raw) {
  if (typeof raw === 'string' && /^[#(]/.test(raw))
    return 'Este valor vem de ' + raw + ', então o jogo decide. Mude a origem desse dado.';
  // O alvo pode ser a propriedade ou o próprio parâmetro, como no texto dos botões do jogo.
  const targets = ['#' + property, raw];
  if (
    Array.isArray(label.value?.bindings) &&
    label.value.bindings.some(
      binding =>
        evaluate(binding.binding_type, label.vars || {}) !== 'none' &&
        (targets.includes(binding.target_property_name) || targets.includes(binding.binding_name_override)),
    )
  )
    return 'Este valor vem de um binding do jogo. Edite o binding para trocar a origem.';
  return null;
}
function typographyRow(target, field) {
  const { owner, labels } = target,
    { property } = field,
    label = labels.find(node => !node.inactive) || labels[0],
    raw = label.raw?.[property],
    locked = labels.map(node => lockedReason(node, property, node.raw?.[property])).find(Boolean) || null,
    parameters = [
      ...new Set(
        labels.map(node => ownerParameter(node, owner, chainOf(node, node.raw?.[property]))).filter(Boolean),
      ),
    ];
  return {
    ...field,
    owner,
    labels,
    raw,
    value: evaluate(raw, label.vars || {}),
    locked,
    parameters,
    id: property,
  };
}
export function typographyRows(target) {
  return typographyFields.map(field => typographyRow(target, field));
}
// O que gravar para valer em todos os estados. A cor costuma ter um parâmetro por
// estado, e todos recebem o valor; o resto tem um só. Sem parâmetro, cada label muda.
export function typographyChanges(row, value) {
  if (row.locked) throw Error(row.locked);
  if (row.parameters.length)
    return [
      {
        node: row.owner,
        properties: Object.fromEntries(row.parameters.map(parameter => [parameter, value])),
      },
    ];
  return row.labels.map(node => ({ node, properties: { [row.property]: value } }));
}
export function typographyScope(row) {
  const name = row.owner.runtimeName || row.owner.name;
  if (row.locked) return row.locked;
  if (row.parameters.length) return 'Grava ' + row.parameters.join(', ') + ' em ' + name;
  return row.labels.length > 1
    ? 'Grava nos ' + row.labels.length + ' estados de ' + name
    : 'Grava em ' + (row.labels[0].runtimeName || row.labels[0].name);
}
