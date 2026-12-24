// @electron/asar é dependência do electron-builder, não do projeto. Com o node_modules do pnpm ele só é
// alcançado por esse caminho, e fixar a pasta .pnpm com a versão quebrava a cada atualização.
const path = require('node:path');

function electronAsar() {
  const builder = path.dirname(require.resolve('electron-builder/package.json'));
  const library = path.dirname(require.resolve('app-builder-lib/package.json', { paths: [builder] }));
  return require(require.resolve('@electron/asar', { paths: [library] }));
}

module.exports = { electronAsar };
