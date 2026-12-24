// Edit one actual local array member. Never reconstruct the whole relation
// from the rendered source name: expressions and unknown fields must survive.
export function bindingRelationProperties(target, index, expected, changes, { remove = false } = {}) {
  const rows = target.raw?.bindings;
  if (!Array.isArray(rows))
    throw Error('O binding é herdado ou dinâmico. Abra a origem antes de editar esta relação.');
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    !rows[index] ||
    JSON.stringify(rows[index]) !== JSON.stringify(expected)
  )
    throw Error('O binding mudou. Atualize as relações antes de editar.');
  if (expected.binding_type !== 'view')
    throw Error('Esta relação não é um binding de view. Abra sua origem para editar.');
  const result = structuredClone(rows);
  if (remove) {
    result.splice(index, 1);
    return { bindings: result };
  }
  const keys = ['source_control_name', 'source_property_name', 'target_property_name'];
  if (!changes || Object.keys(changes).some(key => !keys.includes(key)))
    throw Error('Campo incompatível com esta relação.');
  const next = { ...result[index], ...changes };
  if (
    typeof next.source_control_name !== 'string' ||
    !next.source_control_name.trim() ||
    typeof next.source_property_name !== 'string' ||
    !next.source_property_name.trim() ||
    !/^#[\w.]+$/.test(next.target_property_name || '')
  )
    throw Error('Escolha a origem, a expressão e uma propriedade de destino #nome.');
  result[index] = next;
  return { bindings: result };
}
