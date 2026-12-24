// Nome de cada controle no arquivo, a partir do caminho da declaração: a definição
// raiz e os filhos abaixo dela. Os filhos podem vir de `controls` ou do `value` de
// uma modificação. Caminho com outra forma não aponta para um controle.
export function declaredChain(path) {
  if (!Array.isArray(path) || typeof path[0] !== 'string') return null;
  const names = [];
  let inserted = false,
    index = 1;
  while (index < path.length) {
    if (path[index] === 'controls' && typeof path[index + 1] === 'number') index += 2;
    else if (
      path[index] === 'modifications' &&
      typeof path[index + 1] === 'number' &&
      path[index + 2] === 'value'
    ) {
      inserted = true;
      index += typeof path[index + 3] === 'number' ? 4 : 3;
    } else return null;
    if (typeof path[index] !== 'string') return null;
    names.push(path[index++]);
  }
  return { definition: path[0], names, inserted };
}
export const declaredKey = chain =>
  [chain.definition, ...chain.names].map(name => name.split('@')[0]).join('/');
const moves = new Set(['move_front', 'move_back', 'move_before', 'move_after']);
// Apply only the supported JSON UI array operations to the resolved preview.
// Keep source locations for each entry; mixed arrays can come from several files.
export function applyModifications(result, modifications, data, path) {
  if (!Array.isArray(modifications)) return result;
  let controls = Array.isArray(result.value.controls) ? [...result.value.controls] : [];
  const origin = result.origins.controls;
  let locations =
    result.controlOrigins ||
    controls.map((_, i) => ({
      data: origin?.data || data,
      path: [...(origin?.path || [...path, 'controls']), i],
    }));
  modifications.forEach((m, index) => {
    // Nos exemplos da wiki as operações relativas trazem só o control_name.
    const array = m?.array_name ?? (m?.control_name === undefined ? undefined : 'controls');
    if (!m || array !== 'controls') {
      result.warnings.push('Modificação preservada sem simulação: ' + (m?.array_name || 'array ausente'));
      return;
    }
    const values = m.value === undefined ? [] : Array.isArray(m.value) ? m.value : [m.value];
    const refs = values.map((_, i) => ({
      data,
      path: [...path, 'modifications', index, 'value', ...(Array.isArray(m.value) ? [i] : [])],
    }));
    const find = name =>
        controls.findIndex(entry =>
          Object.keys(entry || {}).some(k => k === name || k.split('@')[0] === name),
        ),
      target = find(m.control_name);
    if (moves.has(m.operation)) {
      // Mover: o controle movido vem em `value` e a referência em `control_name`.
      const moved = Object.keys(values[0] || {})[0]?.split('@')[0],
        from = moved === undefined ? -1 : find(moved),
        relative = ['move_before', 'move_after'].includes(m.operation);
      if (from < 0 || (relative && (target < 0 || target === from))) {
        result.warnings.push(
          'Controle alvo da modificação não encontrado: ' + (relative ? m.control_name : moved),
        );
        return;
      }
      const [entry] = controls.splice(from, 1),
        [location] = locations.splice(from, 1),
        to =
          m.operation === 'move_front'
            ? 0
            : m.operation === 'move_back'
              ? controls.length
              : find(m.control_name) + (m.operation === 'move_after' ? 1 : 0);
      controls.splice(to, 0, entry);
      locations.splice(to, 0, location);
      return;
    }
    let at;
    if (m.operation === 'insert_front') at = 0;
    else if (m.operation === 'insert_back') at = controls.length;
    else if (['insert_before', 'insert_after', 'replace', 'remove'].includes(m.operation)) {
      if (target < 0) {
        result.warnings.push('Controle alvo da modificação não encontrado: ' + m.control_name);
        return;
      }
      at = target + (m.operation === 'insert_after' ? 1 : 0);
    } else {
      result.warnings.push('Operação de modificação preservada sem simulação: ' + m.operation);
      return;
    }
    const count = ['replace', 'remove'].includes(m.operation) ? 1 : 0;
    controls.splice(at, count, ...(m.operation === 'remove' ? [] : values));
    locations.splice(at, count, ...(m.operation === 'remove' ? [] : refs));
  });
  return { ...result, value: { ...result.value, controls }, controlOrigins: locations };
}
