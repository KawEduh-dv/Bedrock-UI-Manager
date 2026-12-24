import { standaloneOreIcon } from './ore-icons-v4.js';

function directory(row) {
  const path = row.file.relative.replaceAll('\\', '/');
  const lastSlash = path.lastIndexOf('/');
  return lastSlash < 0 ? '' : path.slice(0, lastSlash);
}

export function appendTextureFolders(list, selector, refresh, rows, searching) {
  const current = selector.value;
  const allInTextures = rows.length && rows.every(row => /^(?:textures\/)/.test(row.file.relative));
  const prefix = current || (allInTextures ? 'textures' : '');
  const childPaths = new Map();

  function tile(name, destination, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ore-texture-folder';
    button.title = destination || 'Todas as pastas';
    const caption = document.createElement('span');
    caption.textContent = name;
    button.append(standaloneOreIcon(icon), caption);
    button.addEventListener('click', () => {
      if (![...selector.options].some(option => option.value === destination))
        selector.add(new Option(destination, destination));
      selector.value = destination;
      refresh();
      list.scrollTop = 0;
      selector.focus({ preventScroll: true });
    });
    return button;
  }

  if (current) {
    const parent = current.split('/').slice(0, -1).join('/');
    list.append(tile('Voltar uma pasta', parent || '', 'previous'));
  }

  for (const row of rows) {
    const dir = directory(row);
    if (!dir || dir === prefix || (prefix && !dir.startsWith(prefix + '/'))) continue;
    const name = dir.slice(prefix ? prefix.length + 1 : 0).split('/')[0];
    childPaths.set(name, prefix ? prefix + '/' + name : name);
  }
  const names = [...childPaths.keys()].sort((a, b) => a.localeCompare(b));
  for (const name of names) list.append(tile(name, childPaths.get(name), 'folder'));
  return current && !searching ? rows.filter(row => directory(row) === current) : rows;
}
