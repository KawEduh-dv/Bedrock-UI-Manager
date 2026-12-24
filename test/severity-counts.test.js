// UX-31: as contagens da Compatibilidade da exportação e do painel Problemas usam singular e plural certos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportSeverityText, problemsStatusText } from '../src/severity-counts.js';
import { InterfaceLanguage } from '../src/i18n.js';

test('resumo da exportação: singular com 1, plural com 0 e com mais de 1', () => {
  assert.equal(exportSeverityText(0, 2, 1), '0 erros confirmados · 2 avisos · 1 informação de contexto');
  assert.equal(exportSeverityText(1, 1, 3), '1 erro confirmado · 1 aviso · 3 informações de contexto');
});

test('painel Problemas: singular com 1, inclusive em resultados', () => {
  assert.equal(
    problemsStatusText({ error: 1, warning: 0, info: 1 }, 1),
    '1 erro · 0 avisos · 1 informação · 1 resultado',
  );
  assert.equal(
    problemsStatusText({ error: 2, warning: 3, info: 0 }, 5),
    '2 erros · 3 avisos · 0 informações · 5 resultados',
  );
});

test('em inglês as duas linhas saem inteiras e com plural certo', () => {
  const language = Object.create(InterfaceLanguage.prototype);
  language.locale = 'en';
  assert.equal(language.t(exportSeverityText(0, 2, 1)), '0 confirmed errors · 2 warnings · 1 context note');
  assert.equal(language.t(exportSeverityText(1, 1, 3)), '1 confirmed error · 1 warning · 3 context notes');
  assert.equal(
    language.t(problemsStatusText({ error: 1, warning: 0, info: 1 }, 1)),
    '1 error · 0 warnings · 1 note · 1 result',
  );
  assert.equal(
    language.t(problemsStatusText({ error: 2, warning: 3, info: 0 }, 5)),
    '2 errors · 3 warnings · 0 notes · 5 results',
  );
});
