/**
 * Diz se uma tecla pressionada é atalho de Desfazer ou de Refazer.
 *
 * Ctrl+Z desfaz. Ctrl+Y e Ctrl+Shift+Z refazem. Cmd vale como Ctrl.
 *
 * @example
 * historyShortcut({ ctrlKey: true, key: 'z' }); // 'undo'
 * @example
 * historyShortcut({ ctrlKey: true, shiftKey: true, key: 'Z' }); // 'redo'
 *
 * Avisos: com Shift o navegador entrega a tecla em maiúscula ('Z'), por isso a comparação ignora a
 * caixa. Quem chama ainda decide se o foco está num campo de texto e se deve agir.
 * @param {KeyboardEvent | {key: string, ctrlKey?: boolean, metaKey?: boolean, shiftKey?: boolean}} event
 * @returns {'undo' | 'redo' | null}
 */
export function historyShortcut(event) {
  if (!(event.ctrlKey || event.metaKey) || typeof event.key !== 'string') return null;
  const key = event.key.toLowerCase();
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
  if (key === 'y') return 'redo';
  return null;
}
