export const anchorPositions = [
  'top_left',
  'top_middle',
  'top_right',
  'left_middle',
  'center',
  'right_middle',
  'bottom_left',
  'bottom_middle',
  'bottom_right',
];
const names = [
  'Superior esquerdo',
  'Superior central',
  'Superior direito',
  'Meio esquerdo',
  'Centro',
  'Meio direito',
  'Inferior esquerdo',
  'Inferior central',
  'Inferior direito',
];
export function anchorEditor({
  node,
  apply,
  read = () => node.value,
  properties = ['anchor_from', 'anchor_to'],
  // Frases sobre quem decide a posição e ações que mudam isso; relidas a cada gravação.
  notes = () => null,
  actions = () => [],
}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'symbol-browser anchor-editor';
  dialog.setAttribute('aria-label', 'Editar âncoras');
  const title = document.createElement('h2');
  title.textContent = 'Âncoras · ' + (node.runtimeName || node.name);
  dialog.append(title);
  const note = document.createElement('div');
  note.className = 'anchor-notes';
  // apply() devolve um aviso quando a gravação não muda nada na prévia.
  const run = action => {
    try {
      error.textContent = action() || '';
    } catch (e) {
      error.textContent = e.message;
    }
    refresh();
  };
  const refresh = () => {
    const lines = notes() || [
      'anchor_from escolhe o ponto do pai; anchor_to escolhe o ponto deste controle.',
    ];
    note.replaceChildren(
      ...lines.map(line => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }),
      ...actions().map(({ label, run: act }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = () => run(act);
        return button;
      }),
    );
  };
  dialog.append(note);
  for (const property of properties) {
    const group = document.createElement('section'),
      heading = document.createElement('h3'),
      grid = document.createElement('div');
    heading.textContent = property;
    grid.className = 'anchor-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', property);
    anchorPositions.forEach((anchor, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = ['↖', '↑', '↗', '←', '·', '→', '↙', '↓', '↘'][i];
      button.title = anchor;
      button.setAttribute('aria-label', names[i] + ' · ' + property);
      button.setAttribute('aria-pressed', String((read()[property] || 'center') === anchor));
      button.onclick = () =>
        run(() => {
          const warning = apply(property, anchor);
          for (const b of grid.children) b.setAttribute('aria-pressed', String(b === button));
          return warning;
        });
      grid.append(button);
    });
    const reset = document.createElement('button');
    reset.textContent = 'Restaurar herdado · ' + property;
    reset.onclick = () =>
      run(() => {
        const warning = apply(property, undefined);
        for (const [i, b] of [...grid.children].entries())
          b.setAttribute('aria-pressed', String((read()[property] || 'center') === anchorPositions[i]));
        return warning;
      });
    group.append(heading, grid, reset);
    dialog.append(group);
  }
  const error = document.createElement('p');
  error.setAttribute('role', 'status');
  const close = document.createElement('button');
  close.textContent = 'Fechar';
  close.onclick = () => dialog.close();
  dialog.append(error, close);
  refresh();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
