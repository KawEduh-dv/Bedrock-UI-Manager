const fs = require('node:fs/promises');
const path = require('node:path');

// Grava o pack numa pasta com o nome dele. Pasta que já existe só serve vazia: criar pack nunca escreve
// por cima de nada, e uma falha no meio não deixa pack pela metade.
async function createPack({ parent, name, description, ui, tool }) {
  if (typeof name !== 'string' || !name.trim()) throw Error('Dê um nome ao pack.');
  const { newPackFiles, packFolderName } = await import('./new-pack.mjs'),
    root = path.join(parent, packFolderName(name)),
    files = newPackFiles({ name, description, ui, tool });
  await fs.mkdir(root, { recursive: true }).catch(error => {
    if (error.code !== 'EEXIST') throw error;
    throw Error('Já existe um arquivo com esse nome: ' + root + '. Escolha outro nome ou outra pasta.', {
      cause: error,
    });
  });
  if ((await fs.readdir(root)).length)
    throw Error(
      'Já existe uma pasta com esse nome e ela tem arquivos: ' +
        root +
        '. Escolha outro nome ou outra pasta.',
    );
  try {
    await fs.mkdir(path.join(root, 'textures', 'ui'), { recursive: true });
    await fs.mkdir(path.join(root, 'ui'), { recursive: true });
    for (const file of files)
      await fs.writeFile(path.join(root, ...file.relative.split('/')), file.text, { flag: 'wx' });
  } catch (error) {
    for (const entry of await fs.readdir(root))
      await fs.rm(path.join(root, entry), { recursive: true, force: true });
    throw error;
  }
  return { root, ui: path.join(root, ...files.at(-1).relative.split('/')) };
}
module.exports = { createPack };
