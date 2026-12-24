import { editorTextChange } from './editor-text-change.js';
// Uma edição guardada como o trecho trocado: desfazer não precisa de uma cópia do texto inteiro.
// O trecho sai do texto antigo, e o V8 guardaria uma referência ao texto inteiro em vez de copiar.
// A concatenação força a cópia, para o histórico pesar só o que mudou.
export const ownText = text => (' ' + text).slice(1);
export function textPatch(before, after) {
  const change = editorTextChange(before, after);
  return {
    from: change.from,
    removed: ownText(before.slice(change.from, change.to)),
    inserted: ownText(change.insert),
  };
}
export const applyPatch = (text, patch) =>
  text.slice(0, patch.from) + patch.inserted + text.slice(patch.from + patch.removed.length);
export const revertPatch = (text, patch) =>
  text.slice(0, patch.from) + patch.removed + text.slice(patch.from + patch.inserted.length);
// Estimativa em bytes: dois por caractere, mais o objeto e as duas strings.
export const patchBytes = patch => 96 + 2 * (patch.removed.length + patch.inserted.length);
