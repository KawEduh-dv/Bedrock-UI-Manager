import { createScanner, getNodeValue, parse, parseTree, SyntaxKind } from 'jsonc-parser';

// Gravação mínima em texto JSON com comentários. Um patch diz onde e qual é o
// valor novo; este módulo compara esse valor com o texto atual e reescreve só o
// que mudou. O que não mudou sai byte a byte: comentários, literais como 1.50,
// quebras de linha e o formato de cada array. Itens movidos levam o próprio
// trecho de texto. Não existe caminho que reserialize um bloco inteiro.

const parseOptions = { allowTrailingComma: true, disallowComments: false };
const inlineArrayLimit = 60;
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const isScalar = value => value === null || typeof value !== 'object';
const isComment = kind => kind === SyntaxKind.LineCommentTrivia || kind === SyntaxKind.BlockCommentTrivia;
const hasBreak = text => /[\r\n]/.test(text);
// Um trecho livre só tem espaços e comentários, então qualquer barra é comentário.
const hasComment = text => text.includes('/');
const endsInLineComment = text => /\/\/[^\r\n]*$/.test(text);
const startsNewLine = text => /^[ \t]*[\r\n]/.test(text);
// Chave de comparação: 1.50 e 1.5 são o mesmo valor, e a ordem das chaves não muda o JSON.
function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (isObject(value))
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(key => JSON.stringify(key) + ':' + stable(value[key]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
const same = (a, b) => stable(a) === stable(b);
// Entrada de `controls`: objeto de uma chave só, com o nome antes do @.
function controlName(value) {
  if (!isObject(value)) return null;
  const names = Object.keys(value);
  return names.length === 1 ? names[0].split('@')[0] : null;
}
function lineIndent(text, offset) {
  let start = offset;
  while (start > 0 && text[start - 1] !== '\n' && text[start - 1] !== '\r') start--;
  let end = start;
  while (end < offset && (text[end] === ' ' || text[end] === '\t')) end++;
  return text.slice(start, end);
}
// A quebra de linha mais próxima do trecho editado: arquivo com finais mistos não muda de estilo.
export function nearestBreak(text, offset) {
  for (let i = Math.min(offset, text.length - 1); i >= 0; i--) {
    if (text[i] === '\n') return text[i - 1] === '\r' ? '\r\n' : '\n';
    if (text[i] === '\r') return text[i + 1] === '\n' ? '\r\n' : '\r';
  }
  return /\r\n|\r|\n/.exec(text.slice(offset))?.[0] ?? '\n';
}
function contextFor(text, root, offset) {
  const first = root.children?.[0];
  return {
    text,
    eol: nearestBreak(text, offset),
    unit: (first && lineIndent(text, first.offset)) || '  ',
    // Mesmo espaçamento dos arrays curtos do arquivo: [ 15, 15 ] nos samples.
    pad: /\[( ?)[-"\d]/.exec(text)?.[1] ?? ' ',
    compact: !hasBreak(text),
    donors: new Map(),
    removed: new Map(),
  };
}
function reindent(fragment, from, to) {
  if (from === to) return fragment;
  return fragment.replace(
    /(\r\n|\r|\n)([ \t]*)/g,
    (match, eol, space) => eol + (space.startsWith(from) ? to + space.slice(from.length) : space),
  );
}
function inlineArray(value, ctx) {
  if (!value.every(isScalar)) return null;
  const inner = value.map(item => JSON.stringify(item)).join(', ');
  return inner.length > inlineArrayLimit ? null : '[' + ctx.pad + inner + ctx.pad + ']';
}
function oneLine(value, ctx) {
  if (isScalar(value) || ctx.compact) return JSON.stringify(value);
  if (Array.isArray(value))
    return value.length
      ? '[' + ctx.pad + value.map(item => oneLine(item, ctx)).join(', ') + ctx.pad + ']'
      : '[]';
  const names = Object.keys(value);
  return names.length
    ? '{ ' + names.map(name => JSON.stringify(name) + ': ' + oneLine(value[name], ctx)).join(', ') + ' }'
    : '{}';
}
// Item sem texto no arquivo. Se ele veio de um item removido nesta mesma edição
// (agrupar, desagrupar) ou repete um irmão (duplicar), aproveita aquele texto.
function renderElement(value, indent, ctx) {
  const name = controlName(value),
    donor = name && ctx.donors?.get(name)?.shift();
  if (donor) {
    const from = lineIndent(ctx.text, donor.node.offset);
    return {
      lead: reindent(donor.lead, from, indent),
      core: reindent(rewrite(donor.node, value, ctx), from, indent),
      trail: donor.trail,
    };
  }
  const twin = name && ctx.twins?.get(stable(Object.values(value)[0]));
  if (twin)
    return {
      lead: '',
      core: reindent(rewrite(twin, value, ctx), lineIndent(ctx.text, twin.offset), indent),
      trail: '',
    };
  return { lead: '', core: serialize(value, indent, ctx), trail: '' };
}
function serialize(value, indent, ctx) {
  if (isScalar(value) || ctx.compact) return JSON.stringify(value);
  const inner = indent + ctx.unit,
    { eol } = ctx;
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    const inline = inlineArray(value, ctx);
    if (inline) return inline;
    const rows = value.map(item => renderElement(item, inner, ctx));
    return (
      '[' +
      eol +
      rows
        .map((row, i) => inner + row.lead + row.core + (i < rows.length - 1 ? ',' : '') + row.trail)
        .join(eol) +
      eol +
      indent +
      ']'
    );
  }
  const names = Object.keys(value);
  if (!names.length) return '{}';
  return (
    '{' +
    eol +
    names
      .map(name => inner + JSON.stringify(name) + ': ' + serialize(value[name], inner, ctx))
      .join(',' + eol) +
    eol +
    indent +
    '}'
  );
}
function scan(text, start, end) {
  const scanner = createScanner(text.slice(start, end), false),
    tokens = [];
  for (let kind = scanner.scan(); kind !== SyntaxKind.EOF; kind = scanner.scan()) {
    const offset = start + scanner.getTokenOffset();
    tokens.push({ kind, start: offset, end: offset + scanner.getTokenLength() });
  }
  return tokens;
}
// Separa o intervalo entre dois itens em três partes:
//  trail: comentário na linha do item anterior, que pertence a ele;
//  lead: comentários colados ao próximo item, sem linha em branco no meio;
//  free: o resto, que fica onde está.
function readGap(text, start, end, head, tail) {
  const tokens = scan(text, start, end),
    comma = tokens.find(token => token.kind === SyntaxKind.CommaToken),
    lineBreak = tokens.findIndex(token => token.kind === SyntaxKind.LineBreakTrivia);
  let trailEnd = start,
    floor = 0;
  if (head) floor = lineBreak + 1;
  else {
    const limit = lineBreak >= 0 ? lineBreak : tail ? tokens.length : tokens.indexOf(comma);
    for (let i = 0; i < limit; i++) if (isComment(tokens[i].kind)) trailEnd = tokens[i].end;
    floor = limit + 1;
  }
  let leadStart = end;
  if (!tail)
    for (let i = tokens.length - 1, breaks = 0; i >= floor; i--) {
      const { kind } = tokens[i];
      if (kind === SyntaxKind.Trivia) continue;
      if (kind === SyntaxKind.LineBreakTrivia && ++breaks < 2) continue;
      if (!isComment(kind)) break;
      leadStart = tokens[i].start;
      breaks = 0;
    }
  const withoutComma = (from, to) =>
    comma && comma.start >= from && comma.end <= to
      ? text.slice(from, comma.start) + text.slice(comma.end, to)
      : text.slice(from, to);
  return {
    text: text.slice(start, end),
    trail: withoutComma(start, trailEnd),
    free: withoutComma(trailEnd, leadStart),
    lead: text.slice(leadStart, end),
  };
}
function readGaps(node, ctx) {
  const gaps = [],
    last = node.offset + node.length - 1;
  let start = node.offset + 1;
  node.children.forEach((child, i) => {
    gaps.push(readGap(ctx.text, start, child.offset, i === 0, false));
    start = child.offset + child.length;
  });
  gaps.push(readGap(ctx.text, start, last, !node.children.length, true));
  return gaps;
}
function layoutOf(node, gaps, ctx) {
  const count = gaps.length - 1,
    base = lineIndent(ctx.text, node.offset);
  if (!count) {
    const end = node.offset + node.length,
      rest = /^[^\r\n]*/.exec(ctx.text.slice(end, end + 200))[0];
    if (ctx.compact) return { inline: true, base, separator: '', closing: '' };
    // Vazio dentro de uma linha que continua: `{ "a@b.c": {} }` segue em uma linha só.
    if (/^\s*[}\]]/.test(rest)) return { inline: true, base, separator: ' ', closing: ' ' };
    return {
      inline: false,
      base,
      indent: base + ctx.unit,
      separator: ctx.eol + base + ctx.unit,
      closing: ctx.eol + base,
    };
  }
  const sample = [...gaps.slice(1, count), gaps[0]].find(gap => hasBreak(gap.text));
  if (sample) {
    const indent = /^[ \t]*/.exec(sample.text.split(/\r\n|\r|\n/).at(-1))[0];
    return { inline: false, base, indent, separator: ctx.eol + indent };
  }
  const space = gaps[count > 1 ? 1 : 0].free;
  return { inline: true, base, separator: /^[ \t]*$/.test(space) ? space : ' ' };
}
function renderFresh(entry, layout, ctx) {
  const indent = layout.inline ? layout.base : layout.indent;
  if (entry.property !== undefined) {
    const twin = isScalar(entry.value) ? null : ctx.propertyTwins?.get(stable(entry.value)),
      value = twin
        ? reindent(
            ctx.text.slice(twin.offset, twin.offset + twin.length),
            lineIndent(ctx.text, twin.offset),
            indent,
          )
        : layout.inline
          ? oneLine(entry.value, ctx)
          : serialize(entry.value, indent, ctx);
    return { lead: '', core: JSON.stringify(entry.property) + ctx.colon + value, trail: '' };
  }
  if (layout.inline && !ctx.donors?.size && !ctx.twins?.size)
    return { lead: '', core: oneLine(entry.value, ctx), trail: '' };
  return renderElement(entry.value, indent, ctx);
}
// Monta o contêiner na ordem nova. Vizinhos que continuam vizinhos mantêm o
// intervalo original exato. Só o que mudou de lugar recebe vírgula e espaço novos.
function assemble(node, entries, ctx, gaps) {
  const { text } = ctx,
    count = gaps.length - 1,
    open = text[node.offset],
    close = text[node.offset + node.length - 1],
    layout = layoutOf(node, gaps, ctx),
    kept = new Set(entries.map(entry => entry.cell)),
    rows = entries.map(entry =>
      entry.cell === undefined
        ? renderFresh(entry, layout, ctx)
        : {
            cell: entry.cell,
            lead: gaps[entry.cell].lead,
            core: entry.core,
            trail: gaps[entry.cell + 1].trail,
          },
    ),
    // Comentários soltos antes de um item removido não saem com ele.
    pending = [];
  for (let i = 1; i < count; i++)
    if (!kept.has(i) && hasComment(gaps[i].free)) pending.push({ index: i, text: gaps[i].free.trim() });
  const takeLoose = limit => {
    const taken = pending.filter(row => row.index <= limit);
    for (const row of taken) pending.splice(pending.indexOf(row), 1);
    return taken.map(row => row.text);
  };
  // Comentário de linha engoliria o que viesse depois dele na mesma linha.
  const breakAfter = (before, next) =>
    endsInLineComment(before) && !startsNewLine(next)
      ? ctx.eol + (layout.indent ?? layout.base) + next.trimStart()
      : next;
  if (!rows.length) {
    const inside = [gaps[0].free, ...pending.map(row => row.text), gaps[count].free];
    if (!inside.some(hasComment)) return open + close;
    const separator = ctx.eol + layout.base + ctx.unit,
      body = gaps[0].free.trimEnd() + pending.map(row => separator + row.text).join('');
    return open + body + breakAfter(body, gaps[count].free) + close;
  }
  let out = open;
  rows.forEach((row, k) => {
    const previous = rows[k - 1],
      adjacent = previous ? previous.cell !== undefined && row.cell === previous.cell + 1 : row.cell === 0;
    if (adjacent) out += gaps[row.cell].text;
    else {
      const loose = row.cell === undefined ? [] : takeLoose(row.cell),
        own = row.cell > 0 ? gaps[row.cell].free : null;
      if (previous) {
        out += ',' + previous.trail + loose.map(comment => layout.separator + comment).join('');
        out += breakAfter(loose.at(-1) ?? previous.trail, own ?? layout.separator);
      } else {
        const head = count ? gaps[0].free : gaps[0].free.trimEnd();
        out += head + (count ? '' : breakAfter(head, layout.separator));
        for (const comment of [...loose, ...(own && hasComment(own) ? [own.trim()] : [])])
          out += comment + layout.separator;
      }
      out += row.lead;
    }
    out += row.core;
  });
  const last = rows.at(-1);
  if (last.cell === count - 1 && !pending.length) out += gaps[count].text;
  else {
    const loose = takeLoose(Infinity);
    out += last.trail + loose.map(comment => layout.separator + comment).join('');
    out += breakAfter(loose.at(-1) ?? last.trail, count ? gaps[count].free : layout.closing);
  }
  return out + close;
}
function collectDonors(element, lead, trail, donors, ctx) {
  if (element.type === 'object' && element.children.length === 1) {
    const name = String(element.children[0].children[0].value).split('@')[0];
    if (!donors.has(name)) donors.set(name, []);
    donors.get(name).push({ node: element, lead, trail });
  }
  const visit = node => {
    if (node.type !== 'object') return;
    for (const property of node.children) {
      const [key, value] = property.children;
      if (key.value === 'controls' && value.type === 'array') {
        const gaps = readGaps(value, ctx);
        value.children.forEach((child, i) =>
          collectDonors(child, gaps[i].lead, gaps[i + 1].trail, donors, ctx),
        );
      } else visit(value);
    }
  };
  visit(element);
}
// Decide qual item antigo corresponde a cada item novo. Quem tem o mesmo valor
// reaproveita o texto, mesmo fora de ordem; depois vem o mesmo controle com
// propriedades diferentes; o que sobra é item novo ou removido.
function matchElements(before, after) {
  const links = new Array(after.length).fill(-1);
  if (before.length === after.length && before.every(isScalar) && after.every(isScalar))
    return links.map((_, i) => i);
  const free = new Set(before.keys()),
    queues = identity => {
      const found = new Map();
      for (const i of free) {
        const key = identity(before[i]);
        if (key === null) continue;
        if (!found.has(key)) found.set(key, []);
        found.get(key).push(i);
      }
      return found;
    },
    match = identity => {
      const found = queues(identity);
      after.forEach((value, j) => {
        if (links[j] >= 0) return;
        const key = identity(value),
          i = key === null ? undefined : found.get(key)?.shift();
        if (i === undefined) return;
        links[j] = i;
        free.delete(i);
      });
    };
  match(stable);
  match(controlName);
  match(value => (isObject(value) && !controlName(value) ? '' : null));
  return links;
}
function rewriteArray(node, values, ctx, links = null) {
  const children = node.children,
    gaps = readGaps(node, ctx),
    matches = links || matchElements(children.map(getNodeValue), values),
    used = new Set(matches),
    twins = new Map();
  children.forEach((child, i) => {
    if (!used.has(i)) collectDonors(child, gaps[i].lead, gaps[i + 1].trail, ctx.removed, ctx);
    if (used.has(-1) && child.type === 'object' && child.children.length === 1) {
      const key = stable(getNodeValue(child.children[0].children[1]));
      if (!twins.has(key)) twins.set(key, child);
    }
  });
  const scope = { ...ctx, twins },
    entries = values.map((value, j) =>
      matches[j] >= 0 ? { cell: matches[j], core: rewrite(children[matches[j]], value, scope) } : { value },
    );
  return assemble(node, entries, scope, gaps);
}
function rewriteObject(node, value, ctx) {
  const { text } = ctx,
    properties = node.children,
    names = properties.map(property => property.children[0].value),
    effective = new Map(names.map((name, i) => [name, i])),
    removed = [...new Set(names)]
      .filter(name => !Object.hasOwn(value, name))
      .map(name => effective.get(name)),
    renamed = new Map(),
    added = new Set(Object.keys(value).filter(name => !effective.has(name)));
  // Trocar só a chave (herança qualificada, cópia renomeada) mantém o texto do valor.
  for (const name of added) {
    const wanted = stable(value[name]),
      found =
        removed.find(i => !renamed.has(i) && names[i].split('@')[0] === name.split('@')[0]) ??
        removed.find(
          i =>
            !renamed.has(i) &&
            !isScalar(value[name]) &&
            stable(getNodeValue(properties[i].children[1])) === wanted,
        );
    if (found === undefined) continue;
    renamed.set(found, name);
    added.delete(name);
  }
  const entries = [];
  properties.forEach((property, i) => {
    const name = renamed.get(i) ?? names[i];
    if (!Object.hasOwn(value, name)) return;
    const [key, child] = property.children;
    // Em chave repetida vale a última ocorrência. As anteriores ficam como estão.
    if (effective.get(names[i]) !== i) {
      entries.push({ cell: i, core: text.slice(property.offset, property.offset + property.length) });
      return;
    }
    const label =
      name === names[i]
        ? text.slice(property.offset, child.offset)
        : JSON.stringify(name) + text.slice(key.offset + key.length, child.offset);
    entries.push({ cell: i, core: label + rewrite(child, value[name], ctx) });
  });
  for (const name of added) entries.push({ property: name, value: value[name] });
  const first = properties[0],
    colon =
      first && text.slice(first.children[0].offset + first.children[0].length, first.children[1].offset),
    propertyTwins = new Map();
  for (const property of added.size ? properties : []) {
    const child = property.children[1];
    if (child.type === 'object' || child.type === 'array') {
      const key = stable(getNodeValue(child));
      if (!propertyTwins.has(key)) propertyTwins.set(key, child);
    }
  }
  return assemble(
    node,
    entries,
    {
      ...ctx,
      propertyTwins,
      colon: colon && /^\s*:\s*$/.test(colon) ? colon : ctx.compact ? ':' : ': ',
    },
    readGaps(node, ctx),
  );
}
function rewrite(node, value, ctx) {
  if (same(getNodeValue(node), value)) return ctx.text.slice(node.offset, node.offset + node.length);
  if (node.type === 'object' && isObject(value)) return rewriteObject(node, value, ctx);
  if (node.type === 'array' && Array.isArray(value)) return rewriteArray(node, value, ctx);
  return serialize(value, lineIndent(ctx.text, node.offset), ctx);
}
// Item que muda de lista leva o próprio texto. A primeira passada descobre o que
// saiu de cada lista; a segunda já encontra esse texto ao escrever o item no destino.
function rewriteWithMoves(node, value, ctx) {
  const removed = new Map(),
    first = rewrite(node, value, { ...ctx, removed });
  return removed.size ? rewrite(node, value, { ...ctx, donors: removed }) : first;
}
function childAt(node, segment) {
  if (node.type === 'object' && typeof segment === 'string') {
    // Em chave repetida vale a última ocorrência, como no parse.
    for (let i = node.children.length - 1; i >= 0; i--)
      if (node.children[i].children[0].value === segment) return node.children[i].children[1];
    return undefined;
  }
  if (node.type === 'array' && typeof segment === 'number') return node.children[segment];
  return undefined;
}
function replaceNode(text, node, next, expected) {
  // Tudo fora do nó fica idêntico, então basta conferir o trecho reescrito.
  const errors = [],
    written = parse(next, errors, parseOptions);
  if (errors.length || !same(written, expected))
    throw Error('A edição não pôde ser gravada sem alterar outras partes do arquivo. Nada foi gravado.');
  return text.slice(0, node.offset) + next + text.slice(node.offset + node.length);
}
function insertInto(text, node, segment, value, ctx) {
  const list = getNodeValue(node),
    index = segment < 0 || segment > list.length ? list.length : segment,
    next = [...list.slice(0, index), value, ...list.slice(index)],
    links = next.map((_, i) => (i < index ? i : i === index ? -1 : i - 1));
  return replaceNode(text, node, rewriteArray(node, next, ctx, links), next);
}
function removeFrom(text, parent, segment, ctx) {
  if (parent.type === 'array') {
    const list = getNodeValue(parent),
      next = list.filter((_, i) => i !== segment),
      links = next.map((_, i) => (i < segment ? i : i + 1));
    return replaceNode(text, parent, rewriteArray(parent, next, ctx, links), next);
  }
  const next = { ...getNodeValue(parent) };
  delete next[segment];
  return replaceNode(text, parent, rewriteObject(parent, next, ctx), next);
}
// Mesmo contrato do modify do jsonc-parser: `value` undefined remove, caminho
// inexistente é criado e `isArrayInsertion` insere em vez de substituir.
export function patchJsonText(text, path, value, { isArrayInsertion = false } = {}) {
  const encoded = JSON.stringify(value),
    wanted = encoded === undefined ? undefined : JSON.parse(encoded),
    // BOM conta como espaço na leitura, sem deslocar nenhum offset.
    source = text.replace(/^\uFEFF/, ' '),
    root = parseTree(source, [], parseOptions);
  if (!root) {
    if (wanted === undefined) return text;
    return JSON.stringify(
      path.reduceRight((inner, part) => (typeof part === 'string' ? { [part]: inner } : [inner]), wanted),
    );
  }
  const depth = isArrayInsertion ? path.length - 1 : path.length;
  let node = root,
    parent = null,
    index = 0;
  for (; index < depth; index++) {
    const next = childAt(node, path[index]);
    if (!next) break;
    parent = node;
    node = next;
  }
  const ctx = contextFor(source, root, node.offset);
  if (index === path.length) {
    if (wanted !== undefined) return replaceNode(text, node, rewriteWithMoves(node, wanted, ctx), wanted);
    if (!parent) throw Error('O documento inteiro não pode ser removido.');
    return removeFrom(text, parent, path.at(-1), ctx);
  }
  if (wanted === undefined) return text;
  const segment = path[index];
  let payload = wanted;
  for (let i = path.length - 1; i > index; i--)
    payload = typeof path[i] === 'string' ? { [path[i]]: payload } : [payload];
  if (node.type === 'array' && typeof segment === 'number')
    return insertInto(text, node, segment, payload, ctx);
  if (node.type === 'object' && typeof segment === 'string') {
    const next = { ...getNodeValue(node), [segment]: payload };
    return replaceNode(text, node, rewriteObject(node, next, ctx), next);
  }
  throw Error('O caminho ' + path.join(' / ') + ' não existe neste arquivo.');
}
