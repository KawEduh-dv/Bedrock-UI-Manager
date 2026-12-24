// Bounded to the hovered line: moving the pointer must not reparse a large UI.
export function referenceTokenAt(view, pos) {
  const line = view.state.doc.lineAt(pos);
  for (const token of line.text.matchAll(/"(?:\\.|[^"\\])*"/g)) {
    const start = line.from + token.index,
      end = start + token[0].length;
    if (pos < start || pos > end) continue;
    let value;
    try {
      value = JSON.parse(token[0]);
    } catch {
      return null;
    }
    for (const match of token[0].matchAll(/[$#][\w.]+/g)) {
      const from = start + match.index,
        to = from + match[0].length;
      if (pos >= from && pos <= to)
        return { reference: match[0], from, to, kind: match[0][0] === '$' ? 'variable' : 'binding' };
    }
    let reference = value,
      offset = 0;
    if (value.includes('@')) {
      offset = value.lastIndexOf('@') + 1;
      reference = value.slice(offset);
    } else if (
      !/^(?:[A-Za-z_][\w]*\.[\w.]+|textures\/[\w/ .-]+)$/.test(value) &&
      !/(?:grid_item_template|next|control_name)"\s*:\s*$/.test(line.text.slice(0, token.index))
    )
      return null;
    if (!/^(?:[A-Za-z_][\w.]*|textures\/[\w/ .-]+)$/.test(reference)) return null;
    const from = start + 1 + offset,
      to = from + reference.length;
    if (pos < from || pos > to) return null;
    return { reference, from, to };
  }
  return null;
}
