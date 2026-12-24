import { scope, evaluate, identifier } from './expression.js';
import { controls } from './model.js';
// Analyze resolved templates, including branches omitted from the visible scene.
export function detectScenarioBranches(data, rootName, registry, features) {
  const root = controls(data).find(n => n.name === rootName);
  if (!root) return [];
  const branches = [];
  let visited = 0;
  function gate(raw, vars) {
    const bindings = (Array.isArray(raw.bindings) ? raw.bindings : evaluate(raw.bindings, vars)) || [],
      result = [];
    function input(target, value, seen = new Set()) {
      if (seen.has(target)) return {};
      seen.add(target);
      const declaration = [...bindings]
        .reverse()
        .find(
          b =>
            identifier(b.target_property_name || b.binding_name_override || b.binding_name, vars) ===
              target && b.source_property_name,
        );
      if (declaration) {
        const expression = String(declaration.source_property_name),
          symbols = expression.match(/#[\w.]+/g) || [],
          unique = [...new Set(symbols)];
        if (unique.length === 1 && unique[0] !== target) {
          const source = unique[0],
            trial = Object.assign(Object.create(vars), { [source]: value });
          if (evaluate(expression, trial) === value) return input(source, value, seen);
        }
      }
      return { [target]: value };
    }
    for (const binding of bindings) {
      if (
        !binding ||
        identifier(binding.binding_name_override || binding.target_property_name, vars) !== '#visible'
      )
        continue;
      const key = identifier(binding.binding_name, vars);
      if (typeof key === 'string' && /^#[\w.]+$/.test(key) && key !== '#visible') {
        result.push(input(key, true));
        continue;
      }
      const source = String(binding.source_property_name || binding.binding_name || ''),
        negative = source.match(/^\s*\(\s*not\s+(#[\w.]+)\s*\)\s*$/);
      if (negative) result.push(input(negative[1], false));
      for (const match of source.matchAll(/(#[\w.]+)\s*\)*\s*=\s*'([^']*)'/g)) {
        const trial = Object.assign(Object.create(vars), { [match[1]]: match[2] });
        if (evaluate(source, trial) === true) result.push(input(match[1], match[2]));
      }
    }
    return Object.assign({}, ...result);
  }
  function visit(node, context, inherited, ancestors, patch, path) {
    if (++visited > 3000 || path.length > 35) return;
    const resolved = registry.resolve(node.name, node.value, context, new Set(), inherited),
      raw = resolved.value,
      vars = scope(inherited, raw),
      identity =
        (resolved.context || context).namespace +
        '.' +
        node.name +
        '|' +
        JSON.stringify(resolved.origins?.controls?.path || []);
    if (ancestors.has(identity)) return;
    if (features) {
      for (const symbol of JSON.stringify(raw).match(/[#\$][\w.]+/g) || []) features.add(symbol);
      if (raw.collection_name) features.add(String(evaluate(raw.collection_name, vars)));
    }
    const next = new Set(ancestors);
    next.add(identity);
    const own = gate(raw, vars),
      values = { ...patch, ...own },
      label = path.concat(node.name.split('@')[0]);
    if (Object.keys(own).length && branches.length < 160)
      branches.push({ label: label.join(' / '), values, keys: Object.keys(own) });
    const children = evaluate(raw.controls, vars);
    if (!Array.isArray(children)) return;
    const siblings = children
      .flatMap(entry => Object.entries(entry || {}))
      .map(([name, value]) => ({ name, value }));
    const gates = siblings.map(child =>
      gate(
        registry.resolve(child.name, child.value, resolved.context || context, new Set(), vars).value,
        vars,
      ),
    );
    for (let i = 0; i < siblings.length; i++) {
      const siblingOff = {};
      if (Object.keys(gates[i]).length)
        for (let j = 0; j < gates.length; j++)
          if (i !== j)
            for (const [key, value] of Object.entries(gates[j]))
              if (value === true && !(key in gates[i])) siblingOff[key] = false;
      visit(siblings[i], resolved.context || context, vars, next, { ...values, ...siblingOff }, label);
    }
  }
  visit(root, data, scope({}, data), new Set(), {}, []);
  return branches;
}
