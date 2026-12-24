// Visible texts of a file that changed outside the editor. They stay here so the dialog, the
// status bar and the dictionary agree.
export const diskConflictText = {
  title: 'Arquivo alterado fora do editor',
  missingTitle: 'Arquivo não encontrado no disco',
  changed:
    'Este arquivo mudou no disco depois da última vez que esta aba abriu ou salvou. Nada foi gravado. Escolha o que fazer com as duas versões.',
  missing:
    'Este arquivo foi apagado ou movido depois da última vez que esta aba abriu ou salvou. Nada foi gravado.',
  unreadable:
    'O arquivo no disco agora não está em UTF-8 nem em UTF-16. Ele não pode ser recarregado nem sobrescrito. Use Exportar cópia para guardar o texto da aba.',
  reload: 'Recarregar do disco',
  reloadHint: 'Troca o texto da aba pelo que está no disco. Ctrl+Z traz de volta o que você editou.',
  overwrite: 'Sobrescrever',
  overwriteHint:
    'Grava o texto da aba por cima do disco. A versão do disco fica no arquivo .bak até o próximo salvamento.',
  recreate: 'Gravar de novo',
  recreateHint: 'Grava o texto da aba neste caminho, criando o arquivo outra vez.',
  export: 'Exportar cópia',
  exportHint: 'Grava o texto da aba em outro arquivo. A aba e o disco não mudam.',
  cancel: 'Cancelar',
  cancelHint: 'Não grava nada. Suas alterações continuam na aba.',
  status: 'Arquivo alterado fora do editor · suas alterações continuam nesta aba',
  autosave:
    'O arquivo foi alterado fora do editor. O salvamento automático parou neste arquivo até você decidir.',
  reloaded: 'Recarregado do disco. Ctrl+Z traz de volta o que estava na aba.',
  changedBanner: 'Este arquivo mudou no disco. Suas alterações continuam nesta aba.',
  missingBanner: 'Este arquivo foi apagado ou movido no disco. Suas alterações continuam nesta aba.',
  unreadableBanner:
    'O arquivo no disco agora não está em UTF-8 nem em UTF-16. Suas alterações continuam nesta aba.',
  compare: 'Comparar',
  keep: 'Manter minhas alterações',
  differences: 'Ver diferenças',
  legend: 'Linhas com − estão só no disco. Linhas com + estão só na aba. ⋯ marca linhas iguais escondidas.',
  noDifference: 'Os dois textos só diferem nos fins de linha.',
  cut: 'A comparação mostra só o começo das diferenças.',
};
// The document and the disk disagree when the file holds neither what the document was based
// on nor what it would write.
export function diskChanged({ saved, text }, disk) {
  return !!disk.missing || (disk.text !== saved && disk.text !== text);
}
// True when this is news: the first change, or the disk moving again.
export function noteDiskChange(document, disk) {
  const news = !document.externalConflict || document.externalDisk?.text !== disk.text;
  document.externalConflict = true;
  document.externalDisk = disk;
  return news;
}
export function clearDiskChange(document) {
  document.externalConflict = false;
  document.externalDisk = document.externalKept = undefined;
}
// Keep is about this version of the file: saving still asks, and a newer one warns again.
export function keepDiskChange(document) {
  document.externalKept = document.externalDisk?.text;
}
export function warnsAboutDisk(document) {
  return (
    !!document.externalConflict && document.dirty && document.externalKept !== document.externalDisk?.text
  );
}
/**
 * Takes one document through a file that changed outside the editor, until the person decides.
 *
 * `conflict` is what the save channel answered: `{ conflict: true, text, lossless, missing }`.
 * The answer is the save result when the tab was written over the disk, and null otherwise,
 * because reloading, exporting a copy or cancelling leaves the tab's own text unsaved.
 *
 * Example: asking, as Ctrl+S does.
 *   const result = await resolveDiskConflict(host, conflict);
 *
 * Example: applying a choice already made, as the warning bar does.
 *   await resolveDiskConflict(host, conflict, { choice: 'reload' });
 *
 * The host provides `ask(state)`, answering 'reload', 'overwrite', 'export' or 'cancel';
 * `read()`, with what the disk holds now; `reload(disk)`; `exportCopy()`, true when a copy was
 * written; and `overwrite(expected)`, a save based on `expected`.
 *
 * Warning: Overwrite sends the text the person saw as the base, so a change made while the
 * question was open comes back as a new question instead of being lost.
 */
export async function resolveDiskConflict(host, conflict, { choice } = {}) {
  let state = conflict;
  for (;;) {
    const answer = choice ?? (await host.ask(state));
    choice = undefined;
    if (answer === 'reload') {
      const disk = await host.read();
      if (!disk.missing && disk.lossless) {
        host.reload(disk);
        return null;
      }
      state = disk;
    } else if (answer === 'export') {
      if (await host.exportCopy()) return null;
    } else if (answer === 'overwrite') {
      const result = await host.overwrite(state.missing ? null : state.text);
      if (!result?.conflict) return result;
      state = result;
    } else return null;
  }
}
