import { createScanner, SyntaxKind as K } from 'jsonc-parser';
const values = new Set([
  K.StringLiteral,
  K.NumericLiteral,
  K.TrueKeyword,
  K.FalseKeyword,
  K.NullKeyword,
  K.CloseBraceToken,
  K.CloseBracketToken,
]);
export function completionSeparators(text, { keyStart, valueEnd } = {}) {
  const scanner = createScanner(text, true),
    tokens = [];
  for (let kind; (kind = scanner.scan()) !== K.EOF; )
    tokens.push({
      kind,
      from: scanner.getTokenOffset(),
      to: scanner.getTokenOffset() + scanner.getTokenLength(),
    });
  const previous = keyStart === undefined ? null : tokens.filter(t => t.to <= keyStart).at(-1),
    next = valueEnd === undefined ? -1 : tokens.findIndex(t => t.from >= valueEnd);
  return {
    before: previous && values.has(previous.kind) ? previous.to : null,
    after:
      next >= 0 && tokens[next].kind === K.StringLiteral && tokens[next + 1]?.kind === K.ColonToken
        ? valueEnd
        : null,
  };
}
