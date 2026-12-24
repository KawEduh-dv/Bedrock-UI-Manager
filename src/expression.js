const tokenCache = new Map();
// JSON UI string precision is a UTF-8 byte budget, not JS UTF-16 length.
// Keep only complete code points when a budget ends inside an encoded glyph.
function utf8Prefix(text, limit) {
  let bytes = 0,
    end = 0;
  for (const glyph of text) {
    const point = glyph.codePointAt(0),
      width = point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    if (bytes + width > limit) break;
    bytes += width;
    end += glyph.length;
  }
  return text.slice(0, end);
}

const expressionToken =
  /\s*(\$[\w.]+|#[\w.]+|(?:§[0-9a-fk-or])+|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\d+(?:\.\d+)?|!=|<=|>=|==|[()+*/=<>!\-]|\b(?:and|or|not|true|false)\b(?![\w.])|[A-Za-z_][\w.]*|\+)/gy;
// Native expressions use bare words as string operands, e.g. ($button_state = hover)
// and ('#' + $panel_prefix + _size) in storage_management.json.
const bareWord = /^[A-Za-z_][\w.]*$/;
const isNumericText = text => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number.isFinite(Number(text));
// A preview capability diagnostic, not a claim about the native game's grammar.
export function expressionLexicalIssue(expression) {
  if (typeof expression !== 'string' || !expression.startsWith('(')) return null;
  let cursor = 0;
  while (cursor < expression.length) {
    expressionToken.lastIndex = cursor;
    const match = expressionToken.exec(expression);
    if (!match) {
      const rest = expression.slice(cursor),
        spaces = rest.match(/^\s*/)[0].length;
      if (spaces === rest.length) return null;
      return { offset: cursor + spaces, token: rest.slice(spaces, spaces + 24) };
    }
    cursor = expressionToken.lastIndex;
  }
  return null;
}
// A small parser for static JSON UI expressions. Never executes imported code.
export function evaluate(expression, vars = {}, seen = new Set()) {
  if (Array.isArray(expression)) return expression.map(v => evaluate(v, vars, seen));
  if (typeof expression !== 'string') return expression;
  if (/^[\$#][\w.]+$/.test(expression)) {
    if (seen.has(expression) || !(expression in vars)) return expression;
    return evaluate(vars[expression], vars, new Set([...seen, expression]));
  }
  if (!expression.startsWith('(')) return expression;
  const text = expression,
    cached = tokenCache.get(expression),
    tokens = cached || [];
  let cursor = cached ? text.length : 0;
  const re = expressionToken;
  while (cursor < text.length) {
    re.lastIndex = cursor;
    const m = re.exec(text);
    if (!m) return expression;
    tokens.push(m[1]);
    cursor = re.lastIndex;
  }
  if (!cached) {
    if (tokenCache.size >= 2048) tokenCache.delete(tokenCache.keys().next().value);
    tokenCache.set(expression, tokens);
  }
  let index = 0;
  const unresolved = Symbol('unresolved');
  const prec = {
    or: 1,
    and: 2,
    '=': 3,
    '==': 3,
    '!=': 3,
    '<': 4,
    '>': 4,
    '<=': 4,
    '>=': 4,
    '+': 5,
    '-': 5,
    '*': 6,
    '/': 6,
  };
  // True when the value binary() just returned is the text left over from a
  // string subtraction. The wiki's (#count - 'Count:' + 0) "gets the int value",
  // while ('75' + 0) stays text concatenation (type-conversion page).
  let subtractedText = false;
  function atom() {
    const t = tokens[index++];
    if (t === '(') {
      const v = binary(0);
      if (tokens[index++] !== ')') throw Error();
      return v;
    }
    subtractedText = false;
    if (t === 'not' || t === '!') {
      const v = atom();
      return v === unresolved ? unresolved : !v;
    }
    if (t === '-') {
      const v = atom();
      return v === unresolved ? unresolved : -Number(v);
    }
    if (t === 'true' || t === 'false') return t === 'true';
    // Minecraft formatting codes can appear as unquoted string operands in real UI expressions.
    if (t?.startsWith('§')) return t;
    if (t?.startsWith('$')) {
      const v = evaluate(t, vars, seen);
      return v === t || (typeof v === 'string' && /^[#$]/.test(v)) ? unresolved : v;
    }
    if (t?.startsWith('#')) {
      const v = evaluate(t, vars, seen);
      return v === t ? unresolved : v;
    }
    if (/^['"]/.test(t || '')) return t.slice(1, -1).replace(/\\(['"\\])/g, '$1');
    if (/^\d/.test(t || '')) return Number(t);
    if (t !== 'and' && t !== 'or' && bareWord.test(t || '')) return t;
    throw Error();
  }
  function binary(min) {
    let left = atom(),
      leftSubtracted = subtractedText && typeof left === 'string';
    while (prec[tokens[index]] >= min) {
      const op = tokens[index++],
        right = binary(prec[op] + 1),
        wasSubtracted = leftSubtracted;
      leftSubtracted = false;
      if (op === 'and' && (left === false || right === false)) {
        left = false;
        continue;
      }
      if (op === 'or' && (left === true || right === true)) {
        left = true;
        continue;
      }
      if (left === unresolved || right === unresolved) {
        left = unresolved;
        continue;
      }
      // Bedrock's documented numeric conversion idiom is order-sensitive:
      // (0 + #numeric_text) converts, while ('caption' + #integer) formats.
      // JavaScript would concatenate both and render e.g. "075" instead of 75.
      if (op === '+' && left === 0 && typeof right === 'string') {
        const numeric = right.trim();
        left = isNumericText(numeric) ? Number(numeric) : unresolved;
        continue;
      }
      // (#count - 'Count:' + 0): numeric leftover adds as a number, and an empty
      // leftover counts as 0 ("+ 0 sets a default value of 0 if the string is empty").
      if (op === '+' && wasSubtracted && typeof right === 'number') {
        const numeric = left.trim();
        if (numeric === '' || isNumericText(numeric)) {
          left = Number(numeric) + right;
          continue;
        }
      }
      // Native UI does not directly concatenate a fractional value into text.
      // Keep the expression unresolved rather than displaying a JS-only result.
      if (op === '+' && typeof left === 'string' && typeof right === 'number' && !Number.isInteger(right)) {
        left = unresolved;
        continue;
      }
      if (op === '-' && typeof left === 'string' && typeof right === 'string') {
        left = left.replace(right, '');
        leftSubtracted = true;
        continue;
      }
      if (op === '*' && typeof left === 'string' && typeof right === 'string') {
        const format = left.match(/^%\.(\d+)s$/);
        if (format) {
          left = utf8Prefix(right, Math.min(100000, Number(format[1])));
          continue;
        }
        left = unresolved;
        continue;
      }
      left =
        op === '+'
          ? left + right
          : op === '-'
            ? left - right
            : op === '*'
              ? left * right
              : op === '/'
                ? left / right
                : op === 'and'
                  ? !!left && !!right
                  : op === 'or'
                    ? !!left || !!right
                    : op === '!='
                      ? left !== right
                      : op === '=' || op === '=='
                        ? left === right
                        : op === '<'
                          ? left < right
                          : op === '>'
                            ? left > right
                            : op === '<='
                              ? left <= right
                              : left >= right;
    }
    subtractedText = leftSubtracted;
    return left;
  }
  try {
    const value = binary(0);
    return index === tokens.length &&
      value !== unresolved &&
      !(typeof value === 'number' && !Number.isFinite(value))
      ? value
      : expression;
  } catch {
    return expression;
  }
}
// Names whose binding in a scope came from "$name|default". A default declared
// closer to the element replaces an inherited default, never an explicit value
// (settings_common redeclares $label_offset|default inside option_generic_core).
const defaultNames = new WeakMap();
function bindingIsDefault(vars, name) {
  for (let owner = vars; owner; owner = Object.getPrototypeOf(owner))
    if (Object.prototype.hasOwnProperty.call(owner, name)) return defaultNames.get(owner)?.has(name) === true;
  return false;
}
/**
 * Lista os ramos de `variables` de um controle. A wiki escreve a lista de condições e também
 * uma condição só, como objeto; os dois viram lista aqui, para a prévia e os painéis lerem igual.
 *
 * Exemplo: `variableBranches([{ requires: '$a', $t: 'x' }])` devolve a mesma lista.
 * Exemplo: `variableBranches({ requires: '$a', $t: 'x' })` devolve `[{ requires: '$a', $t: 'x' }]`.
 *
 * Aviso: o objeto devolvido no caso de condição única é o próprio valor, não uma cópia; quem
 * grava deve usar `withVariableBranch` para manter a forma escrita no arquivo.
 */
export function variableBranches(variables) {
  if (Array.isArray(variables)) return variables;
  return variables && typeof variables === 'object' ? [variables] : [];
}
/**
 * Devolve uma cópia de `variables` com um valor trocado no ramo `index`, mantendo a forma
 * escrita: lista continua lista e objeto único continua objeto.
 *
 * Exemplo: `withVariableBranch([{ $t: 'a' }], 0, '$t', 'b')` devolve `[{ $t: 'b' }]`.
 * Exemplo: `withVariableBranch({ $t: 'a' }, 0, '$t', 'b')` devolve `{ $t: 'b' }`.
 *
 * Aviso: índice fora dos ramos lança erro, para não criar ramo novo sem querer.
 */
export function withVariableBranch(variables, index, parameter, value) {
  const copy = structuredClone(variables),
    branch = variableBranches(copy)[index];
  if (!branch || typeof branch !== 'object') throw Error('Condição de variables não encontrada.');
  branch[parameter] = value;
  return copy;
}
export function scope(inherited, values) {
  const vars = Object.create(inherited || null),
    defaults = new Set();
  for (const [key, value] of Object.entries(values))
    if (key.startsWith('$') && key.includes('|')) {
      const name = key.split('|')[0];
      if (!(name in vars) || defaults.has(name) || bindingIsDefault(inherited, name)) {
        vars[name] = value;
        defaults.add(name);
      }
    }
  for (const [key, value] of Object.entries(values))
    if (key.startsWith('$') && !key.includes('|')) {
      // Native templates forward parameters with "$name": "$name". Keep the
      // value from the enclosing scope instead of introducing a self-cycle.
      if (value === key && key in vars) {
        if (!defaults.has(key) && bindingIsDefault(inherited, key)) defaults.add(key);
        continue;
      }
      vars[key] = value;
      defaults.delete(key);
    }
  // The wiki also writes a single condition as one object instead of a list.
  const branches = variableBranches(values.variables);
  for (const branch of branches) {
    if (branch && (branch.requires === undefined || evaluate(branch.requires, vars) === true))
      for (const [key, value] of Object.entries(branch))
        if (key.startsWith('$')) {
          vars[key] = value;
          defaults.delete(key);
        }
  }
  if (defaults.size) defaultNames.set(vars, defaults);
  return vars;
}
export function identifier(value, vars, seen = new Set()) {
  if (typeof value === 'string' && /^\$[\w.]+$/.test(value) && value in vars && !seen.has(value))
    return identifier(vars[value], vars, new Set([...seen, value]));
  return typeof value === 'string' && value.startsWith('(') ? evaluate(value, vars) : value;
}
