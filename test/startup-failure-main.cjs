// Entrada de teste: faz a inicialização falhar antes de a janela existir e grava o que a pessoa veria.
const fs = require('node:fs');
const { dialog } = require('electron');
const { VanillaLibrary } = require('../vanilla-library.cjs');
const clean = VanillaLibrary.prototype.cleanInterrupted;
let cleaning = false;
VanillaLibrary.prototype.cleanInterrupted = function (...args) {
  cleaning = true;
  return clean.apply(this, args);
};
dialog.showErrorBox = (title, text) => {
  // O diálogo real segura o processo até a pessoa clicar em OK. Sair na hora não acontece de verdade, e
  // app.exit bem no início, com o Electron ainda subindo, cai em violação de acesso em parte das vezes.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  fs.writeFileSync(
    process.env.STUDIO_TEST_STARTUP_ERROR,
    title + '\n' + text + (cleaning ? '\nlimpeza em andamento' : ''),
  );
};
require('../settings-store.cjs').loadResourceSettings = async () => {
  throw Error('falha simulada na inicialização');
};
require('../main.cjs');
