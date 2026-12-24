const fs = require('node:fs/promises');
const path = require('node:path');
const { parse } = require('jsonc-parser');

// Manifest, catálogo e lista de idiomas vêm de quem fez o pack: BOM, UTF-16, comentário e vírgula
// sobrando não podem impedir a leitura. O jsonc-parser sozinho trata BOM como símbolo inválido.
function packText(bytes) {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : 'utf-8';
  return new TextDecoder(encoding).decode(bytes);
}
function parsePackJson(input) {
  const errors = [],
    text = (typeof input === 'string' ? input : packText(input)).replace(/^﻿/, ''),
    data = parse(text, errors, { allowTrailingComma: true, disallowComments: false });
  if (errors.length) throw SyntaxError('JSON inválido no pack.');
  return data;
}
const readPackJson = async file => parsePackJson(await fs.readFile(file));
// Manifest de pack tem header. Manifest quebrado também conta, para a pessoa ver o erro nele.
// Outros manifest.json, como o de um site, não fazem da pasta um pack.
async function hasPackManifest(root) {
  try {
    const data = await readPackJson(path.join(root, 'manifest.json'));
    return !!data?.header;
  } catch (error) {
    return error.name === 'SyntaxError';
  }
}
// Pasta que um arquivo solto adota como projeto: uma fonte já aberta ou a que tem manifest de pack. Pasta
// chamada ui ou textures não diz nada, porque a área de trabalho de alguém também pode ter uma.
async function packRootOf(file, known = () => false) {
  let root = path.dirname(file);
  for (let i = 0; i < 16; i++) {
    if (known(root) || (await hasPackManifest(root))) return root;
    const parent = path.dirname(root);
    if (parent === root) break;
    root = parent;
  }
  return null;
}
// Prefixo de quem abriu só uma parte de um pack. Pasta com manifest próprio é o pack inteiro, mesmo que a
// pessoa tenha dado a ele um nome como UI ou Textures.
async function folderMount(root) {
  const name = path.basename(root).toLowerCase();
  return ['ui', 'textures', 'texts'].includes(name) && !(await hasPackManifest(root)) ? name : '';
}
module.exports = { folderMount, packRootOf, parsePackJson, readPackJson };
