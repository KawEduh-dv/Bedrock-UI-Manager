import { commandIcon } from './workspace-chrome.js';
import { animationResetChoices } from './animation-reset-policy.js';

export function animationEventDialog(host, track) {
  const owner = host.document(),
    revision = owner.revision;
  if (!track?.reference || !track.target)
    throw Error('Edite e aplique um keyframe ao destino antes de configurar seu evento.');
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool animation-event-dialog';
  dialog.ariaLabel = 'Reproduzir por evento';
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const search = el('input'),
    source = el('select'),
    when = el('select'),
    reset = el('select'),
    status = el('p'),
    mappingHint = el('p');
  search.type = 'search';
  search.ariaLabel = search.placeholder = 'Buscar botão de origem';
  source.ariaLabel = 'Botão que inicia a animação';
  when.ariaLabel = 'Mapeamento de entrada';
  reset.ariaLabel = 'Evento de fechamento ou reset';
  status.role = 'status';
  let picking = false;
  reset.add(new Option('Sem evento extra de reset', ''));
  const resetChoices = animationResetChoices(track, host.scene(), host.registry);
  for (const option of resetChoices.options) reset.add(new Option(option.label, option.event));
  reset.value = resetChoices.selected;
  const action = (label, icon, run) => {
    const button = el('button');
    button.type = 'button';
    button.title = button.ariaLabel = label;
    button.append(commandIcon(icon));
    button.onclick = run;
    return button;
  };
  const apply = action('Conectar botão à animação', 'apply', () => {
    try {
      if (host.document() !== owner || owner.revision !== revision)
        throw Error('O documento mudou. Reabra a conexão para revisar os controles.');
      const scene = host.scene(),
        button = scene.items.find(node => node.key === source.value),
        target = scene.items.find(node => node.key === track.target.key);
      if (!button || !target) throw Error('Origem ou destino não está disponível nesta composição.');
      const options =
        button.value.type === 'toggle'
          ? { trigger: when.value }
          : {
              mappingType: when.value,
              input: when.value === 'focused' ? 'button.menu_ok' : 'button.menu_select',
            };
      options.resetEvent = reset.value || null;
      const plan = host.connect(button, target, track.reference, options);
      dialog.close();
      host.connected?.(plan, target);
    } catch (error) {
      status.textContent = error.message;
    }
  });
  const refreshWhen = () => {
    const selected = when.value,
      toggle = host.scene().items.find(node => node.key === source.value)?.value.type === 'toggle';
    when.replaceChildren();
    for (const [id, label] of toggle
      ? [
          ['on', 'Ao ativar · validação nativa pendente'],
          ['off', 'Ao desativar · validação nativa pendente'],
        ]
      : [
          ['pressed', 'Pressed · pressionar / selecionar'],
          ['focused', 'Focused · confirmar com foco'],
        ])
      when.add(new Option(label, id));
    if ([...when.options].some(option => option.value === selected)) when.value = selected;
    mappingHint.textContent = toggle
      ? 'Eventos ao ativar/desativar dependem do contexto do toggle; a simulação não comprova sua emissão no Minecraft.'
      : 'Focused usa button.menu_ok com foco; não significa passar o mouse nem receber foco automaticamente.';
  };
  source.onchange = refreshWhen;
  const filter = () => {
    const previous = source.value || host.sourceKey,
      query = search.value.toLocaleLowerCase();
    source.replaceChildren();
    for (const node of host.scene().items)
      if (
        ['button', 'toggle'].includes(node.value.type) &&
        (node.runtimeName || node.name).toLocaleLowerCase().includes(query)
      )
        source.add(new Option(node.runtimeName || node.name, node.key));
    if ([...source.options].some(option => option.value === previous)) source.value = previous;
    apply.disabled = !source.options.length;
    status.textContent = apply.disabled ? 'Nenhum botão encontrado na composição atual.' : '';
    refreshWhen();
  };
  search.oninput = filter;
  const label = el('label', 'Ao pressionar');
  label.append(source);
  const footer = el('footer');
  footer.append(
    apply,
    action('Cancelar conexão de evento', 'close', () => dialog.close()),
  );
  const whenField = el('label', 'Mapeamento de entrada'),
    resetField = el('label', 'Evento de fechamento ou reset');
  whenField.append(when);
  resetField.append(reset);
  dialog.append(
    el('h2', 'Reproduzir por evento'),
    el('p', track.name + ' → ' + (track.target.runtimeName || track.target.name)),
    search,
    label,
    whenField,
    mappingHint,
    resetField,
    el(
      'p',
      'Novas animações são reiniciáveis por padrão. O reset exportado exige um evento real; se nenhum for identificado, não é inventado um evento de saída. Controles destruídos por destroy_at_end não são recriados por um reset.',
    ),
    el(
      'p',
      'O evento do botão será ligado a uma cópia local desta animação, somente neste destino. Outros usos da definição serão preservados. A execução no Minecraft ainda exige validação.',
    ),
    status,
    footer,
  );
  if (host.pickControl) {
    const pick = action('Escolher origem no preview', 'select', async () => {
      picking = true;
      dialog.close();
      try {
        const node = await host.pickControl({ types: ['button', 'toggle'] });
        if (node) {
          search.value = '';
          filter();
          source.value = node.key;
          refreshWhen();
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        picking = false;
        if (dialog.isConnected) dialog.showModal();
      }
    });
    label.append(pick);
  }
  // O evento close chega depois de dialog.close(). Se a escolha já terminou, o diálogo voltou a abrir.
  dialog.addEventListener('close', () => {
    if (!picking && !dialog.open) dialog.remove();
  });
  document.body.append(dialog);
  filter();
  dialog.showModal();
  return dialog;
}
