// Até onde a prévia e a edição visual acompanham um arquivo. Acima disso o texto continua da pessoa:
// abre no código, com o motivo nos diagnósticos, e nada é recusado nem alterado.
export const maxDocumentChars = 8 * 1024 * 1024;
export const maxNestingDepth = 256;
// Cada controle custa dezenas de KB na prévia: 130 mil raízes num arquivo de 3 MB passaram de 6 GB.
// A maior tela dos samples tem 2.196 objetos.
export const maxDocumentObjects = 50000;
const QUOTE = 34,
  SLASH = 47,
  STAR = 42,
  BACKSLASH = 92,
  LINE_FEED = 10,
  CARRIAGE_RETURN = 13,
  OPEN_BRACE = 123,
  CLOSE_BRACE = 125,
  OPEN_BRACKET = 91,
  CLOSE_BRACKET = 93;
// Acha o primeiro limite de estrutura ultrapassado. Lê o texto sem recursão, porque o parser e tudo
// que vem depois dele estouram a pilha justamente nesses arquivos.
export function structureProblem(text, depthLimit = maxNestingDepth, objectLimit = maxDocumentObjects) {
  const open = new Uint8Array(depthLimit + 1),
    length = text.length;
  let depth = 0,
    objects = 0;
  for (let i = 0; i < length; i++) {
    const code = text.charCodeAt(i);
    if (code === QUOTE) {
      for (i++; i < length; i++) {
        const inner = text.charCodeAt(i);
        if (inner === BACKSLASH) i++;
        else if (inner === QUOTE || inner === LINE_FEED || inner === CARRIAGE_RETURN) break;
      }
    } else if (code === SLASH) {
      const next = text.charCodeAt(i + 1);
      if (next === SLASH) {
        while (++i < length) {
          const inner = text.charCodeAt(i);
          if (inner === LINE_FEED || inner === CARRIAGE_RETURN) break;
        }
      } else if (next === STAR) {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) return null;
        i = end + 1;
      }
    } else if (code === OPEN_BRACE || code === OPEN_BRACKET) {
      if (depth === depthLimit) return { code: 'NestingTooDeep', offset: i };
      if (code === OPEN_BRACE && ++objects > objectLimit) return { code: 'TooManyObjects', offset: 0 };
      open[depth++] = code;
    } else if (code === CLOSE_BRACE || code === CLOSE_BRACKET) {
      if (depth && open[depth - 1] === (code === CLOSE_BRACE ? OPEN_BRACE : OPEN_BRACKET)) depth--;
    }
  }
  return null;
}
export const lineAt = (text, offset) => {
  let line = 1,
    start = 0;
  for (let at; (at = text.indexOf('\n', start)) >= 0 && at < offset; start = at + 1) line++;
  return { line, column: offset - start + 1 };
};
const limitIssue = (code, text, offset) => ({
  severity: 'error',
  message: code,
  code,
  length: 1,
  offset,
  ...lineAt(text, offset),
  path: [],
});
export const documentTooDeep = (text, offset) => limitIssue('NestingTooDeep', text, offset);
// O problema que impede de ler o documento, sem tentar ler: cada caso derruba o parser ou a prévia.
export function documentLimitIssue(text) {
  if (text.length > maxDocumentChars) return limitIssue('DocumentTooLarge', text, 0);
  const problem = structureProblem(text);
  return problem ? limitIssue(problem.code, text, problem.offset) : null;
}
export const beyondLimits = issue =>
  ['DocumentTooLarge', 'NestingTooDeep', 'TooManyObjects'].includes(issue?.code);
