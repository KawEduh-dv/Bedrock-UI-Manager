// What to say about a link the scan left out, by what it points to.
const notes = {
  folder: link =>
    link.relative +
    ' é um link para ' +
    link.target +
    ', e o app não lê links. Adicione esta pasta para ver os arquivos na prévia, ou copie-os para o pack. Ela não entra no ZIP exportado.',
  inside: link =>
    link.relative +
    ' é um link para ' +
    link.target +
    ', dentro do próprio pack, e o app não lê links. Use o caminho real da pasta no JSON.',
  loop: link =>
    link.relative +
    ' é um link para ' +
    link.target +
    ', que contém o próprio pack. O app não lê links, e este formaria um ciclo.',
  file: link =>
    link.relative +
    ' é um link para o arquivo ' +
    link.target +
    ', e o app não lê links. Copie o arquivo para o pack.',
  broken: link =>
    link.relative + ' é um link quebrado: o destino não existe mais. Refaça o link ou apague-o.',
};
export const linkNote = link => notes[link.kind](link);
/**
 * The links of the open sources that still hide files. The app does not go through a link, the
 * same way the ZIP export does not. A link stops counting once its folder is a source of its own.
 *
 * Example: the rows of the warning in the Explorer.
 *   unreadLinks(assets.sources.values()).map(link => link.relative);
 *
 * Example: what to show for one of them.
 *   for (const link of unreadLinks(sources)) note.textContent = linkNote(link);
 *
 * Warning: a link created while the pack is open is only known the next time the pack opens.
 */
export function unreadLinks(sources) {
  const rows = [...sources],
    roots = new Set(rows.map(source => source.root));
  return rows.flatMap(source =>
    (source.links || []).filter(link => link.kind !== 'folder' || !roots.has(link.target)),
  );
}
