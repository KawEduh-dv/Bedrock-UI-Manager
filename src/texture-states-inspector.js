import { commandIcon } from './workspace-chrome.js';
import { textureStateGroups } from './texture-states.js';
import { readableError } from './texture-failure.js';

export function textureStatesInspector(host, selected) {
  const groups = textureStateGroups(host.scene(), selected);
  if (!groups.length) return null;
  const section = document.createElement('details');
  section.className = 'ins-group state-textures';
  // Texturas só de imagens internas, como num stack de ícones, começam recolhidas: com muitos
  // filhos, a lista empurraria Transformação e o resto do painel para baixo (INS-023).
  const childImages = groups.every(
    group => group.kind === 'images' && group.rows.some(row => row.image.key !== selected.key),
  );
  section.open = !childImages;
  section.dataset.inspectorGroup = 'state-textures';
  section.setAttribute('aria-label', 'Texturas por estado');
  const title = document.createElement('summary');
  title.textContent = childImages
    ? 'Texturas das imagens internas · ' + groups.reduce((total, group) => total + group.rows.length, 0)
    : 'Texturas por estado';
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent =
    'Estados e imagens encontrados neste controle. Alterar um parâmetro preserva as referências que o utilizam. UV e nine-slice são mantidos.';
  const scope = document.createElement('select');
  scope.setAttribute('aria-label', 'Escopo das texturas por estado');
  for (const [value, label] of [
    ['context', 'Somente o contexto ativo'],
    ['instance', 'Instância deste contexto'],
    ['template', 'Template do projeto'],
    ['definition', 'Definição de origem (compartilhada)'],
  ])
    scope.append(new Option(label, value));
  scope.value = host.mode();
  section.append(title, hint, scope);
  const shown = [];
  const read = entry => {
    entry.reading = true;
    void host.assets
      .load(entry.reference)
      .then(bitmap => {
        if (bitmap) entry.image.src = (entry.bitmap = bitmap).src;
      })
      .catch(() => {})
      .finally(() => {
        entry.reading = false;
        entry.revision = host.assets.textureRevision(entry.reference);
      });
  };
  for (const group of groups) {
    const details = document.createElement('details');
    details.open = group === groups[0];
    details.dataset.inspectorGroup = 'textures:' + group.owner.key;
    const summary = document.createElement('summary');
    summary.textContent = group.label + ' · ' + group.rows.length + ' texturas';
    details.append(summary);
    for (const row of [...group.rows].sort((a, b) => {
      const order = [
        'default_control',
        'unchecked_control',
        'checked_control',
        'hover_control',
        'unchecked_hover_control',
        'checked_hover_control',
        'pressed_control',
      ];
      const rank = field => (order.includes(field) ? order.indexOf(field) : order.length);
      return rank(a.field) - rank(b.field);
    })) {
      const card = document.createElement('div');
      card.className = 'state-texture-row';
      card.dataset.state = row.field;
      card.dataset.image = row.image.key;
      const heading = document.createElement('strong'),
        image = document.createElement('img'),
        name = document.createElement('span'),
        chain = document.createElement('p'),
        status = document.createElement('p'),
        input = document.createElement('input'),
        target = document.createElement('select');
      heading.textContent = row.label;
      image.width = 48;
      image.height = 48;
      image.alt = 'Textura ' + row.label;
      name.textContent = (row.image.runtimeName || row.image.name).split('.').at(-1).replaceAll('_', ' ');
      name.title = (row.image.runtimeName || row.image.name) + ' · ' + row.field;
      chain.className = 'hint';
      chain.textContent = row.chain.length
        ? 'texture → ' + row.chain.join(' → ')
        : 'texture: ' + String(row.raw ?? 'binding');
      input.value = typeof row.resolved === 'string' ? row.resolved : '';
      input.setAttribute(
        'aria-label',
        'Textura ' + row.label + ' · ' + (row.image.runtimeName || row.image.name),
      );
      input.dataset.editorKey = 'state-texture:' + row.id;
      target.setAttribute('aria-label', 'Destino da textura ' + row.label);
      target.title = row.parameter || 'Textura do controle';
      if (row.parameter) target.append(new Option('Parâmetro herdado', 'parameter'));
      if (!row.variant)
        target.append(
          new Option('Textura do controle' + (row.chain.length ? ' · substituir referência' : ''), 'texture'),
        );
      const action = (label, run) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = button.ariaLabel = label;
        button.append(
          commandIcon(
            label.startsWith('Escolher')
              ? 'folder'
              : label.startsWith('Abrir no editor externo')
                ? 'external'
                : label.startsWith('Aplicar')
                  ? 'apply'
                  : label.startsWith('Pré-visualizar')
                    ? 'simulate'
                    : label.startsWith('Editar')
                      ? 'settings'
                      : 'select',
          ),
        );
        button.onclick = () =>
          Promise.resolve()
            .then(run)
            .catch(error => (status.textContent = readableError(error)));
        return button;
      };
      const apply = value => host.apply(row, value, { target: target.value, mode: scope.value });
      const use = action('Aplicar ' + row.label, () => apply(input.value)),
        choose = action('Escolher ' + row.label, () => host.browser.open({ reference: input.value, apply }));
      input.onkeydown = event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          void apply(input.value).catch(error => (status.textContent = readableError(error)));
        }
      };
      const tools = document.createElement('div');
      tools.className = 'state-texture-tools';
      tools.setAttribute('role', 'toolbar');
      tools.ariaLabel = 'Ações da imagem';
      tools.append(choose, use);
      let thumbnail = image;
      if (host.edit) {
        thumbnail = action('Editar imagem ' + row.label, () =>
          host.edit(row, { target: target.value, mode: scope.value }),
        );
        thumbnail.className = 'state-texture-edit';
        thumbnail.replaceChildren(image, commandIcon('brush'));
        thumbnail.disabled = !row.resolved || /^[#$(@]/.test(row.resolved);
      }
      const literal = row.resolved && !/^[#$(@]/.test(row.resolved);
      if (host.external && literal)
        tools.append(
          action('Abrir no editor externo · ' + row.label, async () => {
            const result = await host.external(row.resolved);
            if (result) status.textContent = result.message;
          }),
        );
      input.title = chain.textContent;
      card.append(heading, thumbnail, name, target, input, tools);
      if (row.binding) {
        input.disabled = target.disabled = choose.disabled = use.disabled = true;
        status.textContent =
          'Textura de runtime: ' +
          (row.binding.binding_name || row.binding.source_property_name || '#texture') +
          '.';
        tools.append(action('Editar dados da coleção / cenário', host.scenario));
      }
      if (host.preview && row.field !== 'image' && row.field !== 'condition')
        tools.append(action('Pré-visualizar ' + row.label, () => host.preview(row)));
      tools.append(action('Inspecionar imagem ' + row.label, () => host.select(row.image)));
      card.append(status);
      details.append(card);
      if (literal) {
        const entry = { reference: row.resolved, image, bitmap: null };
        shown.push(entry);
        read(entry);
      }
    }
    section.append(details);
  }
  // Each card follows its file while the panel stays on screen, without rebuilding anything.
  host.follow(() => {
    for (const entry of shown) {
      const bitmap = host.assets.images.get(entry.reference);
      if (bitmap?.naturalWidth) {
        if (bitmap !== entry.bitmap) entry.image.src = (entry.bitmap = bitmap).src;
        entry.revision = host.assets.textureRevision(entry.reference);
        continue;
      }
      const state = host.assets.imageStatus.get(entry.reference)?.state;
      if (['missing', 'error'].includes(state)) {
        entry.bitmap = null;
        entry.image.removeAttribute('src');
      }
      // The image of another state is not drawn, so nobody else reads it again. One that only left
      // the cache to save memory is the same image: reading it on each notice would just push it out.
      else if (!state && !entry.reading && entry.revision !== host.assets.textureRevision(entry.reference))
        read(entry);
    }
  });
  if (host.resetPreview)
    section.append(
      (() => {
        const button = document.createElement('button');
        button.title = button.ariaLabel = 'Restaurar prévia dos estados';
        button.append(commandIcon('undo'));
        button.onclick = host.resetPreview;
        return button;
      })(),
    );
  return section;
}
