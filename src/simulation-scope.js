export function selectedSimulationSymbols(nodes, items) {
  const names = new Map();
  for (const n of items) {
    if (!names.has(n.runtimeName)) names.set(n.runtimeName, []);
    names.get(n.runtimeName).push(n);
  }
  const queue = [...nodes],
    seenNodes = new Set(),
    seenObjects = new WeakSet(),
    symbols = new Set();
  for (const n of items)
    if (
      nodes.some(parent => {
        for (let p = n; p; p = p.parent) if (p.key === parent.key) return true;
        return false;
      })
    )
      queue.push(n);
  while (queue.length && seenNodes.size < 4096) {
    const n = queue.pop();
    if (seenNodes.has(n.key)) continue;
    seenNodes.add(n.key);
    const pending = [];
    const scan = value => {
      if (typeof value === 'string') pending.push(...(value.match(/[#\$][\w.]+/g) || []));
      else if (value && typeof value === 'object' && !seenObjects.has(value)) {
        seenObjects.add(value);
        for (const [key, v] of Object.entries(value)) {
          if (key === 'source_control_name' && typeof v === 'string') {
            const candidates = names.get(v);
            if (candidates?.length === 1) queue.push(candidates[0]);
          }
          if (!key.startsWith('$')) scan(v);
        }
      }
    };
    scan(n.raw || n.value);
    scan(n.value);
    while (pending.length && symbols.size < 2048) {
      const s = pending.pop();
      if (symbols.has(s)) continue;
      symbols.add(s);
      if (s.startsWith('$')) scan(n.vars?.[s]);
    }
  }
  return symbols;
}
