// D31: gravar numa definição usada em vários lugares muda todos esses lugares. Gesto,
// seta ou campo do Inspector perguntam antes; cancelar não grava nada. O fluxo é o mesmo
// da cópia herdada (D12): a gravação lança `shared-consent`, quem chamou mostra a
// pergunta e, com o sim, repete a operação dentro de `withSharedConsent`.
let sharedConsent = 0;
/**
 * Roda `run` com a mudança em todos os usos já aceita.
 *
 * Exemplo: `withSharedConsent(() => writeNodeNow(node, { offset: [4, 0] }))` depois do sim.
 * Exemplo: `withSharedConsent(() => withCopyConsent(run))` quando as duas perguntas tiveram sim.
 *
 * Aviso: o aceite vale só durante `run`; a próxima gravação pergunta de novo.
 * Aviso: não use para pular a pergunta sem que a pessoa tenha respondido.
 */
export function withSharedConsent(run) {
  sharedConsent++;
  try {
    return run();
  } finally {
    sharedConsent--;
  }
}
export const sharedConsentGiven = () => sharedConsent > 0;
/**
 * Erro que pede a pergunta antes de mudar todos os usos de uma definição.
 *
 * Exemplo: `throw sharedEditError({ uses: 8, key: 'estado/rotulo', document })`.
 * Exemplo: `if (error.code === 'shared-consent') sharedEditDialog(button, error, { apply })`.
 *
 * Aviso: `uses` precisa ser maior que 1; com um uso só não há o que perguntar.
 * Aviso: `properties` é só para mostrar; a gravação de verdade acontece de novo no sim.
 */
export function sharedEditError({ uses, key, document, properties, names = [] }) {
  return Object.assign(
    Error('Esta definição é usada em vários lugares. Confirme para mudar todos eles ou cancele a edição.'),
    { code: 'shared-consent', uses, key, document, properties, names },
  );
}
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export function sharedEditDialog(button, error, { apply, cancel }) {
  const dialog = element('dialog');
  dialog.className = 'operation-preview';
  dialog.setAttribute('aria-label', 'Mudar todos os usos');
  const close = () => {
      dialog.close();
      dialog.remove();
    },
    giveUp = () => {
      close();
      cancel?.();
    };
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    giveUp();
  });
  // Frases fixas, para a tradução alcançar; números e nomes vão no quadro abaixo.
  const detail = [
    error.uses + ' × ' + (error.key || ''),
    error.document?.name || '',
    ...error.names.slice(0, 30),
  ].filter(Boolean);
  dialog.append(
    element('h2', 'Mudar todos os usos desta definição?'),
    element(
      'p',
      'A alteração entra na definição, e todos os lugares que a usam mudam juntos. Ctrl+Z desfaz.',
    ),
    element('pre', detail.join('\n')),
    ...(error.properties ? [element('pre', JSON.stringify(error.properties, null, 2))] : []),
    button('Mudar todos os usos', () => {
      close();
      apply();
    }),
    button('Cancelar', giveUp),
  );
  document.body.append(dialog);
  dialog.showModal();
}
