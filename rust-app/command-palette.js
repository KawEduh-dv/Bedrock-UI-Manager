import { shortcutAction } from './editor-controls.js';
import { appendOreIcon } from './ore-icons-v4.js';

(() => {
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-command-palette';
  dialog.setAttribute('aria-label', 'Paleta de comandos');
  const heading = document.createElement('h2');
  heading.textContent = 'Paleta de comandos';
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Pesquisar ações…';
  input.setAttribute('aria-label', 'Pesquisar comandos');
  const results = document.createElement('div');
  results.className = 'studio-command-results';
  results.setAttribute('role', 'listbox');
  dialog.append(heading, input, results);
  document.body.append(dialog);

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'studio-palette-launcher';
  launcher.setAttribute('aria-label', 'Pesquisar comandos');
  launcher.title = 'Pesquisar comandos · Ctrl+Shift+P';
  const search = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  search.classList.add('studio-command-icon');
  search.setAttribute('viewBox', '0 0 23 23');
  search.setAttribute('aria-hidden', 'true');
  const lens = document.createElementNS(search.namespaceURI, 'path');
  lens.setAttribute('d', 'M16 16l5 5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0');
  search.append(lens);
  appendOreIcon(search, 'search', 23);
  launcher.append(search);
  launcher.addEventListener('click', open);

  function commands() {
    const seen = new Set();
    return [...document.querySelectorAll('.studio-menu-panel button[role="menuitem"]')]
      .filter(button => !button.disabled)
      .map(button => {
        const label = (button.getAttribute('aria-label') || button.textContent || '').trim()
          .replace(/\s+/g, ' ').replace(/([^\s])(Ctrl|Alt|Shift)\+/g, '$1 · $2+');
        const id = button.dataset.commandFor || label;
        const category = button.closest('.studio-menu-panel')?.getAttribute('aria-label') || '';
        return { button, id, label, category };
      })
      .filter(command => command.label && command.category && !seen.has(command.id) && seen.add(command.id));
  }

  function render() {
    const query = input.value.trim().toLocaleLowerCase();
    const matches = commands().map(command => ({
      ...command,
      score: !query ? 1 : command.label.toLocaleLowerCase().startsWith(query) ? 3
        : command.category.toLocaleLowerCase().includes(query) ? 2
          : `${command.label} ${command.category} ${command.id}`.toLocaleLowerCase().includes(query) ? 1 : 0,
    })).filter(command => command.score > 0)
      .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label)).slice(0, 40);
    results.replaceChildren();
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'studio-command-empty';
      empty.textContent = 'Nenhum comando encontrado.';
      results.append(empty);
      return;
    }
    for (const [index, command] of matches.entries()) {
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(index === 0));
      row.dataset.commandIndex = String(index);
      const name = document.createElement('span');
      name.textContent = command.label;
      const group = document.createElement('small');
      group.textContent = command.category;
      row.append(name, group);
      row.addEventListener('click', () => {
        dialog.close();
        command.button.click();
      });
      results.append(row);
    }
  }

  function open() {
    render();
    if (!dialog.open) dialog.showModal();
    input.value = '';
    render();
    input.focus();
  }

  input.addEventListener('input', render);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); dialog.close(); }
  });
  input.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    const rows = [...results.querySelectorAll('[role="option"]')];
    if (!rows.length) return;
    let index = rows.findIndex(row => row.getAttribute('aria-selected') === 'true');
    if (event.key === 'Enter') return rows[Math.max(0, index)]?.click();
    index = (index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
    rows.forEach((row, rowIndex) => row.setAttribute('aria-selected', String(rowIndex === index)));
    rows[index].scrollIntoView({ block: 'nearest' });
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  document.addEventListener('keydown', event => {
    if (!event.defaultPrevented && !document.querySelector('dialog:modal') && shortcutAction(event) === 'palette') {
      event.preventDefault();
      open();
    }
  });

  const mount = () => {
    if (launcher.isConnected) return;
    const header = document.querySelector('#app > header');
    const theme = header?.querySelector('#theme');
    if (theme) theme.before(launcher);
  };
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
  mount();
})();
