import { syntaxDiagnostic } from './diagnostic-engine.js';
import { beyondLimits } from './document-limits.js';
// O que a pessoa precisa saber de um documento que a prévia não lê. Status, prévia e aviso de
// salvar dizem a mesma coisa porque saem daqui.
export function documentProblem(document) {
  const issue = document.issues?.[0];
  if (!issue) return null;
  const { message, recommendation } = syntaxDiagnostic(issue),
    limit = beyondLimits(issue);
  return {
    limit,
    offset: issue.offset || 0,
    line: issue.line,
    column: issue.column,
    message,
    recommendation,
    place: limit ? '' : 'JSON inválido na linha ' + issue.line,
    exactPlace: limit ? '' : 'JSON inválido na linha ' + issue.line + ', coluna ' + issue.column,
  };
}
const sentence = (problem, t) =>
  (problem.place ? t(problem.place) + ': ' : '') + t(problem.message) + ' ' + t(problem.recommendation);
// Sem `data` nunca houve prévia deste documento: não dá para falar em prévia anterior.
export function previewNotice(document, t = text => text) {
  const problem = documentProblem(document);
  return (document.data ? t('Prévia anterior') + ' · ' : '') + sentence(problem, t);
}
export function statusNotice(document, t = text => text) {
  const problem = documentProblem(document);
  return [
    t('Edição visual pausada'),
    ...(problem.exactPlace ? [t(problem.exactPlace)] : []),
    t(problem.message),
    ...(document.data ? [t('última prévia válida preservada')] : []),
  ].join(' · ');
}
export const openNotice = (document, t = text => text) => sentence(documentProblem(document), t);
// D8: o texto é da pessoa e foi gravado, mas o aviso não pode sumir com o salvamento.
export function savedInvalidNotice(document, t = text => text) {
  const problem = documentProblem(document);
  return !problem || problem.limit
    ? ''
    : t(problem.place) + ': ' + t('o arquivo foi gravado assim e o jogo pode não carregar esta interface.');
}
