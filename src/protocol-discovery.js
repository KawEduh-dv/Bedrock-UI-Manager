import { parse } from 'acorn';
// Static inspection only: importing a pack script, eval and Function are never used.
export function scriptTextProducers(text) {
  const ast = parse(text, {
      ecmaVersion: 'latest',
      sourceType: 'module',
      locations: true,
      allowHashBang: true,
    }),
    records = [],
    unknown = { dynamic: true };
  let expansions = 0;
  const declarationCounts = new Map(),
    writes = new Map(),
    globals = new Set();
  const countName = name => declarationCounts.set(name, (declarationCounts.get(name) || 0) + 1);
  for (const statement of ast.body)
    if (statement.type === 'VariableDeclaration' && statement.kind === 'var')
      for (const declaration of statement.declarations)
        if (declaration.id.type === 'Identifier') globals.add(declaration.id.name);
  function write(name, node, operation = '=') {
    if (!globals.has(name)) return;
    if (!writes.has(name)) writes.set(name, []);
    writes
      .get(name)
      .push(
        operation === '=' &&
          node?.type === 'Literal' &&
          ['string', 'number', 'boolean'].includes(typeof node.value)
          ? { value: node.value, offset: node.start, line: node.loc.start.line }
          : null,
      );
  }
  function inspect(node, depth = 0) {
    if (!node?.type || depth > 512) return;
    if (node.type === 'VariableDeclarator') {
      for (const name of patternNames(node.id)) countName(name);
      if (node.id.type === 'Identifier' && node.init) write(node.id.name, node.init);
    }
    if (/Function/.test(node.type) || node.type === 'ArrowFunctionExpression')
      for (const parameter of node.params || []) for (const name of patternNames(parameter)) countName(name);
    if (['FunctionDeclaration', 'ClassDeclaration'].includes(node.type) && node.id) countName(node.id.name);
    if (node.type === 'CatchClause') for (const name of patternNames(node.param)) countName(name);
    if (node.type === 'AssignmentExpression')
      for (const name of patternNames(node.left)) write(name, node.right, node.operator);
    if (node.type === 'UpdateExpression' && node.argument.type === 'Identifier')
      write(node.argument.name, null, 'update');
    for (const child of Object.values(node))
      if (Array.isArray(child)) for (const item of child) inspect(item, depth + 1);
      else if (child?.type) inspect(child, depth + 1);
  }
  inspect(ast);
  const assigned = new Map();
  for (const [name, values] of writes)
    if (
      declarationCounts.get(name) === 1 &&
      values.length &&
      values.every(value => value && value.value === values[0].value)
    )
      assigned.set(name, values[0]);
  const literal = value => ({ parts: [{ text: String(value) }], value, exact: true });
  const dynamic = node => ({
    parts: [{ expression: text.slice(node?.start || 0, Math.min(node?.end || 0, (node?.start || 0) + 160)) }],
    exact: false,
  });
  const join = values => ({
    parts: values.flatMap(v => v.parts),
    exact: values.every(v => v.exact),
    ...(values.every(v => v.exact) ? { value: values.map(v => v.value).join('') } : {}),
  });
  function resolve(node, env, seen = new Set()) {
    if (!node) return { parts: [], exact: false };
    if (node.type === 'Literal' && ['string', 'number', 'boolean'].includes(typeof node.value))
      return literal(node.value);
    if (node.type === 'Identifier') {
      const entry = env.get(node.name);
      if (!entry || entry === unknown || seen.has(entry)) {
        const candidate = assigned.get(node.name);
        return candidate
          ? {
              parts: [
                {
                  text: String(candidate.value),
                  assignedLiteral: { symbol: node.name, offset: candidate.offset, line: candidate.line },
                  confidence: 'candidate; initialization/control flow not executed',
                },
              ],
              exact: false,
            }
          : dynamic(node);
      }
      return resolve(entry.node, entry.env, new Set([...seen, entry]));
    }
    if (node.type === 'TemplateLiteral')
      return join(
        node.quasis.flatMap((part, i) => [
          literal(part.value.cooked ?? part.value.raw),
          ...(node.expressions[i] ? [resolve(node.expressions[i], env, seen)] : []),
        ]),
      );
    if (node.type === 'BinaryExpression' && node.operator === '+') {
      const a = resolve(node.left, env, seen),
        b = resolve(node.right, env, seen);
      if (a.exact && b.exact) return literal(a.value + b.value);
      return join([a, b]);
    }
    return dynamic(node);
  }
  const channels = Object.freeze({
    setActionBar: 'actionbar',
    setTitle: 'title',
    updateSubtitle: 'subtitle',
  });
  const directDelivery = new WeakMap();
  function delivers(node) {
    if (!node?.type) return false;
    if (directDelivery.has(node)) return directDelivery.get(node);
    let found =
      node.type === 'CallExpression' &&
      node.callee.type === 'MemberExpression' &&
      !node.callee.computed &&
      Object.hasOwn(channels, node.callee.property.name);
    for (const child of Object.values(node))
      if (!found) {
        if (Array.isArray(child)) found = child.some(delivers);
        else if (child?.type) found = delivers(child);
      }
    directDelivery.set(node, found);
    return found;
  }
  function patternNames(pattern) {
    if (!pattern) return [];
    if (pattern.type === 'Identifier') return [pattern.name];
    if (pattern.type === 'AssignmentPattern') return patternNames(pattern.left);
    if (pattern.type === 'RestElement') return patternNames(pattern.argument);
    if (pattern.type === 'ObjectPattern')
      return pattern.properties.flatMap(p => patternNames(p.value || p.argument));
    if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(patternNames);
    return [];
  }
  function add(channel, node, arg, env, method, via) {
    const value = resolve(arg, env),
      record = {
        channel,
        method,
        line: node.loc.start.line,
        column: node.loc.start.column,
        offset: node.start,
        argument: text.slice(
          arg?.start || node.start,
          Math.min(arg?.end || node.end, (arg?.start || node.start) + 320),
        ),
        parts: value.parts,
        exact: value.exact,
        ...(via.length ? { via } : {}),
      };
    if (value.exact) record.message = String(value.value);
    else record.interpretation = 'Formato detectado, significado ainda não determinado.';
    records.push(record);
  }
  function visit(node, env, depth = 0, via = [], active = new Set()) {
    if (!node?.type || depth > 512) return;
    if (['Program', 'BlockStatement'].includes(node.type)) {
      const outer = env;
      env = new Map(outer);
      for (const statement of node.body || []) {
        if (statement.type === 'VariableDeclaration')
          for (const declaration of statement.declarations) {
            for (const name of patternNames(declaration.id)) env.set(name, unknown);
            if (declaration.id.type === 'Identifier' && statement.kind === 'const')
              env.set(declaration.id.name, { node: declaration.init, env });
          }
        if (statement.type === 'FunctionDeclaration' && statement.id)
          env.set(statement.id.name, { node: statement, env });
      }
    } else if (/Function/.test(node.type) || node.type === 'ArrowFunctionExpression') {
      env = new Map(env);
      for (const parameter of node.params || [])
        for (const name of patternNames(parameter)) env.set(name, unknown);
    }
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression') {
      const member = node.callee,
        method = member.computed
          ? member.property.type === 'Literal'
            ? member.property.value
            : null
          : member.property.name,
        channel = Object.hasOwn(channels, method) ? channels[method] : null;
      if (channel) add(channel, node, node.arguments[0], env, method, via);
      if (['runCommand', 'runCommandAsync'].includes(method)) {
        const argument = resolve(node.arguments[0], env);
        if (argument.exact) {
          const command = String(argument.value),
            match = command.match(/\b(title|titleraw)\s+(.+?)\s+(title|subtitle|actionbar)\s+([\s\S]*)$/);
          if (match) {
            let message = match[4];
            if (match[1] === 'titleraw') {
              try {
                const raw = JSON.parse(message);
                message = raw.rawtext?.every(part => typeof part.text === 'string')
                  ? raw.rawtext.map(part => part.text).join('')
                  : null;
              } catch {
                message = null;
              }
            }
            records.push({
              channel: match[3],
              method: match[1],
              line: node.loc.start.line,
              column: node.loc.start.column,
              offset: node.start,
              argument: command.slice(0, 320),
              exact: message !== null,
              ...(message !== null
                ? { message, parts: [{ text: message }] }
                : { parts: [], interpretation: 'RawMessage depende de tradução/score/selector.' }),
            });
          }
        } else
          records.push({
            channel: 'command-unknown',
            method,
            line: node.loc.start.line,
            column: node.loc.start.column,
            offset: node.start,
            parts: argument.parts,
            exact: false,
            interpretation: 'Comando dinâmico; canal não determinado sem dados de runtime.',
          });
      }
    }
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'Identifier' &&
      via.length < 2 &&
      expansions < 4096
    ) {
      const entry = env.get(node.callee.name),
        fn = entry?.node;
      if (
        fn &&
        ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(fn.type) &&
        !active.has(fn) &&
        delivers(fn.body)
      ) {
        const callEnv = new Map(entry.env);
        for (const [index, parameter] of fn.params.entries()) {
          for (const name of patternNames(parameter)) callEnv.set(name, unknown);
          if (parameter.type === 'Identifier')
            callEnv.set(parameter.name, { node: node.arguments[index], env });
        }
        expansions++;
        visit(
          fn.body,
          callEnv,
          depth + 1,
          [...via, { function: node.callee.name, offset: node.start, line: node.loc.start.line }],
          new Set([...active, fn]),
        );
      }
    }
    for (const [key, child] of Object.entries(node))
      if (!['loc', 'start', 'end'].includes(key)) {
        if (Array.isArray(child)) for (const value of child) visit(value, env, depth + 1, via, active);
        else if (child?.type) visit(child, env, depth + 1, via, active);
      }
  }
  visit(ast, new Map());
  return records;
}
