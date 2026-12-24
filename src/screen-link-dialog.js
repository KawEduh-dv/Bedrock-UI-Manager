import { linkedScreenText, screenOperations } from './screen-link.js';

const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
const choice = (label, options) => {
  const row = node('label'),
    select = node('select');
  row.className = 'field';
  select.setAttribute('aria-label', label);
  select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
  row.append(node('span', label), select);
  return { row, select };
};
// host: screens e controls vêm de screen-link.js, preferred é a UI em foco, current(relative) devolve o
// texto do arquivo da tela no pack, e apply(link, text) grava.
export function openScreenLinkDialog(host) {
  const dialog = node('dialog'),
    ui = choice(
      'UI do pack',
      host.controls.map((row, index) => [String(index), row.namespace + '.' + row.control]),
    ),
    screen = choice(
      'Tela do jogo',
      host.screens.map(row => [row.relative, row.label]),
    ),
    target = choice('Controle da tela', []),
    position = choice(
      'Posição',
      screenOperations.map(row => [row.value, row.label]),
    ),
    preview = node('pre'),
    problem = node('p'),
    actions = node('div'),
    cancel = node('button', 'Cancelar'),
    apply = node('button', 'Ligar à tela');
  dialog.className = 'studio-tool screen-link-dialog';
  dialog.setAttribute('aria-label', 'Ligar a uma tela do jogo');
  problem.className = 'new-pack-problem';
  problem.setAttribute('role', 'alert');
  actions.className = 'new-pack-actions';
  apply.className = 'primary';
  for (const button of [cancel, apply]) button.type = 'button';
  const preferred = host.controls.findIndex(
    row => row.namespace === host.preferred?.namespace && row.control === host.preferred?.control,
  );
  ui.select.value = String(Math.max(0, preferred));
  const link = () => ({
    ...host.controls[Number(ui.select.value)],
    relative: screen.select.value,
    target: target.select.value,
    operation: position.select.value,
  });
  const showTargets = () => {
    const row = host.screens.find(item => item.relative === screen.select.value);
    target.select.replaceChildren(...row.targets.map(name => new Option(name, name)));
    target.select.value = row.target;
  };
  const showPreview = () => {
    problem.textContent = '';
    apply.disabled = false;
    try {
      const next = link();
      preview.textContent = next.relative + '\n\n' + linkedScreenText(host.current(next.relative), next);
    } catch (error) {
      preview.textContent = '';
      problem.textContent = error.message;
      apply.disabled = true;
    }
  };
  screen.select.onchange = () => {
    showTargets();
    showPreview();
  };
  for (const row of [ui, target, position]) row.select.onchange = showPreview;
  cancel.onclick = () => dialog.close();
  apply.onclick = async () => {
    apply.disabled = true;
    try {
      const next = link();
      await host.apply(next, linkedScreenText(host.current(next.relative), next));
      dialog.close();
    } catch (error) {
      problem.textContent = error.message;
    } finally {
      apply.disabled = false;
    }
  };
  actions.append(cancel, apply);
  dialog.append(
    node('h2', 'Ligar a uma tela do jogo'),
    node(
      'p',
      'Para a UI aparecer no jogo, uma tela precisa abrir essa UI. Este assistente grava no pack um arquivo com o nome da tela, só com o trecho modifications, na forma que a wiki mostra. O arquivo vanilla não muda.',
    ),
    node('p', 'Ainda não validado no jogo: depois de exportar, abra a tela no Minecraft para conferir.'),
    ui.row,
    screen.row,
    target.row,
    position.row,
    preview,
    problem,
    actions,
  );
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  showTargets();
  showPreview();
  dialog.showModal();
  return dialog;
}
