// Entrada do aplicativo para testes: troca a pasta Documentos do sistema antes de
// carregar main.cjs, como acontece quando o OneDrive redireciona a pasta. Assim o
// teste não depende de onde ficam os Documentos da máquina que roda a suíte.
const { app } = require('electron');
if (process.env.STUDIO_TEST_DOCUMENTS) app.setPath('documents', process.env.STUDIO_TEST_DOCUMENTS);
else {
  // Pasta redirecionada para um disco fora do ar: o Electron lança em vez de devolver o caminho.
  const getPath = app.getPath.bind(app);
  app.getPath = name => {
    if (['documents', 'pictures'].includes(name)) throw Error("Failed to get '" + name + "' path");
    return getPath(name);
  };
}
require('../main.cjs');
