import { commandIcon } from './workspace-chrome.js';
const text = (tag, value) => {
  const n = document.createElement(tag);
  if (value !== undefined) n.textContent = value;
  return n;
};
const normalize = value =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
// Visibility is keyed by the concrete preview instance, not a global #visible.
// The full hidden catalog is requested only when this section is open/refreshed.
export class ControlVisibilitySimulation {
  constructor(panel, host) {
    this.host = host;
    this.limit = 60;
    this.root = text('details');
    this.root.className = 'sim-control-visibility';
    this.root.dataset.simulation = 'control-visibility';
    const summary = text('summary', 'Visibilidade por elemento');
    summary.prepend(commandIcon('eye'));
    this.root.append(summary);
    this.search = text('input');
    this.search.type = 'search';
    this.search.placeholder = 'Buscar elemento';
    this.search.ariaLabel = 'Buscar elemento na simulação de visibilidade';
    this.search.oninput = () => {
      this.limit = 60;
      this.refresh();
    };
    this.rows = text('div');
    this.rows.className = 'sim-visibility-list';
    this.note = text('p', 'Somente prévia. Mostrar um elemento não força a visibilidade dos filhos.');
    this.note.className = 'hint';
    this.root.append(this.note, this.search, this.rows);
    panel.prepend(this.root);
    this.root.addEventListener('toggle', () => {
      if (this.root.open) this.refresh();
    });
  }
  button(icon, label, run) {
    const b = text('button');
    b.type = 'button';
    b.title = b.ariaLabel = label;
    b.append(commandIcon(icon));
    b.onclick = () => {
      run();
      this.refresh();
    };
    return b;
  }
  refresh() {
    if (!this.root.open) return;
    const { selectedKeys = [] } = this.host.context(),
      items = this.host.catalog().items,
      available = new Set(items.map(n => n.key)),
      selected = new Set(selectedKeys.filter(key => available.has(key))),
      q = normalize(this.search.value),
      nodes = items.filter(n => {
        if (selected.size) {
          let current = n;
          while (current && !selected.has(current.key)) current = current.parent;
          if (!current) return false;
        }
        return normalize(n.runtimeName + ' ' + n.name + ' ' + n.value.type).includes(q);
      });
    this.rows.replaceChildren();
    for (const n of nodes.slice(0, this.limit)) {
      const override = this.host.overrides().get(n.key)?.visible,
        row = text('div');
      row.className = 'sim-visibility-row';
      row.dataset.controlKey = n.key;
      const name = text('span', n.runtimeName || n.name);
      name.dataset.userContent = '';
      name.className = 'sim-visibility-name';
      name.title = n.name;
      const actions = text('div');
      actions.setAttribute('role', 'group');
      actions.ariaLabel = n.runtimeName;
      for (const [value, icon, label] of [
        [undefined, 'refresh', 'Usar visibilidade do JSON e bindings'],
        [true, 'eye', 'Mostrar somente este elemento'],
        [false, 'eyeOff', 'Ocultar somente este elemento'],
      ]) {
        const b = this.button(icon, label, () => this.host.set(n, value));
        b.setAttribute('aria-pressed', String(override === value));
        actions.append(b);
      }
      row.title = n.hidden ? 'Oculto por visible, ignored ou por um ancestral.' : 'Visível na simulação.';
      row.append(name, actions);
      this.rows.append(row);
    }
    if (!nodes.length) this.rows.append(text('p', 'Nenhum elemento neste filtro.'));
    if (nodes.length > this.limit)
      this.rows.append(
        this.button('new', 'Mostrar mais 60', () => {
          this.limit += 60;
        }),
      );
  }
}
