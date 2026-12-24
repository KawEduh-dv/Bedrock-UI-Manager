import { dynamicTexture } from './preview-diagnostics.js';
import { canonicalTexture } from './resources.js';

const fileName = path => String(path).split(/[\\/]/).at(-1);
// Where each line starts. This runs on every image notice, so the text is gone through once for
// all the rows: a long document with many broken images took half a second per notice otherwise.
function lineStarts(text) {
  const starts = [0];
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) starts.push(at + 1);
  return starts;
}
function lineAt(starts, offset) {
  let low = 0,
    high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (starts[middle] <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}
// Where a row of the panel points. A control of another document has no place in this text.
function location(document, node, starts) {
  if (!node.editable) return { path: [], offset: 0 };
  const path = [...node.path, 'texture'],
    offset = document.offset(path) || document.offset(node.path) || 0,
    line = lineAt(starts(), offset);
  return { path, offset, line: line + 1, column: offset - starts()[line] + 1 };
}
// What is wrong with one texture of the scene, as [severity, code, message] rows.
function problems(texture, assets) {
  const rows = [],
    status = assets.imageStatus.get(texture),
    file = assets.texturePath(texture),
    sidecar = assets.brokenSidecars.get(texture),
    twins = assets.textureVariants.get(canonicalTexture(texture));
  if (status?.retrying && status.state === 'error')
    rows.push(['warning', 'texture.locked', 'A imagem ' + texture + ' não pôde ser lida. ' + status.reason]);
  else if (status?.retrying && status.stale)
    rows.push([
      'warning',
      'texture.locked',
      'A imagem ' + texture + ' não pôde ser relida e a prévia mostra a última versão boa. ' + status.reason,
    ]);
  else if (status?.state === 'error') rows.push(['error', 'texture.unreadable', status.reason]);
  else if (status?.state === 'missing') {
    const link = assets.linkFor(texture);
    rows.push([
      'warning',
      'texture.missing',
      file ? status.reason : 'Textura não encontrada nas fontes de recursos: ' + texture,
    ]);
    if (link && !file)
      rows.push([
        'warning',
        'texture.link',
        'A textura ' +
          texture +
          ' fica em ' +
          link.relative +
          ', que é um link para outra pasta, e o app não lê links. Veja o que fazer em Recursos.',
      ]);
  }
  if (sidecar)
    rows.push([
      'warning',
      'texture.sidecar',
      'Os metadados da imagem ' +
        texture +
        ' têm um erro de JSON e foram ignorados, então o nine-slice não vale. Corrija ' +
        sidecar.path +
        '.',
    ]);
  if (twins)
    rows.push([
      'warning',
      'compatibility.texture-extensions',
      'A textura ' +
        texture +
        ' tem mais de um arquivo: ' +
        [...twins.values()].map(fileName).join(', ') +
        '. A prévia abre ' +
        fileName(file) +
        ', mas o jogo pode escolher outro. Mantenha um só ou confira no Minecraft.',
    ]);
  return rows;
}
/**
 * The rows of the Diagnostics panel about the textures of a scene: images that did not open, a
 * sidecar with broken JSON, a file behind a link and a name with two extensions. Only the scene
 * knows these, because they depend on reading the files, so they are not part of the analysis of
 * the text. One texture gives one row per problem, however many controls use it.
 *
 * Example: list what the current scene has to say.
 *   const rows = textureIssues(doc(), scene, assets);
 *
 * Example: tell whether the list changed since the last time.
 *   const key = rows.map(row => row.message).join('\n');
 *
 * Warning: a texture only has a state after a read, so an image that never loaded gives no row.
 * The text analysis still reports a path that is not in the sources, with this same message.
 */
export function textureIssues(document, scene, assets) {
  const issues = [],
    seen = new Set();
  let known;
  const starts = () => (known ??= lineStarts(document.text));
  for (const node of scene.items) {
    const texture = node.value?.texture;
    if (typeof texture !== 'string' || !texture || dynamicTexture(texture)) continue;
    const key = assets.imageKey(texture);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [severity, code, message] of problems(texture, assets))
      issues.push({ severity, code, category: 'texture', message, ...location(document, node, starts) });
  }
  return issues;
}
