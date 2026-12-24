// Valor digitado num campo do Inspector que ainda não virou edição do documento.
// O campo só confirma no evento change, que o navegador dispara ao perder o foco.
// Até lá o valor existe apenas na tela, e Ctrl+S ou fechar a janela o perderiam.
//
// Só contam campos de texto com jeito de confirmar: o handler de change ou, quando
// o campo tem botão Aplicar próprio, confirmEdit. Busca e filtros não têm nenhum dos
// dois, então nunca viram trabalho pendente.
const typed = field =>
  (field?.tagName === 'INPUT' && !['checkbox', 'radio'].includes(field.type)) ||
  field?.tagName === 'TEXTAREA';

export class PendingFieldEdit {
  constructor({ accepts = () => true, context = () => null, changed = () => {} } = {}) {
    this.accepts = accepts;
    this.currentContext = context;
    this.changed = changed;
    this.baselines = new WeakMap();
    this.edit = null;
    this.confirming = null;
  }
  bind(target) {
    target.addEventListener('focusin', event => this.focused(event.target));
    target.addEventListener('input', event => this.edited(event.target));
    // A captura vem antes do handler do campo e a bolha, depois: o intervalo
    // entre as duas é o tempo em que o dono do campo pode recusar o valor.
    target.addEventListener('change', event => this.confirmStarted(event.target), true);
    target.addEventListener('change', event => this.confirmFinished(event.target));
    target.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.revert(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    });
    return this;
  }
  tracked(field) {
    return (
      typed(field) &&
      (typeof field.onchange === 'function' || typeof field.confirmEdit === 'function') &&
      this.accepts(field)
    );
  }
  get pending() {
    return !!this.edit?.field.isConnected;
  }
  get field() {
    return this.pending ? this.edit.field : null;
  }
  get context() {
    return this.edit?.context;
  }
  focused(field) {
    // Valor recusado segue pendente: a comparação continua sendo com o valor de antes.
    if (this.tracked(field) && this.edit?.field !== field) this.baselines.set(field, field.value);
  }
  edited(field) {
    if (!this.tracked(field)) return;
    const baseline = this.baselines.get(field);
    if (baseline !== undefined && field.value === baseline) {
      if (this.edit?.field === field) this.edit = null;
    } else if (this.edit?.field !== field) this.edit = { field, context: this.currentContext() };
    else this.edit.rejected = false;
    this.changed();
  }
  confirmStarted(field) {
    if (this.edit?.field !== field || field.confirmEdit) return;
    this.edit.attempted = true;
    this.edit.rejected = false;
    this.confirming = this.edit;
  }
  confirmFinished(field) {
    const edit = this.confirming;
    if (edit?.field !== field) return;
    this.confirming = null;
    this.settle(edit);
  }
  // O valor aceito vira a base do campo: voltar ao texto de antes é uma edição nova.
  settle(edit) {
    if (!edit.rejected) {
      this.baselines.set(edit.field, edit.field.value);
      if (this.edit === edit) this.edit = null;
    }
    this.changed();
  }
  // O dono do campo não aceitou o valor: ele segue pendente até a pessoa corrigir.
  reject() {
    if (this.confirming) this.confirming.rejected = true;
  }
  // Esc no campo com valor por gravar: o texto volta ao de antes do foco e o evento input
  // devolve a prévia ao documento. Devolve false quando não havia nada a desfazer.
  revert(field) {
    if (this.edit?.field !== field || this.confirming) return false;
    const baseline = this.baselines.get(field);
    if (baseline === undefined) return false;
    field.value = baseline;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    if (this.edit?.field === field) this.discard();
    return true;
  }
  // A pessoa desistiu do valor: o campo deixa de contar como pendente.
  discard() {
    if (!this.edit) return;
    this.edit = null;
    this.changed();
  }
  // Devolve false quando o valor continua só na tela. Campo com botão Aplicar só
  // aplica sozinho quando a pessoa pediu para salvar (explicit): perder o foco ou
  // redesenhar o painel não pode gravar um texto que ainda não foi aplicado. Valor
  // já recusado também espera esse pedido: redesenhar não repete o aviso nem a pergunta.
  commit({ explicit = false } = {}) {
    const edit = this.edit;
    if (!edit || this.confirming) return true;
    const { field } = edit;
    if (!field.isConnected) {
      this.edit = null;
      this.changed();
      return true;
    }
    if (field.confirmEdit) return explicit ? this.confirmExplicit(edit) : false;
    if (edit.rejected && !explicit) return false;
    edit.attempted = false;
    // O blur faz o navegador disparar change uma única vez. Sem foco na página ele
    // não dispara, e a confirmação precisa acontecer do mesmo jeito.
    if (field.ownerDocument.activeElement === field) field.blur();
    if (this.edit === edit && !edit.attempted) field.dispatchEvent(new Event('change', { bubbles: true }));
    return this.edit !== edit;
  }
  // Botão Aplicar ou atalho do próprio campo: o mesmo caminho de salvar, para o valor
  // deixar de contar como pendente mesmo com o campo ainda na tela.
  confirm(field) {
    if (this.edit?.field === field) return this.confirmExplicit(this.edit);
    field.confirmEdit();
    return true;
  }
  confirmExplicit(edit) {
    edit.rejected = false;
    this.confirming = edit;
    try {
      edit.field.confirmEdit();
    } finally {
      this.confirming = null;
    }
    this.settle(edit);
    return this.edit !== edit;
  }
}

// Campo cujo texto precisa ser JSON. O erro do navegador vem em inglês e não diz o que fazer.
export function parseFieldJSON(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw Error('O texto não é um JSON válido. Corrija o campo ou desfaça a edição.');
  }
}
