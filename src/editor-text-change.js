import { nearestBreak } from './json-text-edit.js';
const lineBreak = /\r\n|\r|\n/g;
function lineStarts(text) {
  const starts = [0];
  for (const match of text.matchAll(lineBreak)) starts.push(match.index + match[0].length);
  return starts;
}
// O Monaco guarda um só final de linha por arquivo. Linha e coluna continuam iguais
// às do texto original, então é por elas que um offset passa de um lado para o outro.
export function sourceOffset(text, { lineNumber, column }) {
  const starts = lineStarts(text);
  return Math.min((starts[lineNumber - 1] ?? text.length) + column - 1, starts[lineNumber] ?? text.length);
}
export function sourcePosition(text, offset) {
  const starts = lineStarts(text);
  let low = 0,
    high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= offset) low = middle;
    else high = middle - 1;
  }
  return { lineNumber: low + 1, column: offset - starts[low] + 1 };
}
// Aplica a digitação sobre o texto original. Quebras que o usuário não tocou ficam
// como estão, mesmo com o model do Monaco usando outro final de linha.
export function applyEditorChanges(before, after, changes = []) {
  const plain = text => text.replace(lineBreak, '\n'),
    edits = changes
      .map(({ range, text }) => ({
        from: sourceOffset(before, { lineNumber: range.startLineNumber, column: range.startColumn }),
        to: sourceOffset(before, { lineNumber: range.endLineNumber, column: range.endColumn }),
        text,
      }))
      .sort((a, b) => b.from - a.from);
  let result = before;
  for (const { from, to, text } of edits)
    result = result.slice(0, from) + text.replace(lineBreak, nearestBreak(before, from)) + result.slice(to);
  return plain(result) === plain(after) ? result : after;
}
// CodeMirror uses UTF-16 offsets. Keep the unchanged prefix/suffix so a model
// update does not replace the whole document or relocate an unrelated cursor.
export function editorTextChange(before, after) {
  if (before === after) return null;
  let from = 0;
  const length = Math.min(before.length, after.length);
  while (from < length && before.charCodeAt(from) === after.charCodeAt(from)) from++;
  let endBefore = before.length,
    endAfter = after.length;
  while (
    endBefore > from &&
    endAfter > from &&
    before.charCodeAt(endBefore - 1) === after.charCodeAt(endAfter - 1)
  ) {
    endBefore--;
    endAfter--;
  }
  return { from, to: endBefore, insert: after.slice(from, endAfter) };
}
