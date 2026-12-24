const count = (value, one, many) => value + ' ' + (value === 1 ? one : many);

/**
 * Linha de contagem do resumo "Compatibilidade da exportação", com singular e plural certos.
 *
 * @example
 * exportSeverityText(0, 2, 1); // '0 erros confirmados · 2 avisos · 1 informação de contexto'
 * @example
 * exportSeverityText(1, 1, 0); // '1 erro confirmado · 1 aviso · 0 informações de contexto'
 *
 * Avisos: zero fica no plural, como em português. O inglês sai pela tradução em src/i18n.js, que
 * reconhece as duas formas; mudar a frase aqui exige mudar a expressão de lá.
 * @param {number} errors
 * @param {number} warnings
 * @param {number} info
 * @returns {string}
 */
export const exportSeverityText = (errors, warnings, info) =>
  count(errors, 'erro confirmado', 'erros confirmados') +
  ' · ' +
  count(warnings, 'aviso', 'avisos') +
  ' · ' +
  count(info, 'informação de contexto', 'informações de contexto');

/**
 * Linha de estado do painel Problemas e Diagnósticos, com singular e plural certos.
 *
 * @example
 * problemsStatusText({ error: 1, warning: 0, info: 2 }, 3); // '1 erro · 0 avisos · 2 informações · 3 resultados'
 * @example
 * problemsStatusText({ error: 0, warning: 1, info: 1 }, 1); // '0 erros · 1 aviso · 1 informação · 1 resultado'
 *
 * Avisos: `shown` é o número de linhas depois do filtro, não a soma das gravidades. O inglês sai pela
 * tradução em src/i18n.js.
 * @param {{error: number, warning: number, info: number}} counts
 * @param {number} shown
 * @returns {string}
 */
export const problemsStatusText = (counts, shown) =>
  count(counts.error, 'erro', 'erros') +
  ' · ' +
  count(counts.warning, 'aviso', 'avisos') +
  ' · ' +
  count(counts.info, 'informação', 'informações') +
  ' · ' +
  count(shown, 'resultado', 'resultados');
