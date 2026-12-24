import { standaloneOreIcon } from './ore-icons-v4.js';
import { homeArtwork } from './ore-acervo.js';

const strings = {
  pt: [
    'Controles da Ore UI',
    'Ícones do editor',
    'Lista',
    'Grade',
    'Configurações',
    'Fechar',
    'Escolhas independentes',
    'Escolha única',
    'Valor',
    'Marcado',
    'Livre',
    'Desativado',
  ],
  en: [
    'Ore UI controls',
    'Editor icons',
    'List',
    'Grid',
    'Settings',
    'Close',
    'Independent choices',
    'Single choice',
    'Value',
    'Checked',
    'Unchecked',
    'Disabled',
  ],
  es: [
    'Controles de Ore UI',
    'Iconos del editor',
    'Lista',
    'Cuadrícula',
    'Configuración',
    'Cerrar',
    'Opciones independientes',
    'Opción única',
    'Valor',
    'Marcado',
    'Libre',
    'Desactivado',
  ],
  fr: [
    'Contrôles Ore UI',
    'Icônes de l’éditeur',
    'Liste',
    'Grille',
    'Paramètres',
    'Fermer',
    'Choix indépendants',
    'Choix unique',
    'Valeur',
    'Coché',
    'Libre',
    'Désactivé',
  ],
  de: [
    'Ore-UI-Steuerelemente',
    'Editor-Symbole',
    'Liste',
    'Raster',
    'Einstellungen',
    'Schließen',
    'Unabhängige Auswahl',
    'Einzelauswahl',
    'Wert',
    'Ausgewählt',
    'Frei',
    'Deaktiviert',
  ],
  it: [
    'Controlli Ore UI',
    'Icone dell’editor',
    'Elenco',
    'Griglia',
    'Impostazioni',
    'Chiudi',
    'Scelte indipendenti',
    'Scelta singola',
    'Valore',
    'Selezionato',
    'Libero',
    'Disattivato',
  ],
  ja: [
    'Ore UI コントロール',
    'エディターアイコン',
    'リスト',
    'グリッド',
    '設定',
    '閉じる',
    '複数選択',
    '単一選択',
    '値',
    '選択済み',
    '未選択',
    '無効',
  ],
  pl: [
    'Kontrolki Ore UI',
    'Ikony edytora',
    'Lista',
    'Siatka',
    'Ustawienia',
    'Zamknij',
    'Niezależne wybory',
    'Jeden wybór',
    'Wartość',
    'Zaznaczone',
    'Wolne',
    'Wyłączone',
  ],
};

export const oreControlLabels = () => strings[document.documentElement.lang.split('-')[0]] || strings.en;

export function installOreRangeSteps() {
  function update(input) {
    if (!input.matches('input[type=range]')) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const step = Number(input.step || 1);
    const segments = (max - min) / step;
    if (Number.isInteger(segments) && segments > 1 && segments <= 25) {
      input.style.setProperty('--ore-range-step', `${100 / segments}%`);
    } else input.style.removeProperty('--ore-range-step');
  }
  function scan(root) {
    if (!(root instanceof Element)) return;
    update(root);
    for (const input of root.querySelectorAll('input[type=range]')) update(input);
  }
  scan(document.body);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') update(record.target);
      else for (const child of record.addedNodes) scan(child);
    }
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['type', 'min', 'max', 'step'],
  });
}

function button(icon, text, action) {
  const result = document.createElement('button');
  result.type = 'button';
  const caption = document.createElement('span');
  caption.textContent = text;
  result.append(standaloneOreIcon(icon), caption);
  result.addEventListener('click', action);
  return result;
}

export function openOreControls() {
  const labels = oreControlLabels();
  const dialog = document.createElement('dialog');
  dialog.className = 'ore-controls-dialog';
  dialog.ariaLabel = labels[0];
  const title = document.createElement('h2');
  const close = button('close', '', () => dialog.close());
  close.ariaLabel = close.title = labels[5];
  title.append(document.createTextNode(labels[0]), close);
  dialog.append(title);

  for (const type of ['checkbox', 'radio']) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = labels[type === 'checkbox' ? 6 : 7];
    group.append(legend);
    for (const [index, name] of labels.slice(9).entries()) {
      const row = document.createElement('label');
      const control = document.createElement('input');
      control.type = type;
      if (type === 'radio') control.name = 'ore-demo-choice';
      control.checked = index === 0;
      control.disabled = index === 2;
      row.append(control, document.createTextNode(name));
      group.append(row);
    }
    dialog.append(group);
  }
  const sliderGroup = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = labels[8];
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '10';
  slider.step = '1';
  slider.value = '3';
  slider.ariaLabel = labels[8];
  const output = document.createElement('output');
  const update = () => {
    output.textContent = `${slider.value} / ${slider.max}`;
  };
  slider.addEventListener('input', update);
  update();
  sliderGroup.append(legend, output, slider);
  dialog.append(sliderGroup);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
}

export function installOreHomeLayout(host, { menuBar, iconLibrary, acervo, syncLayout }) {
  const home = host.workspaceHome;
  const root = home?.root;
  const header = root?.querySelector('.studio-home-header');
  const title = header?.firstElementChild;
  const content = root?.querySelector('.studio-home-content');
  const resources = root?.querySelector('.studio-home-shortcuts > section:last-child');
  const tools = root?.querySelector('.studio-home-recent-tools');
  const list = root?.querySelector('.studio-home-cards');
  if (!header || !title || !content || !resources || !tools || !list) return null;

  const leading = document.createElement('div');
  leading.className = 'ore-home-leading';
  header.prepend(leading);
  leading.append(title);
  const settings = button('settings', '', () => {
    home.close();
    document.getElementById('settings')?.click();
  });
  settings.className = 'ore-home-settings';
  header.lastElementChild.before(settings);
  const controls = button('settings', '', openOreControls);
  const icons = button('grid', '', iconLibrary);
  controls.className = icons.className = 'ore-home-resource';
  const collection = button('inventory', 'Acervo Bedrock', acervo);
  resources.querySelector('h2')?.after(collection);
  resources.append(controls, icons);

  content.querySelector('.studio-home-intro')?.append(homeArtwork(host));

  const recentTitle = tools.querySelector('h2');
  const toggle = tools.querySelector('button');
  const heading = document.createElement('div');
  heading.className = 'ore-recent-heading';
  const count = document.createElement('span');
  count.setAttribute('aria-live', 'off');
  recentTitle.before(heading);
  heading.append(recentTitle, count);

  const refresh = () => {
    const labels = oreControlLabels();
    settings.ariaLabel = settings.title = labels[4];
    controls.lastElementChild.textContent = labels[0];
    icons.lastElementChild.textContent = labels[1];
    const asList = root.classList.contains('studio-home-list');
    toggle.lastElementChild.textContent = labels[asList ? 3 : 2];
    toggle.ariaLabel = toggle.title = labels[asList ? 3 : 2];
    toggle.setAttribute('aria-pressed', String(asList));
    const cards = list.querySelectorAll('.studio-home-card');
    const nextCount = String(cards.length);
    if (count.textContent !== nextCount) count.textContent = nextCount;
    for (const card of cards) {
      if (card.querySelector('.ore-recent-preview')) continue;
      const image = card.firstElementChild;
      if (!image) continue;
      const preview = document.createElement('span');
      preview.className = 'ore-recent-preview';
      preview.setAttribute('aria-hidden', 'true');
      image.before(preview);
      preview.append(image);
      const metadata = document.createElement('span');
      metadata.className = 'ore-recent-meta';
      for (const child of [...card.children]) if (child !== preview) metadata.append(child);
      card.append(metadata);
      const remove = card.parentElement.querySelector('.studio-home-remove');
      if (remove) remove.replaceChildren(standaloneOreIcon('close'));
    }
  };
  const wide = matchMedia('(min-width: 1101px)');
  wide.addEventListener('change', syncLayout);
  new MutationObserver(syncLayout).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(refresh).observe(list, { childList: true });
  new MutationObserver(refresh).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  });
  menuBar.addEventListener(
    'click',
    event => {
      if (root.hidden) return;
      const action = event.target.closest('button');
      if (
        action &&
        action.id !== 'workspace-home-open' &&
        !action.matches('[role=menuitemcheckbox], [role=menuitemradio]')
      )
        home.close();
    },
    true,
  );
  refresh();
  return { header, leading, wide: () => wide.matches, visible: () => !root.hidden };
}
