// Abre o main.cjs pedido com a caixa de erro gravada em arquivo: um diálogo de verdade travaria o teste.
//
//   STUDIO_TEST_MAIN        caminho do main.cjs
//   STUDIO_TEST_ERROR_FILE  arquivo que recebe o título e o texto do erro
//   STUDIO_TEST_BREAK_LOAD  1 faz o protocolo próprio falhar, como uma interface que não carrega
const { dialog, protocol } = require('electron');
const fs = require('node:fs');

dialog.showErrorBox = (title, content) =>
  fs.writeFileSync(process.env.STUDIO_TEST_ERROR_FILE, JSON.stringify({ title, content }));
if (process.env.STUDIO_TEST_BREAK_LOAD === '1') {
  const handle = protocol.handle.bind(protocol);
  protocol.handle = scheme => handle(scheme, () => Response.error());
}
require(process.env.STUDIO_TEST_MAIN);
