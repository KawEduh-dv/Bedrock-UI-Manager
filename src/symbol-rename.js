const samePath = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function planSymbolRename(index, row, next, documentFor) {
  if (!row) throw Error('Selecione uma definição, namespace ou instância resolvível.');
  const namespace = row.kind.startsWith('namespace'),
    alias = row.kind.startsWith('alias');
  const candidates = namespace
    ? index.resolve(row)
    : row.kind.endsWith('-declaration')
      ? [row]
      : index.resolve(row);
  if (!candidates.length) throw Error('A declaração deste símbolo não foi encontrada.');
  if (!namespace && candidates.length !== 1)
    throw Error('Há mais de uma declaração candidata. Resolva a ambiguidade antes de renomear.');
  const target = candidates[0],
    name = namespace ? target.namespace : target.name;
  if (typeof next !== 'string' || !(namespace || alias ? /^[\w-]+$/ : /^[\w.-]+$/).test(next))
    throw Error('Use um nome válido sem espaços, @, barras ou separadores de namespace adicionais.');
  if (next === name) return [];
  if ([...index.files.values()].some(file => file.partial))
    throw Error(
      'Há documentos com JSON incompleto no índice. Corrija a sintaxe antes de renomear referências.',
    );
  const replacements = [],
    push = (record, value) => replacements.push({ record, value });
  if (namespace) {
    const packs = new Set(candidates.map(c => c.source.pack || ''));
    if (candidates.length > 1 && (packs.size !== 1 || packs.has('')))
      throw Error(
        'O namespace aparece em origens diferentes ou não identificadas. Escolha a origem antes de renomear.',
      );
    if (index.namespaces.has(next)) throw Error('Já existe um namespace com este nome.');
    for (const declaration of candidates) push(declaration, next);
    for (const file of index.files.values())
      for (const reference of file.references)
        if (reference.namespace === name) {
          if (reference.referenceType === 'parameter')
            throw Error(
              'Um parâmetro contém este namespace sem contrato de referência comprovado. Revise esse parâmetro antes de renomear.',
            );
          const part = reference.parts.find(p => p.kind === 'namespace-reference');
          if (part) push(part, next);
        }
  } else if (alias) {
    const file = index.file(target.source);
    if (file.aliases.some(a => a !== target && a.name === next && samePath(a.scope, target.scope)))
      throw Error('Já existe uma instância com esse nome neste contêiner.');
    const uses = index.uses(target);
    if (uses.some(use => use.targets.length !== 1))
      throw Error(
        'Um uso deste alias possui mais de um destino local. Resolva a ambiguidade antes de renomear.',
      );
    push(target, next);
    for (const use of uses) push(use, next);
  } else {
    if (!target.namespace)
      throw Error(
        'O namespace desta definição não foi resolvido. Declare a origem antes de renomear referências.',
      );
    if ((index.definitions.get(target.reference) || []).length !== 1)
      throw Error(
        'Esta definição possui declarações sobrepostas em mais de um arquivo. Resolva a origem antes de renomear.',
      );
    if (index.definitions.has(target.namespace + '.' + next))
      throw Error('Já existe uma definição com esse nome no namespace.');
    push(target, next);
    for (const reference of index.uses(target)) {
      if (reference.referenceType === 'parameter')
        throw Error(
          'Um parâmetro contém esta definição sem contrato de referência comprovado. Revise esse parâmetro antes de renomear.',
        );
      const part = reference.parts.find(p => p.kind === 'definition-reference');
      if (part) push(part, next);
    }
  }
  const grouped = new Map();
  for (const { record, value } of replacements) {
    const source = record.source;
    if (source.role === 'vanilla' || source.document?.readOnly)
      throw Error(
        'A renomeação atingiria uma referência somente leitura. Crie um override próprio antes de alterar o contrato compartilhado.',
      );
    const key = index.identity(source);
    let change = grouped.get(key);
    if (!change) {
      const document = documentFor(source);
      if (!document?.valid || document.readOnly || document.text !== source.text)
        throw Error('Um arquivo mudou ou não está disponível para edição. Refaça a prévia.');
      change = { document, before: document.text, edits: new Map() };
      grouped.set(key, change);
    }
    change.edits.set(record.from + ':' + record.to, {
      from: record.from,
      to: record.to,
      value,
      path: record.path,
    });
  }
  return [...grouped.values()].map(({ document, before, edits }) => {
    const ranges = [...edits.values()].sort((a, b) => b.from - a.from);
    let after = before,
      end = Infinity;
    for (const edit of ranges) {
      if (edit.to > end) throw Error('Intervalos de símbolos sobrepostos; renomeação cancelada.');
      after = after.slice(0, edit.from) + edit.value + after.slice(edit.to);
      end = edit.from;
    }
    return { document, before, after, references: ranges.map(e => e.path), edits: ranges };
  });
}
