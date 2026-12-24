// Fontes carregadas em tempo de execução. Ficam aqui, longe da interface, porque o worker de preparação
// precisa delas: ele mede o texto em outro contexto e não enxerga as fontes da janela.
export const runtimeFonts = new Map();
export const runtimeFontSources = () =>
  [...runtimeFonts].map(([family, data]) => ({ family, data: data.slice().buffer }));
