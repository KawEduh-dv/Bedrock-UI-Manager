// Catch unresolved template parameters in the effective scene before a pack is
// exported. A parameter may come from any ancestor, so inspect the final scope
// built by the same resolver used for the preview.
export function missingTemplateVariables(items = []) {
  const issues = [],
    seen = new Set();
  for (const item of items) {
    const pending = [item.raw];
    while (pending.length) {
      const value = pending.pop();
      if (typeof value === 'string') {
        for (const match of value.matchAll(/\$[\w.]+/g)) {
          const name = match[0];
          if (name in (item.vars || {})) continue;
          const key = JSON.stringify([item.key, name]);
          if (seen.has(key)) continue;
          seen.add(key);
          issues.push({ item, name });
        }
      } else if (Array.isArray(value)) pending.push(...value);
      else if (value && typeof value === 'object')
        for (const [key, child] of Object.entries(value)) {
          // Every instantiated child has its own effective scope in `items`.
          // Scanning it again in the parent's scope invents missing parameters.
          if (key !== 'controls' && key !== 'variables') pending.push(child);
        }
    }
  }
  return issues;
}

export function templateRequirementChanges(items, baseline = []) {
  const known = new Set(
    missingTemplateVariables(baseline).map(({ item, name }) =>
      JSON.stringify([item.runtimeName || item.name, name]),
    ),
  );
  return missingTemplateVariables(items).map(issue => ({
    ...issue,
    introduced: !known.has(JSON.stringify([issue.item.runtimeName || issue.item.name, issue.name])),
  }));
}
