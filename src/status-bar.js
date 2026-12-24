// Barra de status com severidade (UX-16).
//
// A barra recebia texto de muitos lugares e ficava sempre com a mesma cor, então um erro aparecia no
// mesmo verde de "Pronto". Agora quem sabe a gravidade chama show(texto, nível) e a cor segue o nível
// em data-severity. Qualquer outro texto escrito direto na barra (progresso, dica de arraste) volta
// ao nível neutro, para um erro antigo não deixar vermelha a mensagem seguinte.
//
// Exemplo 1, erro:
//   const status = statusBar(document.getElementById('status'));
//   status.show('Autosave · tela.json: disco cheio', 'error');
// Exemplo 2, mensagem comum escrita por código antigo:
//   document.getElementById('status').textContent = 'Indexando…'; // data-severity vira 'info'
//
// Avisos: a tradução da interface reescreve o texto depois de show(); por isso o texto traduzido
// conta como o mesmo e mantém o nível. Níveis aceitos: info, ok, warning, error.

export const statusSeverities = ['info', 'ok', 'warning', 'error'];

// true quando o texto na barra ainda é o que show() escreveu, no original ou traduzido.
export function keepsSeverity(text, shown, translate = value => value) {
  if (shown == null) return false;
  return text === shown || text === translate(shown);
}

export function statusBar(element, { translate = value => value } = {}) {
  let shown = null;
  const observer = new MutationObserver(() => {
    // A barra tem uma linha só e corta com reticências; o texto inteiro aparece ao passar o mouse.
    element.title = element.textContent;
    if (keepsSeverity(element.textContent, shown, translate)) return;
    shown = null;
    element.dataset.severity = 'info';
  });
  observer.observe(element, { childList: true, characterData: true, subtree: true });
  return {
    show(text, severity = 'info') {
      shown = text;
      element.textContent = text;
      element.dataset.severity = statusSeverities.includes(severity) ? severity : 'info';
    },
  };
}
