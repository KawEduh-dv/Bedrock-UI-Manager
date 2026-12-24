import { commandIcon } from './workspace-chrome.js';
import { controlProperties } from './ui-schema.js';
const normalize = value =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const aliases = {
  offset: 'posição position deslocamento mover move',
  size: 'tamanho dimensões largura altura dimensions width height',
  color: 'cor cores rgb rgba',
  alpha: 'opacidade opacity transparência transparency',
  texture: 'imagem image textura nine-slice',
  visible: 'visibilidade visibility mostrar show',
  bindings: 'vínculos vinculos ligação binding',
  anims: 'animação animações animation animations',
};
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a === b) return true;
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    );
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
export function inspectorMatches(text, query) {
  const source = normalize(text),
    words = source.split(/[^\p{L}\p{N}_]+/u);
  return normalize(query)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .every(token => source.includes(token) || (token.length >= 4 && words.some(word => near(word, token))));
}
export class InspectorSearch {
  constructor(root) {
    this.root = root;
    this.openStates = new Map();
    this.bar = document.createElement('div');
    this.bar.className = 'inspector-search';
    this.input = document.createElement('input');
    this.input.type = 'search';
    this.input.placeholder = this.input.ariaLabel = 'Buscar no Inspector';
    this.input.id = 'inspector-search';
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.title = clear.ariaLabel = 'Limpar busca do Inspector';
    clear.append(commandIcon('close'));
    clear.onclick = () => {
      this.input.value = '';
      this.apply();
      this.input.focus();
    };
    this.status = document.createElement('p');
    this.status.className = 'hint inspector-search-status';
    this.status.hidden = true;
    this.status.textContent = 'Nenhuma propriedade encontrada.';
    this.status.setAttribute('role', 'status');
    this.bar.append(commandIcon('search'), this.input, clear);
    root.before(this.bar);
    root.after(this.status);
    this.input.oninput = () => this.apply();
    this.input.onkeydown = e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.input.value = '';
        this.apply();
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        [...root.querySelectorAll('input,select,textarea,button')]
          .find(n => n.getClientRects().length && !n.disabled)
          ?.focus();
      }
    };
    this.observer = new MutationObserver(() => {
      if (!this.pending) {
        this.pending = true;
        queueMicrotask(() => {
          this.pending = false;
          this.apply();
        });
      }
    });
    this.observer.observe(root, { childList: true, subtree: true, characterData: true });
    root.addEventListener('input', () => {
      if (this.input.value) this.apply();
    });
  }
  apply() {
    const root = this.root,
      query = this.input.value.trim();
    for (const [node, open] of this.openStates)
      if (!root.contains(node)) {
        this.openStates.delete(node);
      }
    if (!query && !this.filtered) {
      this.status.hidden = true;
      return;
    }
    if (!query) {
      this.filtered = false;
      for (const node of root.querySelectorAll('.inspector-filter-hidden'))
        node.classList.remove('inspector-filter-hidden');
      for (const [node, open] of this.openStates) node.open = open;
      this.openStates.clear();
      this.status.hidden = true;
      return;
    }
    this.filtered = true;
    const selectors = '.property-editor,.ins-group,.origin-inspector,label',
      leaves = [...root.querySelectorAll(selectors)].filter(
        node => !node.parentElement.closest('.property-editor,.ins-group,.origin-inspector'),
      );
    let count = 0;
    for (const node of leaves) {
      const property = node.dataset.property,
        spec = controlProperties[property],
        group = node.closest('details'),
        heading = group?.querySelector(':scope>summary')?.textContent || '',
        fields = [...node.querySelectorAll('input,select,textarea,[aria-label],[title]')].map(field =>
          [field.value, field.getAttribute('aria-label'), field.title].join(' '),
        ),
        text = [
          property,
          aliases[property],
          spec?.description,
          spec?.group,
          heading,
          node.textContent,
          ...fields,
        ].join(' '),
        match = inspectorMatches(text, query);
      node.classList.toggle('inspector-filter-hidden', !match);
      if (match) {
        count++;
        for (
          let parent = node.closest('details');
          parent && root.contains(parent);
          parent = parent.parentElement.closest('details')
        ) {
          if (!this.openStates.has(parent)) this.openStates.set(parent, parent.open);
          parent.open = true;
        }
      }
    }
    for (const group of root.querySelectorAll('.control-properties>details')) {
      const children = [...group.querySelectorAll('.property-editor,label')];
      group.classList.toggle(
        'inspector-filter-hidden',
        children.length > 0 &&
          children.every(
            child =>
              child.classList.contains('inspector-filter-hidden') ||
              child.closest('.property-editor')?.classList.contains('inspector-filter-hidden'),
          ),
      );
    }
    this.status.hidden = count > 0;
    this.status.dataset.results = String(count);
  }
}
