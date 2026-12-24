import { oreIconNames, standaloneOreIcon } from './ore-icons-v4.js';
import { installOreAcervo } from './ore-acervo.js';
import {
  installOreHomeLayout,
  installOreRangeSteps,
  openOreControls,
  oreControlLabels,
} from './ore-home-layout.js';

const labels = {
  pt: [
    'Menu',
    'Editor de interface',
    'Ícones',
    'Salvar',
    'Buscar ícones',
    'Fechar',
    'Reduzir zoom',
    'Aumentar zoom',
    'Ajustar à janela',
    'Zoom da prévia',
    'Seletor de ferramentas',
  ],
  en: [
    'Menu',
    'Interface editor',
    'Icons',
    'Save',
    'Find icons',
    'Close',
    'Zoom out',
    'Zoom in',
    'Fit to window',
    'Preview zoom',
    'Tool selector',
  ],
  es: [
    'Menú',
    'Editor de interfaces',
    'Iconos',
    'Guardar',
    'Buscar iconos',
    'Cerrar',
    'Alejar',
    'Acercar',
    'Ajustar a la ventana',
    'Zoom de la vista previa',
    'Selector de herramientas',
  ],
  fr: [
    'Menu',
    'Éditeur d’interface',
    'Icônes',
    'Enregistrer',
    'Chercher des icônes',
    'Fermer',
    'Zoom arrière',
    'Zoom avant',
    'Ajuster à la fenêtre',
    'Zoom de l’aperçu',
    'Sélecteur d’outils',
  ],
  de: [
    'Menü',
    'Oberflächeneditor',
    'Symbole',
    'Speichern',
    'Symbole suchen',
    'Schließen',
    'Verkleinern',
    'Vergrößern',
    'An Fenster anpassen',
    'Vorschauzoom',
    'Werkzeugauswahl',
  ],
  it: [
    'Menu',
    'Editor di interfacce',
    'Icone',
    'Salva',
    'Cerca icone',
    'Chiudi',
    'Riduci zoom',
    'Aumenta zoom',
    'Adatta alla finestra',
    'Zoom anteprima',
    'Selettore strumenti',
  ],
  ja: [
    'メニュー',
    'インターフェースエディター',
    'アイコン',
    '保存',
    'アイコンを検索',
    '閉じる',
    '縮小',
    '拡大',
    'ウィンドウに合わせる',
    'プレビューのズーム',
    'ツール選択',
  ],
  pl: ['Menu', 'Edytor interfejsu', 'Ikony', 'Zapisz', 'Szukaj ikon', 'Zamknij', 'Pomniejsz', 'Powiększ'],
};

const element = (tag, className) => {
  const node = document.createElement(tag);
  node.className = className;
  return node;
};

function commandButton(className, icon, action) {
  const button = element('button', className);
  button.type = 'button';
  button.append(standaloneOreIcon(icon));
  button.addEventListener('click', action);
  return button;
}

function iconLibrary(words) {
  const dialog = element('dialog', 'ore-icons-dialog');
  dialog.setAttribute('aria-label', words[2]);
  const heading = element('h2', '');
  heading.textContent = words[2];
  const search = element('input', '');
  search.type = 'search';
  search.placeholder = words[4];
  search.setAttribute('aria-label', words[4]);
  const gallery = element('ul', 'ore-icon-gallery');
  for (const [command, name] of oreIconNames()) {
    const item = element('li', '');
    item.append(standaloneOreIcon(command), document.createTextNode(name));
    gallery.append(item);
  }
  search.addEventListener('input', () => {
    const filter = search.value.trim().toLocaleLowerCase();
    for (const item of gallery.children) item.hidden = !item.textContent.toLocaleLowerCase().includes(filter);
  });
  const close = commandButton('', 'close', () => dialog.close());
  close.classList.add('ore-icons-close');
  close.setAttribute('aria-label', words[5]);
  close.title = words[5];
  heading.append(close);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.append(heading, search, gallery);
  document.body.append(dialog);
  dialog.showModal();
}

function openToolSelector(host, label, closeLabel) {
  const tools = [
    [
      'select',
      host.drawControls?.selectButton ||
        document.querySelector('.studio-tool-rail [aria-orientation=vertical] > button:first-child'),
    ],
    ['image', document.querySelector('[data-draw-control=image]')],
    ['label', document.querySelector('[data-draw-control=label]')],
    ['grid', document.getElementById('grid')],
  ];
  const dialog = element('dialog', 'ore-tool-dialog');
  dialog.ariaLabel = label;
  const wheel = element('div', 'ore-tool-wheel');
  const choose = source => {
    dialog.close();
    source?.click();
  };
  const buttons = tools.map(([icon, source]) => {
    const name =
      source?.getAttribute('aria-label') || source?.labels?.[0]?.textContent.trim() || source?.title || icon;
    const button = commandButton(`ore-tool-${icon}`, icon, () => choose(source));
    const caption = element('span', 'ore-tool-caption');
    caption.textContent = name;
    button.append(caption);
    button.disabled = !source || source.disabled;
    return button;
  });
  const cancel = commandButton('ore-tool-cancel', 'close', () => dialog.close());
  cancel.title = cancel.ariaLabel = closeLabel;
  wheel.append(...buttons, cancel);
  wheel.addEventListener('keydown', event => {
    const index = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
    if (index === -1) return;
    event.preventDefault();
    buttons[index].focus();
  });
  let pending;
  function direction(event) {
    const rect = wheel.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const radius = Math.hypot(x, y);
    if (radius <= 0.35 || radius > 1) return;
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
  }
  wheel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.target.closest('.ore-tool-cancel')) return;
    pending = event.pointerId;
    wheel.setPointerCapture(pending);
  });
  wheel.addEventListener('pointermove', event => {
    if (event.pointerId !== pending) return;
    const index = direction(event);
    buttons.forEach((button, slot) => button.classList.toggle('aimed', index === slot && !button.disabled));
  });
  wheel.addEventListener('pointerup', event => {
    if (event.pointerId !== pending) return;
    const index = direction(event);
    pending = undefined;
    choose(!buttons[index]?.disabled && tools[index]?.[1]);
  });
  wheel.addEventListener('pointercancel', () => dialog.close());
  dialog.append(wheel);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
  cancel.focus();
}

export function installOreEditorLayout(host) {
  const header = document.querySelector('#app > header');
  const brand = header?.querySelector('.brand');
  const menuBar = header?.querySelector('.studio-menubar');
  const saveAction = document.getElementById('save');
  const views = document.getElementById('views');
  const viewport = document.getElementById('viewport');
  const editor = document.getElementById('editor');
  const quick = document.getElementById('preview-quick-tools');
  const canvasLabel = viewport?.querySelector('.canvas-label');
  if (
    !header ||
    !brand ||
    !menuBar ||
    !saveAction ||
    !views ||
    !viewport ||
    !editor ||
    !quick ||
    !canvasLabel
  )
    return;
  if (header.querySelector('.ore-header-leading')) return;
  installOreRangeSteps();

  const menuMarker = document.createComment('workspace menu');
  const brandMarker = document.createComment('workspace brand');
  menuBar.before(menuMarker);
  brand.before(brandMarker);
  const leading = element('div', 'ore-header-leading');
  const menu = element('details', 'ore-header-menu');
  const menuButton = element('summary', 'ore-header-menu-button');
  const menuLabel = element('span', '');
  menuButton.append(standaloneOreIcon('mobileMenu'), menuLabel);
  menu.append(menuButton);
  leading.append(menu);
  const title = element('span', 'ore-header-title');
  let words;
  const icons = commandButton('ore-header-icons', 'grid', () => iconLibrary(words));
  const acervo = installOreAcervo(host, { icons: () => iconLibrary(words) });
  const iconsLabel = element('span', '');
  icons.append(iconsLabel);
  const save = commandButton('ore-header-save', 'save', () => saveAction.click());
  const saveLabel = element('span', '');
  save.append(saveLabel);
  const hub = element('div', 'ore-menu-hub');
  const hubHeading = element('h2', '');
  hubHeading.textContent = 'Bedrock UI Manager';
  const hubClose = commandButton('ore-menu-close', 'close', () => {
    menu.open = false;
  });
  hubHeading.append(hubClose);
  hub.append(hubHeading);
  const routes = [
    ['workspace-home-open', 'home', 'Início'],
    ['crafting-studio-open', 'crafting', 'Receitas'],
    [null, 'panel', 'Editor JSON UI'],
    ['texture-library', 'image', 'Texturas'],
    ['ore-acervo-open', 'inventory', 'Acervo Bedrock'],
    ['settings', 'settings', 'Configurações'],
    ['samples', 'book', 'UIs vanilla'],
    ['reference-learning', 'book', 'Central de Aprendizado'],
  ];
  const routeButtons = routes.map(([id, icon, label]) => {
    const button = commandButton('ore-menu-route', icon, () => {
      menu.open = false;
      if (id === 'workspace-home-open') host.workspaceHome?.open();
      else if (id) document.getElementById(id)?.click();
      else host.workspaceHome?.close();
    });
    const caption = element('span', '');
    caption.textContent = label;
    button.append(caption);
    if (!id) button.classList.add('ore-menu-current');
    hub.append(button);
    return { id, label, caption, button };
  });
  const galleryRoute = commandButton('ore-menu-route', 'grid', () => {
    menu.open = false;
    iconLibrary(words);
  });
  const galleryCaption = element('span', '');
  galleryRoute.append(galleryCaption);
  hub.append(galleryRoute);
  const controlsRoute = commandButton('ore-menu-route', 'settings', () => {
    menu.open = false;
    openOreControls();
  });
  const controlsCaption = element('span', '');
  controlsRoute.append(controlsCaption);
  hub.append(controlsRoute);
  menu.append(hub);
  header.prepend(leading, title);
  const headerTail = header.querySelector(':scope > #theme, :scope > #settings');
  if (headerTail) headerTail.before(icons);
  else header.append(icons);
  header.append(save);

  const previewBar = element('div', 'ore-view-caption ore-preview-caption');
  const codeBar = element('div', 'ore-view-caption ore-code-caption');
  const fileName = element('span', 'ore-code-file');
  const codeState = element('span', 'ore-code-state');
  codeBar.append(fileName, codeState);
  viewport.before(previewBar);
  editor.before(codeBar);
  const zoom = document.getElementById('zoom');
  const desktop = matchMedia('(min-width: 721px) and (min-height: 521px)');
  const zoomText = element('button', 'ore-preview-zoom');
  zoomText.type = 'button';
  const percent = value => `${Math.round(value * 10000) / 100}%`;
  const zoomSteps = [0.025, 0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 16, 32, 64];
  function setZoom(value) {
    if (!zoom || !Number.isFinite(value) || value <= 0) return;
    const existing = [...zoom.options].find(option => Number(option.value) === value);
    let option = existing;
    if (!option) {
      option = zoom.querySelector('option[data-camera-zoom]');
      if (!option) {
        option = new Option();
        option.dataset.cameraZoom = 'true';
        zoom.append(option);
      }
      option.value = String(value);
      option.textContent = percent(value);
    }
    zoom.value = option.value;
    zoom.dispatchEvent(new Event('change', { bubbles: true }));
    syncZoom();
  }
  const stepZoom = delta => {
    if (!zoom) return;
    const selected = Number(zoom.value);
    const next = zoomSteps
      .filter(value => (delta > 0 ? value > selected + 0.0001 : value < selected - 0.0001))
      .sort((a, b) => delta * (a - b))[0];
    if (next !== undefined) setZoom(next);
  };
  const reduce = commandButton('ore-preview-step', 'zoomOut', () => stepZoom(-1));
  const enlarge = commandButton('ore-preview-step', 'zoomIn', () => stepZoom(1));
  const wheelLabel = () => words?.[10] || labels.en[10];
  const toolSelector = commandButton('ore-preview-step ore-preview-tools', 'extensions', () =>
    openToolSelector(host, wheelLabel(), words[5]),
  );
  previewBar.append(toolSelector, reduce, zoomText, enlarge);
  const fitLabel = () => words?.[8] || labels.en[8];
  const zoomLabel = () => words?.[9] || labels.en[9];
  zoomText.addEventListener('click', () => {
    if (!zoom || host.getInGame?.()) return;
    const dialog = element('dialog', 'ore-preview-zoom-dialog');
    dialog.setAttribute('aria-label', zoomLabel());
    const heading = element('h2', '');
    const close = commandButton('', 'close', () => dialog.close());
    close.title = close.ariaLabel = words[5];
    heading.append(document.createTextNode(zoomLabel()), close);
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = String(Math.min(25, Number(zoom.value) * 100));
    slider.max = String(Math.max(300, Math.ceil(Number(zoom.value) * 100)));
    slider.step = 'any';
    slider.dataset.unit = '%';
    slider.setAttribute('aria-label', zoomLabel());
    const output = element('output', 'ore-zoom-value');
    const reflect = () => {
      slider.value = String(Number(zoom.value) * 100);
      output.textContent = percent(Number(zoom.value));
      slider.setAttribute('aria-valuetext', output.textContent);
    };
    const actions = element('div', 'ore-zoom-actions');
    const fit = commandButton('', 'fit', () => {
      document.getElementById('fit')?.click();
      reflect();
    });
    fit.append(document.createTextNode(fitLabel()));
    const reset = commandButton('', 'zoomIn', () => {
      setZoom(1);
      reflect();
    });
    reset.append(document.createTextNode('100%'));
    actions.append(fit, reset);
    slider.addEventListener('input', () => {
      setZoom(Math.round(slider.valueAsNumber * 100) / 10000);
      reflect();
    });
    dialog.append(heading, output, slider, actions);
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    reflect();
    dialog.showModal();
  });

  function updateLabels() {
    const locale = document.documentElement.lang.split('-')[0];
    words = labels[locale] || labels.en;
    [menuLabel.textContent, title.textContent, iconsLabel.textContent, saveLabel.textContent] = words;
    hubClose.setAttribute('aria-label', words[5]);
    galleryCaption.textContent = words[2];
    controlsCaption.textContent = oreControlLabels()[0];
    zoomText.title = zoomText.ariaLabel = zoomLabel();
    toolSelector.title = toolSelector.ariaLabel = wheelLabel();
    for (const { id, label, caption, button } of routeButtons) {
      const action = id && document.getElementById(id);
      caption.textContent =
        action?.getAttribute('aria-label') || action?.title || action?.textContent?.trim() || label;
      button.hidden = !!id && !action;
    }
    for (const [button, label] of [
      [reduce, words[6]],
      [enlarge, words[7]],
    ]) {
      button.title = label;
      button.setAttribute('aria-label', label);
    }
  }
  let highlightedFile;
  const files = document.getElementById('files');
  function updateDocument() {
    const documentInEditor = host.getDocument?.();
    const name = documentInEditor?.name || '';
    const stats = document.getElementById('stats')?.textContent.split(' · ').at(-1) || '';
    if (fileName.textContent !== name) fileName.textContent = fileName.title = name;
    if (codeState.textContent !== stats) codeState.textContent = stats;
    codeState.dataset.valid = String(Boolean(documentInEditor?.valid));
    const path = documentInEditor?.path;
    const highlight = path ? files?.querySelector(`[data-editor-path="${CSS.escape(path)}"]`) : null;
    if (highlight !== highlightedFile) {
      highlightedFile?.removeAttribute('aria-current');
      highlight?.setAttribute('aria-current', 'true');
      highlightedFile = highlight;
    }
  }
  function syncZoom() {
    const scale = Number(zoom?.value);
    const value = scale > 0 ? percent(scale) : '';
    if (zoomText.textContent !== value) zoomText.textContent = value;
  }

  const home = installOreHomeLayout(host, {
    menuBar,
    iconLibrary: () => iconLibrary(words),
    acervo,
    syncLayout,
  });
  let lastDefaultSize;
  function syncLayout() {
    const orePalette = document.body.dataset.workspacePalette === 'ore';
    const ore = desktop.matches && orePalette;
    const homeVisible = orePalette && home?.visible();
    if (ore && host.workspace) {
      const state = host.workspace.state;
      const baseline = lastDefaultSize || { left: 250, right: 300, explorer: 200, bottom: 150, split: 50 };
      if (Object.entries(baseline).every(([key, value]) => state[key] === value)) {
        const next = {
          left: Math.round(Math.max(180, Math.min(354, innerWidth * 0.184))),
          right: Math.round(Math.max(220, Math.min(330, innerWidth * 0.172))),
          explorer: Math.round(Math.max(200, Math.min(508, innerHeight * 0.47))),
          bottom: 70,
          split: 52,
        };
        if (Object.entries(next).some(([key, value]) => state[key] !== value)) {
          lastDefaultSize = next;
          Object.assign(state, next);
          host.workspace.apply(false);
        }
      }
    }
    if (ore || homeVisible) {
      const target = homeVisible && home.wide() ? home.header : hub;
      if (menuBar.parentElement !== target) target.append(menuBar);
      const menuParent = homeVisible ? home.leading : leading;
      if (menu.parentElement !== menuParent) menuParent.prepend(menu);
      if (ore && brand.parentElement !== leading) leading.append(brand);
      if (!ore && brand.parentElement !== header) brandMarker.after(brand);
    } else {
      menu.open = false;
      if (menu.parentElement !== leading) leading.prepend(menu);
      if (menuBar.parentElement !== header) menuMarker.after(menuBar);
      if (brand.parentElement !== header) brandMarker.after(brand);
    }
    const previewHere = ore && viewport.parentElement === views;
    if (previewHere && canvasLabel.parentElement !== previewBar) {
      previewBar.prepend(canvasLabel);
      previewBar.append(quick);
    } else if (!previewHere && canvasLabel.parentElement === previewBar) {
      viewport.prepend(canvasLabel);
      viewport.append(quick);
    }
    previewBar.hidden = !previewHere;
    codeBar.hidden = !ore;
    views.classList.toggle('ore-editor-layout', previewHere);
  }
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Escape') menu.open = false;
      if (event.key === 'F10' && menuBar.parentElement === hub && !document.querySelector('dialog:modal')) {
        menu.open = true;
      }
    },
    true,
  );
  new MutationObserver(updateLabels).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  });
  const documentObserver = new MutationObserver(updateDocument);
  for (const id of ['tabs', 'stats']) {
    const region = document.getElementById(id);
    if (region) documentObserver.observe(region, { childList: true, characterData: true, subtree: true });
  }
  if (files) documentObserver.observe(files, { childList: true, subtree: true });
  new MutationObserver(syncLayout).observe(document.body, {
    attributes: true,
    attributeFilter: ['data-workspace-palette'],
  });
  new MutationObserver(syncLayout).observe(views, {
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });
  desktop.addEventListener('change', syncLayout);
  window.addEventListener('resize', syncLayout);
  new MutationObserver(() => {
    save.disabled = saveAction.disabled;
  }).observe(saveAction, { attributes: true, attributeFilter: ['disabled'] });
  if (zoom) {
    zoom.addEventListener('change', syncZoom);
    const observer = new MutationObserver(syncZoom);
    observer.observe(zoom, { childList: true, subtree: true, attributes: true });
    const canvas = host.getPreview?.()?.canvas || viewport.querySelector('canvas');
    if (canvas) observer.observe(canvas, { attributes: true, attributeFilter: ['width', 'height', 'style'] });
  }
  updateLabels();
  updateDocument();
  syncZoom();
  syncLayout();
  save.disabled = saveAction.disabled;
}
