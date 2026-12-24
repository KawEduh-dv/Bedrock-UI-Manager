import { propertyEnums } from './ui-schema.js';
import { createScanner, SyntaxKind } from 'jsonc-parser';
import { parseUI, protectedTargetError, walk, controls, object } from './model.js';
import { validate } from './validation.js';
import { animationDefinitionIssues } from './animation-diagnostics.js';
import { maxDocumentChars, maxDocumentObjects, maxNestingDepth } from './document-limits.js';
import { evaluate } from './expression.js';
const syntaxMessages = {
  CommaExpected: [
    'Falta uma vírgula entre os campos ou elementos.',
    'Separe cada propriedade ou entrada com uma vírgula.',
  ],
  ColonExpected: [
    'Falta “:” depois do nome da propriedade.',
    'Escreva uma chave entre aspas, dois pontos e o valor.',
  ],
  CloseBraceExpected: [
    'Falta fechar um objeto com “}”.',
    'Confira os objetos abertos e feche o bloco correspondente.',
  ],
  CloseBracketExpected: ['Falta fechar uma lista com “]”.', 'Confira a lista aberta e seus elementos.'],
  UnexpectedEndOfString: [
    'Uma string ficou sem aspas de fechamento.',
    'Feche o texto com aspas duplas; use \\" para aspas dentro dele.',
  ],
  PropertyNameExpected: [
    'Era esperado um nome de propriedade entre aspas.',
    'Confira aspas, vírgulas e a posição das chaves.',
  ],
  ValueExpected: ['Era esperado um valor JSON.', 'Use texto entre aspas, número, booleano, lista ou objeto.'],
  InvalidSymbol: [
    'Há um símbolo que não pertence à sintaxe JSON.',
    'Confira aspas, separadores e texto fora do objeto.',
  ],
  EndOfFileExpected: ['Há conteúdo depois do objeto principal.', 'Mantenha um único objeto JSON no arquivo.'],
  InvalidEscapeCharacter: [
    'A string contém uma sequência de escape inválida.',
    'Use \\\\ para uma barra invertida e \\" para aspas.',
  ],
  UnexpectedEndOfComment: ['Um comentário de bloco não foi fechado.', 'Feche o comentário com */.'],
  InvalidNumberFormat: [
    'O número está incompleto ou malformado.',
    'Use um número JSON válido, por exemplo 1.5.',
  ],
  EmptyDocument: ['O arquivo está vazio.', 'Escreva um objeto JSON com o namespace e ao menos um controle.'],
  'O documento UI precisa ser um objeto.': [
    'O documento UI precisa ser um objeto.',
    'Comece o arquivo com “{” e escreva as definições dentro dele.',
  ],
  DocumentTooLarge: [
    'Arquivo grande demais para a prévia: passa de ' + maxDocumentChars / 1048576 + ' MB.',
    'Ele abriu só no código, sem alteração. Dá para editar e salvar o texto normalmente.',
  ],
  TooManyObjects: [
    'Arquivo com elementos demais para a prévia: passa de ' + maxDocumentObjects / 1000 + ' mil objetos.',
    'Ele abriu só no código, sem alteração. Dá para editar e salvar o texto normalmente.',
  ],
  NestingTooDeep: [
    'Este arquivo tem mais de ' + maxNestingDepth + ' níveis de chaves ou colchetes um dentro do outro.',
    'A prévia e a edição visual ficam pausadas. O texto não foi alterado: edite no código para reduzir os níveis.',
  ],
};
const anchors = new Set(propertyEnums.anchor_from);
// Closed lists checked against the official samples. A value outside them
// stays in the file; the warning only says the game may not accept it.
const knownValues = {
  text_alignment: propertyEnums.text_alignment,
  orientation: propertyEnums.orientation,
  clip_direction: propertyEnums.clip_direction,
  tiled: [true, false, 'x', 'y'],
};
const literal = v => typeof v !== 'string' || !/^[$#(@]/.test(v);
export function syntaxDiagnostic(issue) {
  const [message, recommendation] = syntaxMessages[issue.code || issue.message] || [
    issue.message,
    'Confira o trecho indicado e os delimitadores ao redor.',
  ];
  return { ...issue, code: issue.code || issue.message, category: 'syntax', message, recommendation };
}
export function syntaxFixes(text, issues = parseUI(text).issues) {
  if (text.length > 524288 || issues.length > 30) return [];
  const fixes = [],
    seen = new Set(),
    offer = (title, changes) => {
      const key = JSON.stringify(changes);
      if (seen.has(key)) return;
      seen.add(key);
      const candidate = applyTextChanges(text, changes);
      if (parseUI(candidate).issues.length) return;
      fixes.push({ id: fixes.length, title, changes, expected: text, result: candidate });
    };
  for (const issue of issues) {
    if ((issue.code || issue.message) === 'CommaExpected')
      offer('Inserir vírgula', [{ from: issue.offset, to: issue.offset, insert: ',' }]);
    if ((issue.code || issue.message) === 'ColonExpected')
      offer('Inserir dois pontos', [{ from: issue.offset, to: issue.offset, insert: ':' }]);
  }
  const scanner = createScanner(text, false),
    stack = [];
  let wrong = false;
  for (let token; (token = scanner.scan()) !== SyntaxKind.EOF; ) {
    if (scanner.getTokenError()) {
      wrong = true;
      break;
    }
    if (token === SyntaxKind.OpenBraceToken) stack.push('}');
    else if (token === SyntaxKind.OpenBracketToken) stack.push(']');
    else if (token === SyntaxKind.CloseBraceToken || token === SyntaxKind.CloseBracketToken) {
      if (stack.pop() !== (token === SyntaxKind.CloseBraceToken ? '}' : ']')) {
        wrong = true;
        break;
      }
    }
  }
  if (!wrong && stack.length)
    offer('Fechar delimitadores no fim do arquivo', [
      { from: text.length, to: text.length, insert: '\n' + stack.reverse().join('') },
    ]);
  return fixes;
}
export function applyTextChanges(text, changes) {
  let result = text,
    last = text.length + 1;
  for (const change of [...changes].sort((a, b) => b.from - a.from)) {
    if (change.from < 0 || change.to < change.from || change.to > text.length || change.to > last)
      throw Error('Correção com intervalos inválidos.');
    result = result.slice(0, change.from) + change.insert + result.slice(change.to);
    last = change.from;
  }
  return result;
}
export function applyQuickFix(document, fix) {
  if (document.readOnly) throw protectedTargetError(document);
  if (document.text !== fix.expected) throw Error('O arquivo mudou; calcule a correção novamente.');
  if (parseUI(fix.result).issues.length) throw Error('A correção não produz JSON válido.');
  document.setText(fix.result);
}
function classified(issue) {
  const message = issue.message;
  return {
    ...issue,
    category: issue.code?.startsWith('preview.')
      ? 'compatibility'
      : issue.code
        ? 'syntax'
        : /Textura/.test(message)
          ? 'dependency'
          : /Herança circular|Referência não resolvida/.test(message)
            ? 'dependency'
            : issue.severity === 'info'
              ? 'runtime'
              : /Renderiza|renderizador/.test(message)
                ? 'compatibility'
                : 'structure',
    recommendation:
      issue.recommendation ||
      (issue.severity === 'info'
        ? 'Forneça os dados em Simular # / $ ou teste no Minecraft.'
        : /Textura/.test(message)
          ? 'Confira o caminho e importe a fonte de recursos que contém a imagem.'
          : /Referência não resolvida/.test(message)
            ? 'Abra a definição de origem ou importe a dependência.'
            : /Renderiza/.test(message)
              ? 'O recurso foi preservado. Confira seu suporte no Minecraft da versão do pack.'
              : 'Confira a propriedade indicada e a definição que a fornece.'),
  };
}
export function trailingCommaDiagnostics(text) {
  const scanner = createScanner(text, true),
    issues = [];
  let previous, offset;
  for (let token; (token = scanner.scan()) !== SyntaxKind.EOF; ) {
    if (
      previous === SyntaxKind.CommaToken &&
      [SyntaxKind.CloseBracketToken, SyntaxKind.CloseBraceToken].includes(token)
    ) {
      const before = text.slice(0, offset).split('\n'),
        changes = [{ from: offset, to: offset + 1, insert: '' }];
      issues.push({
        code: 'syntax.trailing-comma',
        severity: 'warning',
        category: 'syntax',
        message: 'Vírgula após o último item: aceita pelo parser tolerante, mas inválida em JSON estrito.',
        recommendation:
          'Remova a vírgula antes de “]” ou “}” para produzir JSON estrito. A prévia foi preservada; isto não comprova rejeição no Minecraft.',
        path: [],
        offset,
        length: 1,
        line: before.length,
        column: before.at(-1).length + 1,
        fixes: [
          {
            title: 'Remover vírgula final',
            changes,
            expected: text,
            result: applyTextChanges(text, changes),
          },
        ],
      });
    }
    previous = token;
    offset = scanner.getTokenOffset();
  }
  return issues;
}
// Sem recursão: arquivo muito aninhado estouraria a pilha só para montar um aviso.
function nodePath(node) {
  const path = [];
  for (let current = node; current.parent; current = current.parent) {
    const { parent } = current;
    if (parent.type === 'property') path.push(parent.children[0].value);
    else if (parent.type === 'array') path.push(parent.children.indexOf(current));
  }
  return path.reverse();
}
// A árvore do parser guarda todas as ocorrências; o valor lido só tem a última. O caminho
// só é montado para o que vai virar aviso: arquivo muito aninhado não pode pagar por ele.
const duplicateKeyLimit = 200;
export function duplicateKeyDiagnostics(document) {
  const { text } = document,
    issues = [],
    pending = document.tree ? [document.tree] : [];
  while (pending.length && issues.length < duplicateKeyLimit) {
    const node = pending.pop();
    if (node.type === 'array') {
      for (const child of node.children || []) pending.push(child);
      continue;
    }
    if (node.type !== 'object') continue;
    const last = new Map(node.children?.map(property => [property.children[0].value, property]));
    node.children?.forEach((property, index) => {
      const [key, value] = property.children,
        name = key.value;
      if (value) pending.push(value);
      if (last.get(name) === property) return;
      const next = node.children[index + 1],
        changes = [{ from: property.offset, to: next.offset, insert: '' }],
        between = text.slice(property.offset + property.length, next.offset),
        before = text.slice(0, key.offset).split('\n');
      issues.push({
        code: 'structure.duplicate-key',
        severity: 'warning',
        category: 'structure',
        message: 'A chave “' + name + '” aparece mais de uma vez neste objeto.',
        recommendation:
          'A prévia e a edição usam a última ocorrência. O jogo pode ler outra, então apague a repetição para ter certeza do resultado.',
        path: nodePath(value),
        offset: key.offset,
        length: key.length,
        line: before.length,
        column: before.at(-1).length + 1,
        // Sem comentário no meio, apagar a repetição é seguro.
        fixes: between.includes('/')
          ? []
          : [
              {
                title: 'Apagar esta repetição',
                changes,
                expected: text,
                result: applyTextChanges(text, changes),
              },
            ],
      });
    });
  }
  return issues.sort((a, b) => a.offset - b.offset);
}
export function diagnoseDocument(document, registry, assets) {
  if (!document.valid) {
    const fixes = syntaxFixes(document.text, document.issues);
    return document.issues.map(i => ({
      ...syntaxDiagnostic(i),
      fixes: fixes.filter(
        f => f.changes.some(c => Math.abs(c.from - i.offset) < 3) || f.title.startsWith('Fechar'),
      ),
    }));
  }
  const issues = [
      ...validate(document, registry, assets?.paths || null, assets?.textureSpellings).map(classified),
      ...trailingCommaDiagnostics(document.text),
      ...duplicateKeyDiagnostics(document),
    ],
    add = (node, property, message, recommendation, severity = 'error', category = 'structure') => {
      const path = [...node.path, property],
        offset = document.offset(path),
        before = document.text.slice(0, offset).split('\n');
      issues.push({
        code: category + '.' + property,
        severity,
        category,
        message,
        recommendation,
        path,
        offset,
        line: before.length,
        column: before.at(-1).length + 1,
      });
    };
  for (const node of walk(document.data)) {
    const value = node.value;
    if (value.anim_type !== undefined) {
      const resolveNext = reference => registry.lookup(reference, document.data);
      for (const issue of animationDefinitionIssues(value, { resolveNext })) {
        add(node, issue.property, issue.message, issue.recommendation, 'warning');
        issues.at(-1).code = issue.code;
      }
      continue;
    }
    for (const property of ['anchor_from', 'anchor_to'])
      if (typeof value[property] === 'string' && literal(value[property]) && !anchors.has(value[property]))
        add(
          node,
          property,
          'Âncora não reconhecida: ' + value[property],
          'Escolha uma das nove âncoras do seletor visual.',
        );
    for (const [property, values] of Object.entries(knownValues))
      if (Object.hasOwn(value, property) && literal(value[property]) && !values.includes(value[property]))
        add(
          node,
          property,
          'Valor fora da lista conhecida: ' + property + ' = ' + JSON.stringify(value[property]),
          'O valor foi mantido no arquivo. Valores conhecidos: ' + values.join(', '),
          'warning',
          'compatibility',
        );
    for (const property of ['size', 'offset', 'uv', 'uv_size', 'min_size', 'max_size'])
      if (
        Array.isArray(value[property]) &&
        value[property].some(v => typeof v !== 'number' && typeof v !== 'string')
      )
        add(
          node,
          property,
          property + ' contém um valor que não é número nem expressão.',
          'Use dois números ou expressões de dimensão.',
        );
    for (const property of ['grid_position', 'grid_dimensions'])
      if (
        Array.isArray(value[property]) &&
        value[property].some(v => typeof v === 'number' && (!Number.isInteger(v) || v < 0))
      )
        add(
          node,
          property,
          property + ' contém um índice negativo ou fracionário.',
          'Use índices inteiros a partir de zero; preserve bindings dinâmicos.',
        );
    if (Array.isArray(value.color) && ![3, 4].includes(value.color.length))
      add(node, 'color', 'color precisa de RGB ou RGBA.', 'Informe três ou quatro componentes.');
    if (value.bindings !== undefined && !Array.isArray(value.bindings) && typeof value.bindings !== 'string')
      add(
        node,
        'bindings',
        'bindings precisa ser uma lista ou parâmetro.',
        'Preserve a lista de mapeamentos de dados.',
      );
    if (Array.isArray(value.controls))
      for (const [index, entry] of value.controls.entries())
        if (!object(entry) || Object.keys(entry).length !== 1 || !object(Object.values(entry)[0]))
          add(
            node,
            'controls',
            'A entrada ' + index + ' de controls precisa conter um controle nomeado.',
            'Use { "nome": { ... } } em cada posição da lista.',
          );
    for (const property of Object.keys(value))
      if (property.startsWith('_editor'))
        add(
          node,
          property,
          'Metadado interno do aplicativo foi escrito no JSON: ' + property,
          'Remova a propriedade interna antes de exportar.',
          'warning',
          'compatibility',
        );
  }
  return issues.map(issue => ({ ...issue, fixes: issue.fixes || [] }));
}
export function controlDependencies(node, registry, assets, values = {}) {
  const rows = [],
    seen = new Set(),
    vars = { ...node.vars, ...values },
    add = (kind, name, status, origin, property) => {
      const id = kind + '|' + name + '|' + status;
      if (seen.has(id)) return;
      seen.add(id);
      rows.push({ kind, name, status, origin, property, path: node.originPath || node.path });
    };
  const reference = raw => {
    const ref = evaluate(raw, vars);
    if (typeof ref !== 'string' || /[#$()]/.test(ref)) {
      add('template', String(raw), 'context');
      return;
    }
    const target = registry.lookup(ref.replace(/^@/, ''), node.context);
    add(raw.startsWith('@') ? 'animation' : 'template', ref, target ? 'resolved' : 'missing', target);
  };
  if (node.name.includes('@')) reference(node.name.split('@')[1]);
  const scan = (raw, property = '') => {
    if (typeof raw === 'string') {
      if (raw.startsWith('@')) reference(raw);
      if (['texture', 'grid_item_template'].includes(property)) {
        const resolved = evaluate(raw, vars);
        if (property === 'grid_item_template') reference(raw);
        else
          add(
            'texture',
            String(resolved),
            typeof resolved === 'string' && assets?.texturePath(resolved)
              ? 'resolved'
              : /[#$()]/.test(String(resolved))
                ? 'context'
                : 'missing',
            assets?.texturePath?.(resolved),
            property,
          );
      }
      for (const symbol of raw.match(/[$#][\w.]+/g) || [])
        add(
          symbol[0] === '$' ? 'parameter' : 'binding',
          symbol,
          symbol in vars && evaluate(symbol, vars) !== symbol
            ? 'resolved'
            : symbol[0] === '#'
              ? 'runtime'
              : 'context',
          null,
          property,
        );
      if (
        ['text', '$button_text', '$title_text'].includes(property) &&
        assets?.languages &&
        ![...raw].some(c => c === '\n') &&
        /^[\w]+\.[\w.]+$/.test(raw)
      ) {
        const primary = assets.languages.get(assets.locale) || {},
          fallback = assets.languages.get('en_US') || {};
        add(
          'LANG',
          raw,
          raw in primary ? 'resolved' : raw in fallback ? 'fallback' : 'missing',
          null,
          property,
        );
      }
    } else if (raw && typeof raw === 'object')
      for (const [key, value] of Object.entries(raw))
        if (key !== 'controls' && key !== 'variables') scan(value, key);
  };
  scan(node.raw || node.value);
  if (node.value.collection_name) {
    const name = evaluate(node.value.collection_name, vars),
      data = values['#' + name] ?? vars['#' + name] ?? values[name];
    add('collection', name, Array.isArray(data) ? 'resolved' : 'runtime', null, 'collection_name');
    rows.at(-1).count = Array.isArray(data) ? data.length : 0;
  }
  return rows;
}
export class DiagnosticCache {
  constructor() {
    this.entries = new WeakMap();
    this.hits = 0;
    this.misses = 0;
  }
  get(document, registry, assets) {
    const key = [
        document.revision,
        registry.revision,
        assets?.revision,
        assets?.locale,
        assets?.translationRevision,
      ].join('|'),
      old = this.entries.get(document);
    if (old?.key === key) {
      this.hits++;
      return old.issues;
    }
    this.misses++;
    let issues;
    try {
      issues = diagnoseDocument(document, registry, assets);
    } catch (error) {
      issues = [
        {
          severity: 'warning',
          category: 'analyzer',
          code: 'analyzer.failure',
          message: 'O analisador encontrou um problema: ' + error.message,
          recommendation: 'O documento foi preservado. Reabra os diagnósticos para tentar novamente.',
          path: [],
          offset: 0,
          fixes: [],
        },
      ];
    }
    this.entries.set(document, { key, issues });
    return issues;
  }
}
