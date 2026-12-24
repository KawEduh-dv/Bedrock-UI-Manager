// Failures that do not come from the main process, in the same words as error-text.cjs.
export const failureText = {
  nested: 'o JSON tem níveis aninhados demais para o editor. Reduza o aninhamento e tente de novo.',
  notJson: 'o conteúdo não é um JSON válido. Corrija o texto e tente de novo.',
  unexpected: 'aconteceu um erro inesperado. Tente de novo. Se continuar, reinicie o aplicativo.',
};
// A plain Error was written for the person, and a cancellation is not a failure. Anything else
// escaped from the code: its text means nothing outside it.
export const isBug = error => !['Error', 'AbortError'].includes(error?.name);
export function plainFailure(error, { lead = 'Não concluído', file } = {}) {
  if (!isBug(error)) return error.message;
  const reason =
    error?.name === 'RangeError' && /call stack/i.test(error.message)
      ? failureText.nested
      : error?.name === 'SyntaxError' && /JSON/.test(error.message)
        ? failureText.notJson
        : failureText.unexpected;
  return lead + ': ' + reason + (file ? ' · ' + file : '');
}
// Texto técnico de um erro do código, para a pessoa copiar e mandar junto do relato.
export function technicalDetail(error) {
  if (!error || typeof error !== 'object') return String(error);
  const stack = typeof error.stack === 'string' ? error.stack.split('\n').slice(0, 8).join('\n') : '';
  const head = (error.name || 'Error') + ': ' + (error.message ?? '');
  return stack.startsWith(head) ? stack : [head, stack].filter(Boolean).join('\n');
}
// A status line about a failure: the lead says what stopped, and the text of the code never shows.
export const failureLine = (lead, error) =>
  isBug(error) ? plainFailure(error, { lead }) : lead + ': ' + error.message;
// The strip at the bottom of the window. A note goes away by itself. A failure stays until it is
// solved or dismissed, and comes back after any note that passes over it. Failures of different
// files wait in line; a failure with no key takes the place of the previous one with no key.
export class ToastArea {
  constructor(element, { delay = 6500, guard = action => action } = {}) {
    this.element = element;
    this.delay = delay;
    this.guard = guard;
    this.failures = [];
    this.timer = 0;
    // Avisos recentes, do mais antigo ao mais novo: a faixa mostra um por vez, o histórico guarda
    // os que passaram. severity: info (aviso), warning (recusado) ou error (falha).
    this.history = [];
    this.limit = 30;
    this.listeners = new Set();
  }
  record(message, severity, detail) {
    const last = this.history.at(-1);
    if (last && last.message === message && last.severity === severity) last.time = Date.now();
    else this.history.push({ message, severity, detail, time: Date.now() });
    if (this.history.length > this.limit) this.history.splice(0, this.history.length - this.limit);
    for (const listener of this.listeners) listener(this.history);
  }
  get held() {
    return this.failures.at(-1);
  }
  note(message, { severity = 'info' } = {}) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.settle(), this.delay);
    this.record(message, severity);
    this.paint(message, null, severity);
  }
  // detail: texto técnico do erro. Aparece só no botão de copiar, nunca no lugar da frase.
  hold({ key, message, actions = [], detail }) {
    clearTimeout(this.timer);
    this.failures = this.failures.filter(failure => failure.key !== key);
    const copy = detail ? [{ label: 'Copiar detalhe técnico', run: () => this.copy(detail) }] : [];
    this.failures.push({ key, message, actions: [...actions, ...copy] });
    this.record(message, 'error', detail);
    this.settle();
  }
  async copy(detail) {
    await navigator.clipboard.writeText(detail);
    this.note('Detalhe técnico copiado.');
  }
  release(key) {
    const before = this.failures.length;
    this.failures = this.failures.filter(failure => failure.key !== key);
    if (this.failures.length !== before && !this.timer) this.settle();
  }
  settle() {
    this.timer = 0;
    if (this.held) this.paint(this.held.message, this.held);
    else this.element.classList.remove('visible', 'lasting');
  }
  paint(message, failure, severity = 'info') {
    const { element } = this;
    element.textContent = message;
    element.setAttribute('data-severity', failure ? 'error' : severity);
    element.classList.add('visible');
    element.classList.toggle('lasting', !!failure);
    element.setAttribute('role', failure ? 'alert' : 'status');
    if (!failure) return;
    const row = document.createElement('span');
    row.className = 'toast-actions';
    for (const { label, run } of failure.actions) row.append(this.action(label, run));
    row.append(this.action('Fechar', () => this.release(failure.key)));
    element.append(row);
  }
  action(label, run) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = this.guard(run);
    return button;
  }
}
