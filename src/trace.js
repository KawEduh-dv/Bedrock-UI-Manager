export function dependsOn(value, key, vars, seen = new Set()) {
  if (typeof value === 'string') {
    const tokens = value.match(/[#\$][\w.]+/g) || [];
    return tokens.some(
      token =>
        token === key ||
        (token.startsWith('$') &&
          token in vars &&
          !seen.has(token) &&
          dependsOn(vars[token], key, vars, new Set([...seen, token]))),
    );
  }
  if (Array.isArray(value)) return value.some(v => dependsOn(v, key, vars, seen));
  if (value && typeof value === 'object')
    return Object.entries(value).some(
      ([k, v]) => k !== 'controls' && (dependsOn(k, key, vars, seen) || dependsOn(v, key, vars, seen)),
    );
  return false;
}
export function traceParameter(scene, key) {
  const hits = [];
  for (const n of scene.items) {
    const properties = Object.entries(n.raw || {}).filter(
      ([prop, value]) => prop !== 'controls' && !prop.startsWith('$') && dependsOn(value, key, n.vars),
    );
    if (properties.length)
      hits.push({
        item: n,
        properties: properties.map(([p]) => p),
        origins: properties.map(([p]) => n.origins[p]).filter(Boolean),
      });
  }
  return hits;
}
export function occurrences(text, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...text.matchAll(new RegExp(escaped + '(?![\\w.])', 'g'))].map(m => ({
    from: m.index,
    to: m.index + key.length,
  }));
}
