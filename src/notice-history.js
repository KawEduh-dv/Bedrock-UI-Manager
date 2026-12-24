// Histórico dos avisos do rodapé. A faixa de avisos mostra uma mensagem por vez e a seguinte
// substitui a anterior; este painel guarda as últimas, com o tipo e a hora, para quem perdeu
// uma delas. O detalhe técnico de uma falha só aparece no botão de copiar.

const severityLabel = { info: 'Aviso', warning: 'Recusado', error: 'Falha' };

/**
 * Botão "Avisos recentes" e o painel com a lista.
 *
 * Exemplo: `new NoticeHistory(toastArea, document.querySelector('footer'))`.
 * Exemplo: `history.open()` abre o painel já preenchido, como faz o botão.
 *
 * Avisos: lê `area.history` e se inscreve em `area.listeners`; não muda a faixa de avisos.
 * Copiar usa a área de transferência, que é a única permissão do renderer.
 * @param {import('./toast-area.js').ToastArea} area faixa de avisos com histórico
 * @param {HTMLElement} host onde o botão entra (o rodapé)
 */
export class NoticeHistory {
  constructor(area, host) {
    this.area = area;
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'notice-history-button';
    this.button.setAttribute('aria-haspopup', 'true');
    this.button.setAttribute('aria-expanded', 'false');
    this.button.onclick = () => (this.panel.hidden ? this.open() : this.close());
    this.panel = document.createElement('section');
    this.panel.className = 'notice-history';
    this.panel.setAttribute('role', 'region');
    this.panel.setAttribute('aria-label', 'Avisos recentes');
    this.panel.hidden = true;
    this.panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        this.close();
        this.button.focus();
      }
    });
    host.append(this.button);
    document.body.append(this.panel);
    area.listeners.add(() => this.update());
    this.update();
  }
  update() {
    const count = this.area.history.length;
    // O número fica num elemento próprio para o rótulo continuar traduzível.
    const label = document.createElement('span'),
      badge = document.createElement('span');
    label.textContent = 'Avisos recentes';
    badge.className = 'notice-history-count';
    badge.textContent = count ? String(count) : '';
    this.button.replaceChildren(label, badge);
    if (!this.panel.hidden) this.render();
  }
  open() {
    this.panel.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
    this.render();
  }
  close() {
    this.panel.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
  }
  render() {
    const heading = document.createElement('h2');
    heading.textContent = 'Avisos recentes';
    const list = document.createElement('ol');
    for (const entry of [...this.area.history].reverse()) {
      const item = document.createElement('li');
      item.dataset.severity = entry.severity;
      const kind = document.createElement('strong');
      kind.textContent = severityLabel[entry.severity] || severityLabel.info;
      const time = document.createElement('time');
      time.dateTime = new Date(entry.time).toISOString();
      time.textContent = new Date(entry.time).toLocaleTimeString();
      const text = document.createElement('span');
      text.textContent = entry.message;
      item.append(kind, time, text);
      if (entry.detail)
        item.append(this.action('Copiar detalhe técnico', () => this.area.copy(entry.detail)));
      list.append(item);
    }
    const empty = document.createElement('p');
    empty.textContent = 'Nenhum aviso nesta sessão.';
    const footer = document.createElement('div');
    footer.className = 'notice-history-actions';
    footer.append(
      this.action('Limpar avisos', () => {
        this.area.history.length = 0;
        this.update();
      }),
      this.action('Fechar', () => this.close()),
    );
    this.panel.replaceChildren(heading, this.area.history.length ? list : empty, footer);
  }
  action(label, run) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = this.area.guard(run);
    return button;
  }
}
