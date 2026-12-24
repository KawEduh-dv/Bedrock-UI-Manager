(() => {
  const FORM_TYPES = new Map([
    ['ActionFormData', 'Ação'], ['ModalFormData', 'Modal'], ['MessageFormData', 'Mensagem'],
  ]);
  const INPUT_METHODS = new Set(['dropdown', 'slider', 'textField', 'toggle', 'label', 'divider']);
  const textValue = (node, source) => {
    if (!node) return '';
    if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : String(node.value);
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis.map(q => q.value.cooked || '').join('');
    return source.slice(node.start, node.end).slice(0, 96);
  };
  const memberName = node => node?.type === 'MemberExpression' ? (node.computed ? textValue(node.property, '') : node.property?.name) : '';
  const calledName = node => node?.type === 'CallExpression' ? (node.callee.type === 'Identifier' ? node.callee.name : memberName(node.callee)) : '';
  const children = node => Object.values(node || {}).flatMap(value => {
    if (Array.isArray(value)) return value.filter(x => x && typeof x.type === 'string');
    return value && typeof value.type === 'string' ? [value] : [];
  });
  const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
  const SCOPE_TYPES = new Set([
    'Program', ...FUNCTION_TYPES, 'BlockStatement', 'CatchClause',
    'ForStatement', 'ForInStatement', 'ForOfStatement', 'SwitchStatement', 'ClassExpression', 'ClassDeclaration',
  ]);
  const FORM_BUILDERS = new Set(['title', 'body', 'button', 'button1', 'button2', ...INPUT_METHODS]);

  function parseFile(file, source) {
    const ast = window.acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true});
    const parents = new WeakMap(), owners = new WeakMap(), scopes = new WeakMap(), nodes = [];
    const functions = new Map(), bindings = new WeakMap();
    function visit(node, parent, owner, scope) {
      parents.set(node, parent);
      if (FUNCTION_TYPES.has(node.type)) {
        owner = node;
        functions.set(node, {calls: [], decisions: [], forms: new Set()});
      }
      if (SCOPE_TYPES.has(node.type)) scope = node;
      owners.set(node, owner);
      scopes.set(node, scope);
      nodes.push(node);
      for (const child of children(node)) visit(child, node, owner, scope);
    }
    visit(ast, null, null, ast);

    function bindingFor(name, scope, create = false) {
      if (create) {
        if (!bindings.has(scope)) bindings.set(scope, new Map());
        const declarations = bindings.get(scope);
        if (!declarations.has(name)) declarations.set(name, []);
        return declarations.get(name);
      }
      while (scope) {
        const declaration = bindings.get(scope)?.get(name);
        if (declaration) return declaration;
        scope = scopes.get(parents.get(scope));
      }
      return null;
    }

    const parameterValues = new WeakMap();
    function addPattern(pattern, scope, value, at, site, projection = false) {
      if (!pattern) return;
      if (pattern.type === 'Identifier') {
        const record = {value, at, site};
        bindingFor(pattern.name, scope, true).push(record);
        if (value?.type === 'ParameterValue' && !projection) parameterValues.set(pattern, value);
      } else if (pattern.type === 'ObjectPattern') {
        for (const item of pattern.properties) {
          const propertyValue = value && item.type === 'Property' && (!item.computed || item.key.type === 'Literal')
            ? {type: 'MemberExpression', object: value, property: item.key, computed: item.computed || item.key.type === 'Literal'}
            : null;
          addPattern(item.value || item.argument, scope, propertyValue, at, site, true);
        }
      } else if (pattern.type === 'ArrayPattern') {
        for (const element of pattern.elements) addPattern(element, scope, null, at, site, true);
      } else if (pattern.type === 'AssignmentPattern' || pattern.type === 'RestElement') {
        addPattern(pattern.left || pattern.argument, scope, null, at, site, true);
      }
    }

    for (const node of nodes) {
      if (node.type === 'VariableDeclarator') {
        const kind = parents.get(node).kind;
        const scope = kind === 'var' ? owners.get(node) || ast : scopes.get(node);
        if (kind === 'var' && !node.init && node.id.type === 'Identifier') bindingFor(node.id.name, scope, true);
        else addPattern(node.id, scope, node.init, node.end, node);
      } else if (FUNCTION_TYPES.has(node.type)) {
        if (node.type === 'FunctionDeclaration') addPattern(node.id, scopes.get(parents.get(node)), node, -Infinity, node);
        if (node.id) addPattern(node.id, node, node, -Infinity, node);
        node.params.forEach(pattern => {
          const value = {type: 'ParameterValue'};
          parameterValues.set(pattern, value);
          addPattern(pattern, node, value, -Infinity, node);
        });
      } else if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
        if (node.type === 'ClassDeclaration') addPattern(node.id, scopes.get(parents.get(node)), node, node.end, node);
        addPattern(node.id, node, node, -Infinity, node);
      } else if (node.type === 'CatchClause') {
        addPattern(node.param, node, null, -Infinity, node);
      } else if (node.type === 'ImportDeclaration') {
        for (const specifier of node.specifiers) {
          const name = specifier.imported?.name ?? specifier.imported?.value;
          const imported = specifier.type === 'ImportNamespaceSpecifier' ? null : name ?? 'default';
          addPattern(specifier.local, ast, {type: 'ImportedBinding', module: node.source.value, imported}, -Infinity, node);
        }
      }
    }
    for (const node of nodes) {
      if (node.type !== 'AssignmentExpression' || node.left.type !== 'Identifier') continue;
      bindingFor(node.left.name, scopes.get(node))?.push({
        value: node.operator === '=' ? node.right : null, at: node.end, site: node,
      });
    }

    function conditionalBranch(site, parent) {
      if (parent.type === 'IfStatement' || parent.type === 'ConditionalExpression') {
        return site === parent.consequent || site === parent.alternate;
      }
      if (parent.type === 'LogicalExpression') return site === parent.right;
      return parent.type === 'SwitchCase' || parent.type === 'CatchClause' ||
        (/^(?:For|While|DoWhile)/.test(parent.type) && site === parent.body) ||
        (parent.type === 'TryStatement' && site !== parent.finalizer);
    }

    function withinOwner(node, owner) {
      for (let current = owners.get(node); current; current = owners.get(parents.get(current))) {
        if (current === owner) return true;
      }
      return owner === null;
    }

    function writeAt(identifier) {
      const scope = scopes.get(identifier);
      const writes = bindingFor(identifier.name, scope);
      let latest = null;
      for (const write of writes || []) {
        if (write.at <= identifier.start && (!latest || write.at >= latest.at) &&
            (write.site.type !== 'AssignmentExpression' || withinOwner(identifier, owners.get(write.site)))) latest = write;
      }
      if (latest?.site.type === 'AssignmentExpression') {
        for (let child = latest.site, parent; (parent = parents.get(child)); child = parent) {
          if (conditionalBranch(child, parent) && !(identifier.start >= child.start && identifier.end <= child.end)) return {writes, record: null};
        }
      }
      return {writes, record: latest};
    }

    function staticValue(expression, seen = new Set()) {
      if (expression?.type === 'ChainExpression') return staticValue(expression.expression, seen);
      if (expression?.type !== 'Identifier') return expression;
      const {writes, record} = writeAt(expression);
      if (seen.has(record)) return null;
      if (!record) return writes ? null : expression;
      seen.add(record);
      return staticValue(record.value, seen);
    }

    // Resolve only syntax whose value is provable without executing addon code.
    // Calls that depend on player/world state remain explicitly unknown.
    function constantValue(expression, seen = new Set(), depth = 0, environment = new Map()) {
      if (!expression || depth > 24) return {known: false};
      if (expression.type === 'ChainExpression') return constantValue(expression.expression, seen, depth + 1, environment);
      if (expression.type === 'Identifier') {
        if (environment.has(expression.name)) return environment.get(expression.name);
        const {writes, record} = writeAt(expression);
        if (!record || seen.has(record)) return {known: false};
        const next = new Set(seen);
        next.add(record);
        return constantValue(record.value, next, depth + 1, environment);
      }
      if (expression.type === 'Literal') return {known: true, value: expression.value};
      if (expression.type === 'TemplateLiteral') {
        let value = '';
        for (let i = 0; i < expression.quasis.length; i++) {
          value += expression.quasis[i].value.cooked ?? expression.quasis[i].value.raw;
          if (i < expression.expressions.length) {
            const part = constantValue(expression.expressions[i], seen, depth + 1, environment);
            if (!part.known || (part.value !== null && !['string', 'number', 'boolean'].includes(typeof part.value))) return {known: false};
            value += String(part.value ?? '');
          }
        }
        return {known: true, value};
      }
      if (expression.type === 'BinaryExpression' && expression.operator === '+') {
        const left = constantValue(expression.left, seen, depth + 1, environment), right = constantValue(expression.right, seen, depth + 1, environment);
        if (!left.known || !right.known) return {known: false};
        if ([left.value, right.value].some(value => value !== null && !['string', 'number', 'boolean'].includes(typeof value))) return {known: false};
        return {known: true, value: left.value + right.value};
      }
      if (expression.type === 'UnaryExpression' && ['!', '+', '-'].includes(expression.operator)) {
        const argument = constantValue(expression.argument, seen, depth + 1, environment);
        if (!argument.known || !['string', 'number', 'boolean'].includes(typeof argument.value)) return {known: false};
        if (expression.operator === '!') return {known: true, value: !argument.value};
        const number = Number(argument.value);
        return Number.isFinite(number) ? {known: true, value: expression.operator === '-' ? -number : number} : {known: false};
      }
      if (expression.type === 'ConditionalExpression') {
        const test = constantValue(expression.test, seen, depth + 1, environment);
        if (test.known) return constantValue(test.value ? expression.consequent : expression.alternate, seen, depth + 1, environment);
        const left = constantValue(expression.consequent, seen, depth + 1, environment);
        const right = constantValue(expression.alternate, seen, depth + 1, environment);
        if (left.known && right.known) {
          try { if (JSON.stringify(left.value) === JSON.stringify(right.value)) return left; } catch { /* Keep unknown. */ }
        }
        return {known: false};
      }
      if (expression.type === 'ArrayExpression' && expression.elements.length <= 512) {
        const items = expression.elements.map(item => item && constantValue(item, seen, depth + 1, environment));
        return items.every(item => !item || item.known)
          ? {known: true, value: items.map(item => item?.value ?? null)} : {known: false};
      }
      if (expression.type === 'ObjectExpression' && expression.properties.length <= 256) {
        const value = Object.create(null);
        for (const property of expression.properties) {
          if (property.type !== 'Property' || property.kind !== 'init' || property.method) return {known: false};
          const key = property.computed ? constantValue(property.key, seen, depth + 1, environment)
            : {known: true, value: property.key.name ?? property.key.value};
          const item = constantValue(property.value, seen, depth + 1, environment);
          if (!key.known || !['string', 'number'].includes(typeof key.value) || !item.known) return {known: false};
          value[String(key.value)] = item.value;
        }
        return {known: true, value};
      }
      if (expression.type === 'MemberExpression') {
        if (!expression.computed && expression.property.name === 'length') {
          const length = staticLength(expression.object);
          if (length != null) return {known: true, value: length};
        }
        const object = constantValue(expression.object, seen, depth + 1, environment);
        const property = expression.computed
          ? constantValue(expression.property, seen, depth + 1, environment)
          : {known: true, value: expression.property.name};
        if (!object.known || !property.known) return {known: false};
        if (property.value === 'length' && (Array.isArray(object.value) || typeof object.value === 'string')) {
          return {known: true, value: object.value.length};
        }
        if (Array.isArray(object.value) && Number.isInteger(Number(property.value))) {
          const value = object.value[Number(property.value)];
          return value === undefined ? {known: false} : {known: true, value};
        }
        return object.value && typeof object.value === 'object' && Object.hasOwn(object.value, property.value)
          ? {known: true, value: object.value[property.value]} : {known: false};
      }
      if (expression.type === 'CallExpression' && expression.callee.type === 'Identifier') {
        const {record} = writeAt(expression.callee);
        const fn = record?.value;
        if (!record || seen.has(record) || !FUNCTION_TYPES.has(fn?.type) || fn.params.length !== expression.arguments.length
            || fn.params.some(parameter => parameter.type !== 'Identifier')) return {known: false};
        const body = fn.body.type === 'BlockStatement' && fn.body.body.length === 1
          && fn.body.body[0].type === 'ReturnStatement' ? fn.body.body[0].argument
          : fn.body.type === 'BlockStatement' ? null : fn.body;
        if (!body) return {known: false};
        const bound = new Map(environment);
        for (let index = 0; index < fn.params.length; index++) {
          const value = constantValue(expression.arguments[index], seen, depth + 1, environment);
          if (!value.known) return {known: false};
          bound.set(fn.params[index].name, value);
        }
        const next = new Set(seen);
        next.add(record);
        return constantValue(body, next, depth + 1, bound);
      }
      return {known: false};
    }

    function partialValue(expression, source, depth = 0, environment = new Map()) {
      if (!expression || depth > 16) return {known: false};
      const resolved = constantValue(expression, new Set(), 0, environment);
      if (resolved.known) return resolved;
      if (expression.type === 'BinaryExpression' && expression.operator === '+') {
        const left = partialValue(expression.left, source, depth + 1, environment);
        const right = partialValue(expression.right, source, depth + 1, environment);
        const printable = value => value.known
          ? (value.value == null ? '' : String(value.value))
          : typeof value.value === 'string' ? value.value : '⟦valor dinâmico⟧';
        return {known: false, value: printable(left) + printable(right)};
      }
      if (expression.type === 'ArrayExpression' && expression.elements.length <= 512) {
        const values = expression.elements.map(item => item ? partialValue(item, source, depth + 1, environment) : {known: true, value: null});
        return values.every(item => item.known)
          ? {known: true, value: values.map(item => item.value)}
          : {known: false, value: values.map(item => item.known ? item.value : (item.value ?? '⟦valor dinâmico⟧'))};
      }
      if (expression.type === 'ObjectExpression' && expression.properties.length <= 256) {
        const value = Object.create(null);
        let exact = true;
        for (const property of expression.properties) {
          if (property.type !== 'Property' || property.kind !== 'init' || property.method) return {known: false};
          const key = property.computed ? constantValue(property.key, new Set(), 0, environment)
            : {known: true, value: property.key.name ?? property.key.value};
          if (!key.known || !['string', 'number'].includes(typeof key.value)) return {known: false};
          const item = partialValue(property.value, source, depth + 1, environment);
          value[String(key.value)] = item.known ? item.value : (item.value ?? '⟦valor dinâmico⟧');
          exact &&= item.known;
        }
        return {known: exact, value};
      }
      return {known: false};
    }

    function staticField(expression, source, environment = new Map()) {
      let resolved = constantValue(expression, new Set(), 0, environment);
      if (resolved.known) {
        try { if (JSON.stringify(resolved.value).length > 16384) resolved = {known: false}; }
        catch { resolved = {known: false}; }
      }
      const partial = resolved.known ? null : partialValue(expression, source, 0, environment);
      return {
        known: resolved.known,
        value: resolved.known ? resolved.value : null,
        ...(partial?.value !== undefined ? {partial: partial.value} : {}),
        expression: resolved.known ? '' : textValue(expression, source).slice(0, 160),
      };
    }

    function staticLength(expression, seen = new Set()) {
      if (!expression || seen.size > 24) return null;
      if (expression.type === 'ChainExpression') return staticLength(expression.expression, seen);
      if (expression.type === 'Identifier') {
        const {writes, record} = writeAt(expression);
        if (!record || seen.has(record)) return null;
        const next = new Set(seen);
        next.add(record);
        return staticLength(record.value, next);
      }
      if (expression.type === 'ArrayExpression') return expression.elements.length <= 512 ? expression.elements.length : null;
      if (expression.type === 'Literal' && typeof expression.value === 'string') return Math.min(expression.value.length, 512);
      if (expression.type === 'MemberExpression' && memberName(expression) === 'length') return staticLength(expression.object, seen);
      return null;
    }

    function repeatInfo(node, formCreationStart) {
      const owner = owners.get(node);
      for (let current = node; current; current = parents.get(current)) {
        if (['ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement'].includes(current.type)) {
          // A loop that also constructs the form creates a new form per iteration;
          // it does not repeat controls inside one displayed form instance.
          if (formCreationStart >= current.start && formCreationStart <= current.end) continue;
          const values = current.type === 'ForOfStatement' ? constantValue(current.right) : {known: false};
          const declaration = current.left?.type === 'VariableDeclaration' ? current.left.declarations[0]?.id : current.left;
          const binding = declaration?.type === 'Identifier' ? declaration.name : null;
          const count = current.type === 'ForOfStatement' ? (Array.isArray(values.value) ? values.value.length : null)
            : current.type === 'ForInStatement' ? staticLength(current.right) : null;
          return {repeated: true, count, values: values.known && Array.isArray(values.value) ? values.value : null, binding};
        }
        if (FUNCTION_TYPES.has(current.type)) {
          const call = parents.get(current);
          if (call?.type === 'CallExpression' && call.arguments.includes(current)
              && ['forEach', 'map', 'flatMap'].includes(memberName(call.callee))) {
            if (formCreationStart >= call.start && formCreationStart <= call.end) continue;
            const values = constantValue(call.callee.object);
            const binding = current.params?.[0]?.type === 'Identifier' ? current.params[0].name : null;
            return {repeated: true, count: Array.isArray(values.value) ? values.value.length : staticLength(call.callee.object),
              values: values.known && Array.isArray(values.value) ? values.value : null, binding};
          }
        }
        if (current === owner) break;
      }
      return {repeated: false, count: 1};
    }

    function displayStatic(value) {
      if (typeof value === 'string') return value;
      if (value == null || typeof value !== 'object') return value == null ? '' : String(value);
      if (typeof value.text === 'string') return value.text;
      if (Array.isArray(value.rawtext)) return value.rawtext.map(displayStatic).join('');
      if (typeof value.translate === 'string') return value.translate;
      return '';
    }

    function importReference(expression) {
      const value = staticValue(expression);
      if (value?.type === 'ImportedBinding') return value;
      if (value?.type !== 'MemberExpression') return null;
      const namespace = staticValue(value.object);
      const imported = memberName(value);
      return namespace?.type === 'ImportedBinding' && namespace.imported === null && imported
        ? {...namespace, imported}
        : null;
    }

    function constructorType(expression) {
      const imported = importReference(expression);
      if (imported?.module === '@minecraft/server-ui') return imported.imported;
      const value = staticValue(expression);
      return value?.type === 'Identifier' ? value.name : null;
    }

    function methodOwner(fn) {
      let current = fn;
      while (current?.type === 'ArrowFunctionExpression') current = owners.get(parents.get(current));
      const parent = parents.get(current);
      if (parent?.value !== current) return null;
      if (parent.type === 'MethodDefinition') return {type: parents.get(parents.get(parent)), static: parent.static};
      if (parent.type === 'Property' && parent.method) return {type: parents.get(parent), static: false};
      return null;
    }

    function localFunction(expression) {
      const value = staticValue(expression);
      if (FUNCTION_TYPES.has(value?.type)) return value;
      if (value?.type !== 'MemberExpression') return null;
      let receiver;
      if (value.object.type === 'ThisExpression') receiver = methodOwner(owners.get(value.object));
      else {
        const object = staticValue(value.object);
        if (object?.type === 'NewExpression') receiver = {type: staticValue(object.callee), static: false};
        else if (object?.type === 'ObjectExpression') receiver = {type: object, static: false};
        else if (object?.type === 'ClassDeclaration' || object?.type === 'ClassExpression') receiver = {type: object, static: true};
      }
      const members = receiver?.type?.properties || receiver?.type?.body?.body;
      if (!members) return null;
      const name = memberName(value);
      const method = members.findLast(item => (!item.computed || item.key?.type === 'Literal') &&
        (item.key?.name ?? item.key?.value) === name && !!item.static === receiver.static);
      return FUNCTION_TYPES.has(method?.value?.type) ? method.value : null;
    }

    function functionLabel(fn) {
      const parent = parents.get(fn);
      if (parent?.type === 'MethodDefinition' || parent?.type === 'Property') return parent.key?.name ?? parent.key?.value ?? fn.type;
      return fn.id?.name || (parent?.type === 'VariableDeclarator' ? parent.id?.name : null) || fn.type;
    }

    const forms = [], formsByCreation = new WeakMap();
    for (const node of nodes) {
      if (node.type !== 'NewExpression') continue;
      const type = constructorType(node.callee);
      const kind = FORM_TYPES.get(type);
      if (!kind) continue;
      let chain = node;
      while (true) {
        const member = parents.get(chain), call = parents.get(member);
        if (member?.object !== chain || call?.callee !== member || call.type !== 'CallExpression' || !FORM_BUILDERS.has(memberName(member))) break;
        chain = call;
      }
      const declaration = parents.get(chain);
      const variable = (declaration?.init === chain ? declaration.id?.name : declaration?.right === chain ? declaration.left?.name : null) || 'inline';
      const owner = owners.get(node);
      const scope = scopes.get(node);
      const prefix = owner ? functionLabel(owner) + '@' + owner.start : 'module';
      const id = file + '#' + prefix + ':' + scope.start + ':' + variable + ':' + node.start;
      const form = {
        id, file, line: source.slice(0, node.start).split('\n').length, creationStart: node.start,
        variable, type, kind, title: '', body: '', controls: [], routes: [], triggers: [],
        staticValues: {title: null, body: null, controls: [], dynamicControlCount: false},
      };
      formsByCreation.set(node, form);
      forms.push(form);
    }

    function resolveForm(expression) {
      const value = staticValue(expression);
      if (value?.type === 'CallExpression' && FORM_BUILDERS.has(memberName(value.callee))) {
        return resolveForm(value.callee.object);
      }
      return formsByCreation.get(value) || null;
    }

    const calls = [], shown = [];
    for (const node of nodes) {
      const record = functions.get(owners.get(node));
      if (node.type === 'IfStatement' || node.type === 'SwitchStatement') record?.decisions.push(node);
      if (node.type !== 'CallExpression') continue;
      calls.push(node);
      record?.calls.push(node);
      const method = memberName(node.callee), form = method ? resolveForm(node.callee.object) : null;
      if (form && method === 'show') {
        record?.forms.add(form);
        shown.push({form, call: node});
      }
    }

    const orderedCalls = calls.filter(call => FORM_BUILDERS.has(memberName(call.callee))).sort((a, b) => a.end - b.end);
    for (const node of orderedCalls) {
      const method = memberName(node.callee), form = resolveForm(node.callee.object);
      if (!form) continue;
      const args = node.arguments, label = textValue(args[0], source);
      const first = staticField(args[0], source);
      if (method === 'title') { form.title = label; form.staticValues.title = first; }
      else if (method === 'body') { form.body = label; form.staticValues.body = first; }
      else if (method === 'button') {
        const repeat = repeatInfo(node, form.creationStart);
          const iterations = repeat.values && repeat.binding
            ? repeat.values.map(value => {
              const environment = new Map([[repeat.binding, {known: true, value}]]);
              return args.map(argument => staticField(argument, source, environment));
            }) : null;
        const control = {
          type: method, args: args.map(argument => staticField(argument, source)),
          repeated: repeat.repeated, repeatCount: repeat.count,
            ...(iterations ? {iterations} : {}),
        };
        form.staticValues.controls.push(control);
        form.staticValues.dynamicControlCount ||= repeat.repeated && repeat.count == null;
        form.controls.push({type: 'button', label: first.known ? displayStatic(first.value) : label,
          image: args[1]?.type === 'Literal' ? textValue(args[1], source) : '', static: control});
      }
      else if (method === 'button1' || method === 'button2') {
        form.controls[Number(method.at(-1)) - 1] = {type: 'button', label};
        form.staticValues.controls[Number(method.at(-1)) - 1] = {type: method, args: args.map(argument => staticField(argument, source)), repeated: false, repeatCount: 1};
      } else {
        const control = {type: method, args: args.map(argument => staticField(argument, source)), repeated: false, repeatCount: 1};
        form.staticValues.controls.push(control);
        form.controls.push({
        type: method, label, defaultValue: textValue(args[1], source),
        options: args[1]?.type === 'ArrayExpression' ? args[1].elements.map(value => textValue(value, source)) : [],
        numbers: args.slice(1).map(value => value?.type === 'Literal' && typeof value.value === 'number' ? value.value : null),
        static: control,
        });
      }
    }

    const exported = new Map();
    const reference = node => localFunction(node) || importReference(node);
    for (const node of ast.body) {
      if (node.type === 'ExportDefaultDeclaration') {
        const target = reference(node.declaration);
        if (target) exported.set('default', target);
      }
      if (node.type !== 'ExportNamedDeclaration') continue;
      const declaration = node.declaration;
      if (declaration?.type === 'FunctionDeclaration') exported.set(declaration.id.name, declaration);
      for (const item of declaration?.declarations || []) {
        const target = reference(item.init);
        if (item.id.type === 'Identifier' && target) exported.set(item.id.name, target);
      }
      for (const item of node.specifiers) {
        const imported = item.local.name ?? item.local.value;
        const target = node.source ? {type: 'ImportedBinding', module: node.source.value, imported} : reference(item.local);
        if (target) exported.set(item.exported.name ?? item.exported.value, target);
      }
    }

    const routes = [], triggers = [];
    function branchCalls(value) {
      const result = [];
      function walk(node) {
        if (FUNCTION_TYPES.has(node.type)) return;
        if (node.type === 'CallExpression') result.push(node);
        for (const child of children(node)) walk(child);
      }
      for (const node of value) walk(node);
      return result;
    }
    for (const {form, call} of shown) {
      const parent = parents.get(call);
      const then = memberName(parent) === 'then' ? parents.get(parent) : null;
      const callback = then?.type === 'CallExpression' && then.callee === parent ? localFunction(then.arguments[0]) : null;
      const awaited = parent?.type === 'AwaitExpression' ? parent : null;
      const response = callback ? parameterValues.get(callback.params[0]) : awaited;
      const record = functions.get(callback || owners.get(call));
      if (!response || !record) continue;
      const isSelection = expression => {
        const value = staticValue(expression);
        return memberName(value) === 'selection' && staticValue(value.object) === response;
      };
      let hasSelection = false;
      function register(index, branch) {
        if (!Number.isInteger(index) || index < 0) return;
        hasSelection = true;
        for (const candidate of branchCalls(branch)) {
          const label = form.controls[index]?.label || 'Opção ' + (index + 1);
          routes.push({form, call: candidate, index, label});
        }
      }
      for (const decision of record.decisions) {
        if (awaited && decision.start < awaited.end) continue;
        if (decision.type === 'SwitchStatement' && isSelection(decision.discriminant)) {
          for (const branch of decision.cases) register(branch.test?.value, branch.consequent);
        }
        const comparison = decision.test;
        if (comparison?.type !== 'BinaryExpression' || !['===', '=='].includes(comparison.operator)) continue;
        if (isSelection(comparison.left)) register(comparison.right.value, [decision.consequent]);
        if (isSelection(comparison.right)) register(comparison.left.value, [decision.consequent]);
      }
      if (callback && !hasSelection) {
        for (const candidate of record.calls) routes.push({form, call: candidate, label: 'Fluxo dependente da resposta'});
      }
    }

    for (const node of calls) {
      const name = calledName(node);
      const event = memberName(node.callee.object);
      const interaction = /playerInteractWith(?:Block|Entity)/i.test(event) && name === 'subscribe';
      if (!interaction && !/^(?:onUse|onInteract|openScreen|openMenu|openForm|registerCustomComponent)$/i.test(name)) continue;
      const ids = new Set(), linkedCalls = new Set([node]), callbacks = new Set();
      function scan(part) {
        if (part.type === 'Literal' && typeof part.value === 'string' && /^[a-z0-9_.-]+:[a-z0-9_./-]+$/i.test(part.value)) ids.add(part.value);
        if (part.type === 'CallExpression') linkedCalls.add(part);
        for (const child of children(part)) scan(child);
      }
      for (const arg of node.arguments) {
        const callback = localFunction(arg);
        if (callback) {
          callbacks.add(callback);
          scan(callback);
        } else scan(arg);
      }
      const label = /onUse|registerCustomComponent/i.test(name) ? 'Bloco · onUse'
        : /Entity/i.test(event) ? 'Entidade · interação'
          : /Block/i.test(event) ? 'Bloco · interação' : 'Script · ' + name;
      triggers.push({linkedCalls, callbacks, detail: {
        label, ids: [...ids].slice(0, 5), confidence: interaction || name === 'onUse' ? 'estático' : 'possível',
      }});
    }

    return {
      file, forms, functions, exported, routes, triggers, reference,
      directForm: call => memberName(call.callee) === 'show' ? resolveForm(call.callee.object) : null,
    };
  }

  function localModule(path, specifier) {
    const parts = path.replace(/\\/g, '/').split('/');
    if (specifier) {
      parts.pop();
      parts.push(...specifier.replace(/\\/g, '/').split('/'));
    }
    const normalized = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') normalized.pop();
      else normalized.push(part);
    }
    return normalized.join('/');
  }

  function analyze(files) {
    const modules = new Map(), modulesByStem = new Map(), forms = [], errors = [], ignored = [];
    for (const file of files) {
      const key = localModule(file.path);
      if (modules.has(key)) continue;
      try {
        const parsed = parseFile(file.path, file.text);
        modules.set(key, parsed);
        const stem = key.replace(/\.[cm]?js$/i, '');
        if (!modulesByStem.has(stem)) modulesByStem.set(stem, []);
        modulesByStem.get(stem).push(parsed);
        forms.push(...parsed.forms);
      } catch (error) { errors.push({file: file.relative, message: error.message}); }
    }
    function resolveFunction(module, reference, visited = new Set()) {
      const specifier = reference?.module;
      if (reference?.type !== 'ImportedBinding') return reference ? {module, fn: reference} : null;
      if (!reference.imported || !/^\.{1,2}[\\/]/.test(specifier) || visited.has(reference)) return null;
      const path = localModule(module.file, specifier);
      const sameStem = modulesByStem.get(path);
      const imported = modules.get(path) || (sameStem?.length === 1 ? sameStem[0] : null);
      if (!imported) return null;
      visited.add(reference);
      return resolveFunction(imported, imported.exported.get(reference.imported), visited);
    }
    const knownTargets = new WeakMap();
    function collectTargets(resolved) {
      if (!resolved) return [];
      const {module, fn} = resolved;
      let result = knownTargets.get(fn);
      if (result) return result;
      result = new Set();
      const queue = [{module, fn}], seen = new Set();
      for (let i = 0; i < queue.length; i++) {
        const next = queue[i], details = next.module.functions.get(next.fn);
        if (seen.has(next.fn) || !details) continue;
        seen.add(next.fn);
        for (const form of details.forms) result.add(form);
        if (details.forms.size) continue;
        for (const call of details.calls) {
          const linked = resolveFunction(next.module, next.module.reference(call.callee));
          if (linked && !seen.has(linked.fn)) queue.push(linked);
        }
      }
      knownTargets.set(fn, result);
      return result;
    }
    function targetsForCall(module, call) {
      const direct = module.directForm(call);
      return direct ? [direct] : collectTargets(resolveFunction(module, module.reference(call.callee)));
    }
    for (const module of modules.values()) {
      for (const {form, call, index, label} of module.routes) {
        for (const target of targetsForCall(module, call)) {
          if (target !== form && !form.routes.some(route => route.target === target.id && route.index === index)) {
            form.routes.push({target: target.id, label, index});
          }
        }
      }
      for (const {linkedCalls, callbacks, detail} of module.triggers) {
        const linked = new Set();
        for (const call of linkedCalls) for (const form of targetsForCall(module, call)) linked.add(form);
        for (const fn of callbacks) for (const form of collectTargets({module, fn})) linked.add(form);
        for (const form of linked) form.triggers.push(detail);
      }
    }
    return {forms, errors, ignored};
  }
  function openPreview(form, all, panel, breadcrumb = []) {
    const byId = new Map(all.map(item => [item.id, item]));
    panel.replaceChildren();
    const title = document.createElement('h3'); title.textContent = form.title || form.variable;
    const meta = document.createElement('p'); meta.className = 'flow-meta'; meta.textContent = `${form.kind} · ${form.file.split(/[\\/]/).at(-1)} · ${breadcrumb.join(' › ') || 'início'}`;
    const body = document.createElement('p'); body.textContent = form.body;
    panel.append(title, meta, body);
    if (form.kind === 'Ação' || form.kind === 'Mensagem') {
      const controls = form.kind === 'Mensagem'
        ? [form.controls[0] || {label: 'Opção 1'}, form.controls[1] || {label: 'Opção 2'}]
        : form.controls.filter(item => item.type === 'button');
      controls.forEach((control, index) => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'flow-game-button'; button.textContent = control.label || `Botão ${index + 1}`;
        button.addEventListener('click', () => {
          const candidates = form.routes.filter(item => item.index === index && byId.has(item.target));
          const path = [...breadcrumb, button.textContent];
          if (candidates.length === 1) {
            openPreview(byId.get(candidates[0].target), all, panel, path);
            return;
          }
          panel.querySelector('.flow-route-options')?.remove();
          const options = document.createElement('div');
          options.className = 'flow-route-options';
          const note = document.createElement('p');
          note.className = 'flow-meta';
          note.textContent = candidates.length
            ? 'O script contém vários destinos possíveis. Escolha um para visualizar:'
            : 'O destino depende da lógica do script.';
          options.append(note);
          for (const candidate of candidates) {
            const target = byId.get(candidate.target);
            const next = document.createElement('button');
            next.type = 'button';
            next.className = 'flow-game-button';
            next.textContent = target.title || target.variable;
            next.onclick = () => openPreview(target, all, panel, path);
            options.append(next);
          }
          panel.append(options);
        }); panel.append(button);
      });
    } else {
      for (const control of form.controls) {
        const wrap = document.createElement('label'); wrap.className = 'flow-field'; wrap.append(document.createTextNode(control.label || control.type));
        const input = control.type === 'toggle' ? document.createElement('input') : control.type === 'dropdown' ? document.createElement('select') : control.type === 'slider' ? document.createElement('input') : control.type === 'label' || control.type === 'divider' ? document.createElement('span') : document.createElement('input');
        if (input instanceof HTMLInputElement) {input.type = control.type === 'toggle' ? 'checkbox' : control.type === 'slider' ? 'range' : 'text';if(control.type==='slider'){input.min=control.numbers?.[0]??0;input.max=control.numbers?.[1]??100;input.step=control.numbers?.[2]??1;input.value=control.numbers?.[3]??input.min;}if(control.type==='toggle')input.checked=/true/i.test(control.defaultValue);if(control.type==='textField')input.placeholder=control.defaultValue;}
        if (input instanceof HTMLSelectElement) for(const optionText of control.options||[]){const option=document.createElement('option');option.textContent=optionText;option.value=optionText;input.append(option);}
        if (input instanceof HTMLSpanElement) input.textContent = control.label;
        wrap.append(input); panel.append(wrap);
      }
      const submit = document.createElement('button'); submit.className = 'flow-game-button'; submit.textContent = 'Concluir'; submit.onclick = () => {if(form.routes.length===1){const route=form.routes[0],target=byId.get(route.target);if(target){openPreview(target,all,panel,[...breadcrumb,route.label]);return;}}if(form.routes.length>1){const heading=document.createElement('p');heading.className='flow-meta';heading.textContent='O destino depende dos valores enviados. Escolha um caminho detectado:';panel.append(heading);for(const route of form.routes){const target=byId.get(route.target);if(!target)continue;const next=document.createElement('button');next.className='flow-game-button';next.textContent=`${route.label} → ${target.title||target.variable}`;next.onclick=()=>openPreview(target,all,panel,[...breadcrumb,route.label]);panel.append(next);}return;}const note=document.createElement('p');note.textContent='Valores simulados. A lógica e o resultado real dependem do script no Minecraft.';panel.append(note);}; panel.append(submit);
    }
  }
  function showResult(result, skipped, version) {
    const dialog = document.createElement('dialog'); dialog.className = 'addon-flow-dialog';
    const heading = document.createElement('header'); heading.className = 'flow-heading';
    const h2 = document.createElement('h2'); h2.textContent = 'Mapa de formulários do addon';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Fechar'; close.onclick = () => dialog.close(); heading.append(h2, close);
    const note = document.createElement('p'); note.className = 'flow-note'; note.textContent = `Prévia estática; o script nunca é executado. Manifesto: @minecraft/server ${version.server}, server-ui ${version.ui}. IntelliSense local: server 2.11.0 / server-ui 2.3.0 (versões estáveis atuais); confirme compatibilidade quando seu manifesto declarar outra versão. ${skipped ? `${skipped} arquivo(s) não entraram na análise.` : ''} Formulários reconhecidos: ${result.forms.length}.`;
    const main = document.createElement('div'); main.className = 'flow-layout';
    const list = document.createElement('nav'); list.className = 'flow-list';
    const preview = document.createElement('section'); preview.className = 'flow-preview';
    const errors = document.createElement('details'); const summary = document.createElement('summary'); summary.textContent = `${result.errors.length} arquivo(s) não analisado(s)`; errors.append(summary);
    for (const error of result.errors) { const row = document.createElement('p'); row.textContent = `${error.file || error.relative || '(arquivo desconhecido)'}: ${error.message}`; errors.append(row); }
    for (const form of result.forms) {
      const card = document.createElement('article'); card.className = 'flow-card';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'flow-card-open'; button.textContent = `${form.kind} · ${form.title || form.variable}`; button.onclick = () => openPreview(form, result.forms, preview);
      const sub = document.createElement('small'); sub.textContent = `${form.file.split(/[\\/]/).at(-1)} · ${form.controls.length} controles`;
      card.append(button, sub);
      if (form.triggers.length) for (const trigger of form.triggers) { const t = document.createElement('button'); t.type = 'button'; t.className = 'flow-trigger'; t.textContent = `${trigger.confidence === 'possível' ? '◇ ' : '◈ '}${trigger.label}${trigger.ids.length ? ` · ${trigger.ids.join(', ')}` : ''}`; t.title = trigger.confidence === 'possível' ? 'Associação aproximada; confira no script.' : 'Encontrado em um handler estático.'; t.onclick = () => openPreview(form, result.forms, preview, [trigger.label]); card.append(t); }
      for (const route of form.routes) { const target = result.forms.find(item => item.id === route.target); const link = document.createElement('button'); link.type='button'; link.className='flow-trigger'; link.textContent=`↳ ${route.label} → ${target?.title || target?.variable || ''}`; link.onclick=()=>target&&openPreview(target,result.forms,preview,[form.title||form.variable,route.label]);card.append(link); }
      list.append(card);
    }
    if (!result.forms.length) { const empty = document.createElement('p'); empty.textContent = 'Nenhum construtor ActionFormData, ModalFormData ou MessageFormData reconhecido. Código dinâmico, wrappers próprios e chamadas geradas podem exigir mapeamento manual.'; list.append(empty); }
    main.append(list, preview); dialog.append(heading, note, main, errors); document.body.append(dialog); dialog.showModal();
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
  }
  window.__installAddonFlow = () => ({analyze, showResult});
})();
