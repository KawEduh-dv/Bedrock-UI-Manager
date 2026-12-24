// Barra de ferramentas que fica numa linha só. Quando falta largura, os itens com prioridade
// (data-overflow-order) saem para o painel do botão Mais, na ordem da prioridade, e voltam
// quando a barra cresce. Os itens fixos (sem prioridade) nunca saem.

/**
 * Escolhe quais itens saem da barra para que o resto caiba na largura disponível.
 *
 * Explicação: soma a largura dos itens visíveis com os espaços entre eles. Se não cabe,
 * tira os itens com `order` do menor para o maior, contando a largura do botão Mais,
 * até caber ou acabarem os itens móveis. Itens com largura 0 (ocultos) não contam.
 *
 * Exemplo 1: planOverflow([{width:100},{width:80,order:1}], 150, {gap:0, moreWidth:30}) → [1]
 * Exemplo 2: planOverflow([{width:50,order:2},{width:50,order:1}], 200) → [] (tudo cabe)
 *
 * Avisos: devolve índices da lista recebida, em ordem crescente. Se nem tirando todos os
 * móveis a barra cabe, devolve todos os móveis e a barra continua larga demais.
 *
 * @param {{width:number, order?:number}[]} items
 * @param {number} available largura útil da barra, sem o padding
 * @param {{gap?:number, moreWidth?:number}} [options]
 * @returns {number[]}
 */
export function planOverflow(items, available, { gap = 0, moreWidth = 0 } = {}) {
  const width = list => list.reduce((sum, item) => sum + item.width, 0) + gap * Math.max(0, list.length - 1);
  let kept = items.map((item, index) => ({ ...item, index })).filter(item => item.width > 0);
  if (width(kept) <= available) return [];
  const movable = kept
    .filter(item => Number.isFinite(item.order))
    .sort((a, b) => a.order - b.order || b.index - a.index);
  const moved = [];
  for (const item of movable) {
    if (width(kept) + gap + moreWidth <= available) break;
    moved.push(item.index);
    kept = kept.filter(other => other.index !== item.index);
  }
  return moved.sort((a, b) => a - b);
}

/**
 * Liga o comportamento de uma linha só a uma barra existente.
 *
 * Explicação: cria o botão Mais no fim da barra e um painel flutuante. `fit()` devolve todos
 * os itens à barra, mede, e move para o painel os que não cabem. Chame `fit()` quando a barra
 * mudar de largura (ResizeObserver) e depois de mostrá-la. Quando um item muda de tamanho
 * sem a barra mudar (tradução, rótulo trocado), a própria classe refaz a barra.
 *
 * Exemplo 1: const overflow = new ToolbarOverflow(bar, {button: maisButton}); overflow.fit();
 * Exemplo 2: item.dataset.overflowOrder = '1' faz o item ser o primeiro a sair.
 *
 * Avisos: o painel usa position fixed para não ser cortado por ancestral com overflow hidden.
 * Mover um elemento tira o foco dele, por isso `fit()` só refaz a barra quando a largura da
 * barra ou de um item muda (ou com force), e devolve o foco a quem o tinha.
 */
export class ToolbarOverflow {
  constructor(toolbar, { button, label = 'Mais controles' }) {
    this.toolbar = toolbar;
    this.items = [...toolbar.children];
    this.more = button;
    this.more.dataset.transportMore = 'true';
    this.more.setAttribute('aria-haspopup', 'true');
    this.more.setAttribute('aria-expanded', 'false');
    this.more.hidden = true;
    this.more.onclick = () => (this.panel.hidden ? this.open() : this.close());
    this.panel = document.createElement('div');
    this.panel.className = 'toolbar-overflow-panel';
    this.panel.setAttribute('role', 'group');
    this.panel.setAttribute('aria-label', label);
    this.panel.hidden = true;
    this.panel.addEventListener('click', e => {
      if (e.target.closest('button')) this.close();
    });
    this.panel.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        this.close();
        this.more.focus();
      }
    });
    this.outside = e => {
      if (!this.panel.contains(e.target) && !this.more.contains(e.target)) this.close();
    };
    toolbar.append(this.more, this.panel);
    this.width = -1;
    // Largura de cada item medida na barra no último fit(). Os itens também mudam sem a barra
    // mudar de largura (tradução, rótulo trocado, item que aparece ou some).
    this.widths = new Map();
    this.watchItems();
  }
  // Refaz a barra quando um item muda de tamanho: na barra, pela largura medida (ResizeObserver,
  // que ignora troca de conteúdo do mesmo tamanho); no painel, onde a largura é outra, pela troca
  // de conteúdo (MutationObserver). Mover os itens no fit() não dispara nenhum dos dois.
  watchItems() {
    if (typeof ResizeObserver !== 'function' || typeof MutationObserver !== 'function') return;
    const changed = () => {
      if (this.refitFrame) return;
      this.refitFrame = requestAnimationFrame(() => {
        this.refitFrame = 0;
        if (this.width > 0) this.fit(true);
      });
    };
    this.sizeObserver = new ResizeObserver(entries => {
      for (const { target } of entries)
        if (
          target.parentNode === this.toolbar &&
          this.widths.has(target) &&
          target.offsetWidth !== this.widths.get(target)
        )
          return changed();
    });
    this.contentObserver = new MutationObserver(records => {
      if (records.some(record => this.panel.contains(record.target))) changed();
    });
    for (const item of this.items) {
      this.sizeObserver.observe(item);
      this.contentObserver.observe(item, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['hidden', 'class', 'style'],
      });
    }
  }
  fit(force = false) {
    const style = getComputedStyle(this.toolbar),
      available =
        this.toolbar.clientWidth -
        (parseFloat(style.paddingLeft) || 0) -
        (parseFloat(style.paddingRight) || 0);
    if (available <= 0 || (!force && available === this.width)) return;
    this.width = available;
    const focused = document.activeElement;
    for (const item of this.items) this.toolbar.insertBefore(item, this.more);
    this.more.hidden = false;
    const widths = this.items.map(item => item.offsetWidth);
    this.items.forEach((item, index) => this.widths.set(item, widths[index]));
    const moved = planOverflow(
      this.items.map((item, index) => ({
        width: widths[index],
        order: item.dataset.overflowOrder === undefined ? undefined : Number(item.dataset.overflowOrder),
      })),
      available,
      { gap: parseFloat(style.columnGap) || 0, moreWidth: this.more.offsetWidth },
    );
    for (const index of moved) this.panel.append(this.items[index]);
    // Mover um elemento tira o foco dele; devolve o foco a quem o tinha.
    if (
      focused &&
      focused !== document.activeElement &&
      focused.isConnected &&
      this.toolbar.contains(focused)
    )
      focused.focus({ preventScroll: true });
    this.more.hidden = !moved.length;
    if (!moved.length) this.close();
    else if (!this.panel.hidden) this.place();
  }
  open() {
    this.panel.hidden = false;
    this.more.setAttribute('aria-expanded', 'true');
    this.place();
    document.addEventListener('pointerdown', this.outside, true);
  }
  close() {
    if (this.panel.hidden) return;
    this.panel.hidden = true;
    this.more.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', this.outside, true);
  }
  place() {
    const rect = this.more.getBoundingClientRect(),
      panel = this.panel.getBoundingClientRect();
    this.panel.style.top = Math.max(4, Math.min(rect.bottom + 4, innerHeight - panel.height - 4)) + 'px';
    this.panel.style.left =
      Math.max(4, Math.min(rect.right - panel.width, innerWidth - panel.width - 4)) + 'px';
  }
}
