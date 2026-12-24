import './vanilla-library.css';
// Aviso persistente de que nenhuma base vanilla foi encontrada. Não é modal: a
// pessoa ainda pode abrir um pack próprio sem resolver isso primeiro.
export class VanillaBaseNotice {
  constructor(host) {
    this.host = host;
    this.root = null;
  }
  // unreadable: a pasta foi achada, mas a leitura falhou (UX-36); o motivo já vai para a lista de erros.
  show({ tried = [], unreadable = false } = {}) {
    this.hide();
    const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      return node;
    };
    const root = el('aside');
    root.id = 'vanilla-base-notice';
    root.className = 'vanilla-base-notice';
    root.setAttribute('role', 'alert');
    const failure = el('p');
    failure.className = 'vanilla-base-failure';
    failure.hidden = true;
    const action = (label, run, className = '') => {
      const button = el('button', label);
      button.type = 'button';
      button.className = className;
      button.onclick = async () => {
        failure.hidden = true;
        try {
          if (await run()) this.hide();
        } catch (error) {
          failure.textContent = error.message;
          failure.hidden = false;
        }
      };
      return button;
    };
    const actions = el('div');
    actions.className = 'vanilla-base-actions';
    actions.append(
      action('Escolher pasta', () => this.host.choose(), 'primary'),
      action('Instalar biblioteca', async () => {
        await this.host.install();
        return false;
      }),
      action('Agora não', () => true),
    );
    root.append(
      el('h2', unreadable ? 'Base vanilla encontrada, mas não pôde ser lida' : 'Base vanilla não encontrada'),
      el(
        'p',
        'Sem os arquivos originais do Minecraft, a prévia mostra texturas xadrez e as telas do jogo não abrem. Escolha a pasta bedrock-samples neste computador ou instale a biblioteca oficial.',
      ),
      failure,
      actions,
    );
    if (tried.length) {
      const details = el('details'),
        list = el('ul');
      list.setAttribute('data-user-content', 'true');
      list.append(...tried.map(folder => el('li', folder)));
      details.append(el('summary', 'Pastas verificadas'), list);
      root.append(details);
    }
    document.body.append(root);
    this.root = root;
    return root;
  }
  hide() {
    this.root?.remove();
    this.root = null;
  }
}
