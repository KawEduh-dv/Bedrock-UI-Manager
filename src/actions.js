// This model serializes only native JSON UI structures. Runtime event handlers
// belong to the game/add-on; the app never serializes its simulation code.
import { propertyEnums } from './ui-schema.js';
const symbolPattern = /^[#$][A-Za-z_][\w.]*$/;
const controlPattern = /^[A-Za-z_][\w.]*$/;
const operators = new Set(['=', '!=', '<', '<=', '>', '>=']);
export function conditionExpression(condition) {
  if (!condition || typeof condition !== 'object') throw Error('Condição inválida.');
  switch (condition.kind) {
    case 'symbol':
      if (!symbolPattern.test(condition.name)) throw Error('Use um binding #nome ou variável $nome.');
      return condition.name;
    case 'literal':
      if (typeof condition.value === 'boolean') return String(condition.value);
      if (typeof condition.value === 'number' && Number.isFinite(condition.value))
        return String(condition.value);
      if (typeof condition.value === 'string')
        return "'" + condition.value.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'";
      throw Error('Valor de condição inválido.');
    case 'compare':
      if (!operators.has(condition.operator)) throw Error('Operador incompatível.');
      return (
        '(' +
        conditionExpression(condition.left) +
        ' ' +
        condition.operator +
        ' ' +
        conditionExpression(condition.right) +
        ')'
      );
    case 'not':
      return '(not ' + conditionExpression(condition.child) + ')';
    case 'all':
    case 'any':
      if (!Array.isArray(condition.children) || !condition.children.length)
        throw Error('Adicione ao menos uma condição.');
      return (
        '(' +
        condition.children.map(conditionExpression).join(condition.kind === 'all' ? ' and ' : ' or ') +
        ')'
      );
    default:
      throw Error('Tipo de condição desconhecido.');
  }
}
export function conditionSymbols(condition) {
  conditionExpression(condition);
  const symbols = new Set(),
    visit = node => {
      if (node.kind === 'symbol') symbols.add(node.name);
      if (node.left) visit(node.left);
      if (node.right) visit(node.right);
      if (node.child) visit(node.child);
      for (const child of node.children || []) visit(child);
    };
  visit(condition);
  return [...symbols];
}
export function conditionBinding(condition, target = '#visible', { sourceControl, collection } = {}) {
  if (!/^#[\w.]+$/.test(target)) throw Error('A propriedade de destino precisa começar com #.');
  if (sourceControl && !controlPattern.test(sourceControl))
    throw Error('Nome de controle de origem inválido.');
  const expression = conditionExpression(condition),
    symbols = conditionSymbols(condition).filter(s => s[0] === '#');
  const inputs = sourceControl
    ? []
    : symbols.map(binding_name => ({
        binding_type: collection ? 'collection' : 'global',
        binding_name,
        ...(collection ? { binding_collection_name: collection } : {}),
      }));
  return [
    ...inputs,
    {
      binding_type: 'view',
      ...(sourceControl ? { source_control_name: sourceControl } : {}),
      source_property_name: expression,
      target_property_name: target,
    },
  ];
}
export function replaceCondition(bindings, condition, target, options) {
  const retained = (Array.isArray(bindings) ? bindings : []).filter(
    b => (b.target_property_name || b.binding_name_override) !== target,
  );
  const compiled = conditionBinding(condition, target, options),
    seen = new Set(retained.map(b => JSON.stringify(b)));
  return [...retained, ...compiled.filter(b => !seen.has(JSON.stringify(b)))];
}
export function actionMapping(from, to, type = 'pressed') {
  if (!/^[\w.]+$/.test(from) || !/^[\w.]+$/.test(to))
    throw Error('Informe identificadores de eventos válidos.');
  if (!propertyEnums.mapping_type.includes(type)) throw Error('Tipo de mapeamento incompatível.');
  return { from_button_id: from, to_button_id: to, mapping_type: type };
}
export function actionRows(value, property) {
  if (value === undefined) return [];
  if (!Array.isArray(value))
    throw Error(
      property + ' é fornecido por parâmetro/expressão. Edite a origem para preservar a composição dinâmica.',
    );
  return structuredClone(value);
}
export function bindingConnection({ type = 'global', source, control, target, collection }) {
  if (!/^#[\w.]+$/.test(target)) throw Error('Destino deve ser uma propriedade #nome.');
  if (type === 'view') {
    if (!controlPattern.test(control || '') || !/^#[\w.]+$/.test(source || ''))
      throw Error('Escolha um controle e sua propriedade #nome.');
    return {
      binding_type: 'view',
      source_control_name: control,
      source_property_name: source,
      target_property_name: target,
    };
  }
  if (!['global', 'collection', 'collection_details'].includes(type) || !/^#[\w.]+$/.test(source || ''))
    throw Error('Binding de origem inválido.');
  if (type !== 'global' && !/^[\w.]+$/.test(collection || ''))
    throw Error('Informe a coleção fornecida pelo runtime.');
  return {
    binding_type: type,
    binding_name: source,
    binding_name_override: target,
    ...(type !== 'global' ? { binding_collection_name: collection } : {}),
  };
}
export function actionDependencies(value) {
  const rows = [];
  for (const mapping of Array.isArray(value.button_mappings) ? value.button_mappings : [])
    rows.push({
      kind: 'runtime-event',
      name: mapping.to_button_id,
      status: 'O runtime precisa reconhecer este evento.',
    });
  for (const binding of Array.isArray(value.bindings) ? value.bindings : [])
    rows.push({
      kind: binding.source_control_name
        ? 'control'
        : binding.binding_collection_name
          ? 'collection'
          : 'binding',
      name:
        binding.source_control_name ||
        binding.binding_collection_name ||
        binding.binding_name ||
        binding.source_property_name,
      status: binding.source_control_name
        ? 'Origem na composição.'
        : 'Dados fornecidos pelo runtime ou property_bag.',
    });
  for (const reference of Array.isArray(value.anims) ? value.anims : [])
    rows.push({ kind: 'animation', name: reference, status: 'Definição JSON UI necessária.' });
  return rows;
}
