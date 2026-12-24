import { standaloneOreIcon } from './ore-icons-v4.js';

function directory(file) {
  const path = file.relative.replaceAll('\\', '/');
  const lastSlash = path.lastIndexOf('/');
  return lastSlash < 0 ? '' : path.slice(0, lastSlash);
}

export function textureCard(button, art, name, detail) {
  const thumbnail = document.createElement('span');
  thumbnail.className = 'ore-texture-thumb';
  thumbnail.append(art);
  const title = document.createElement('span');
  title.className = 'ore-texture-name';
  title.textContent = name;
  const metadata = document.createElement('small');
  metadata.textContent = detail;
  button.classList.add('ore-texture-card');
  button.replaceChildren(thumbnail, title, metadata);
}

export function textureImageCard(button, image, reference) {
  const path = reference.replaceAll('\\', '/');
  button.ariaLabel = reference;
  button.dataset.textureReference = reference;
  button.setAttribute('aria-pressed', 'false');
  textureCard(button, image, path.split('/').at(-1), path.split('/').slice(0, -1).join('/'));
}

export function updateTextureSelection(list, reference) {
  for (const button of list.querySelectorAll('[data-texture-reference]'))
    button.setAttribute('aria-pressed', String(button.dataset.textureReference === reference));
}

export function appendTextureFolders(list, selector, refresh, rows, { searching, source, indexedFiles }) {
  const current = selector.value;
  const childPaths = new Map();
  const collection = source === 'recent' || source === 'favorite';
  let trail = list.previousElementSibling;
  if (!trail?.classList.contains('ore-texture-path')) {
    trail = document.createElement('nav');
    trail.className = 'ore-texture-path';
    trail.ariaLabel = 'Caminho da pasta de texturas';
    list.before(trail);
    list.addEventListener('keydown', event => {
      if (!event.target.matches('.ore-texture-card')) return;
      const cards = [...list.querySelectorAll('.ore-texture-card')];
      const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
      const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? cards.length - 1
            : cards.indexOf(event.target) + shift;
      if (!Number.isFinite(next)) return;
      event.preventDefault();
      event.stopPropagation();
      cards[Math.min(cards.length - 1, Math.max(0, next))]?.focus();
    });
  }
  trail.replaceChildren();
  const navigate = (destination, focus) => {
    if (![...selector.options].some(option => option.value === destination))
      selector.add(new Option(destination, destination));
    selector.value = destination;
    refresh();
    list.scrollTop = 0;
    if (focus) {
      trail.lastElementChild?.focus({ preventScroll: true });
    }
  };
  const addCrumb = (name, destination) => {
    const crumb = document.createElement('button');
    crumb.type = 'button';
    crumb.textContent = name;
    if (destination === current) crumb.setAttribute('aria-current', 'location');
    crumb.onclick = () => navigate(destination, true);
    trail.append(crumb);
  };
  addCrumb('Raiz', '');
  if (current) {
    const parts = current.split('/');
    parts.forEach((name, index) => addCrumb(name, parts.slice(0, index + 1).join('/')));
  }

  function tile(name, destination, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ore-texture-folder';
    button.title = destination || 'Todas as pastas';
    button.ariaLabel = icon === 'folder' ? 'Abrir pasta ' + name : name;
    textureCard(
      button,
      standaloneOreIcon(icon === 'folder' ? 'abrir' : 'pasta-superior'),
      name,
      icon === 'folder' ? 'Pasta' : 'Um nível acima',
    );
    button.addEventListener('click', () => navigate(destination, true));
    return button;
  }

  if (current) {
    const parent = current.split('/').slice(0, -1).join('/');
    list.append(tile('Voltar uma pasta', parent, 'previous'));
  }

  const files = collection || searching ? rows.map(row => row.file) : indexedFiles;
  if (!collection)
    for (const file of files) {
      if (!file.relative) continue;
      const dir = directory(file);
      if (!dir || dir === current || (current && !dir.startsWith(current + '/'))) continue;
      const name = dir.slice(current ? current.length + 1 : 0).split('/')[0];
      childPaths.set(name, current ? current + '/' + name : name);
    }
  const names = [...childPaths.keys()].sort((a, b) => a.localeCompare(b));
  for (const name of names) list.append(tile(name, childPaths.get(name), 'folder'));
  list.dataset.directories = String(names.length);
  return searching || collection ? rows : rows.filter(row => directory(row.file) === current);
}
