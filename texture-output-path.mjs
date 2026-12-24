// What every image path inside a pack has to respect: stay in the pack and be a name the disk
// accepts. Accents and spaces are fine, because the file system and the references take them.
function checkPackPath(relative) {
  if (relative.length > 240 || relative.startsWith('/') || /[\x00-\x1f<>:"|?*]/.test(relative))
    throw Error('Use um caminho relativo dentro do pack.');
  const parts = relative.split('/');
  if (
    parts.some(
      part =>
        !part ||
        part === '.' ||
        part === '..' ||
        part !== part.trim() ||
        /[. ]$/.test(part) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part),
    )
  )
    throw Error('Nome de arquivo ou pasta inválido.');
}
export function textureOutputPath(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw Error('Caminho da imagem inválido.');
  let relative = value.replaceAll('\\', '/');
  checkPackPath(relative);
  const name = relative.split('/').at(-1);
  if (name.includes('.') && !/\.png$/i.test(name)) throw Error('Salve a textura no formato PNG.');
  if (!/\.png$/i.test(relative)) relative += '.png';
  if (relative.split('/').at(-1).length <= 4) throw Error('Informe um nome para a imagem.');
  return relative.slice(0, -4);
}
/**
 * Validates the path of a file that goes into the textures folder of a pack and returns it with
 * forward slashes. It follows the same rule as `textureOutputPath`, which is for the textures the
 * editor writes, so a name accepted in one place is accepted in the others.
 *
 * Example: the destination of an image the person chose.
 *   textureFilePath('textures\\ui\\botão azul.png'); // 'textures/ui/botão azul.png'
 *
 * Example: limit the extensions of this call.
 *   textureFilePath('textures/ui/nove.json', /\.(png|jpe?g|tga)$/i); // throws
 *
 * Warning: this only reads the text of the path. A link in the middle of it can still lead out of
 * the pack, so whoever writes the file has to check the real folder too.
 */
export function textureFilePath(value, extensions = /\.(png|jpe?g|tga|json)$/i) {
  if (typeof value !== 'string') throw Error('Caminho da imagem inválido.');
  const relative = value.replaceAll('\\', '/');
  checkPackPath(relative);
  if (!/^textures\//i.test(relative) || !extensions.test(relative))
    throw Error('Use um caminho dentro de textures/, como textures/ui/minha_imagem.png.');
  return relative;
}
