// Arrastar e soltar na Hierarquia (DES-20): mudar a ordem no contêiner ou trocar de pai,
// mantendo o controle no mesmo lugar da tela, num único passo de desfazer.
import { anchor } from './layout.js';
import { gestureLockMessage, gestureLocks } from './gesture-edit.js';
import { containerTypes } from './insertion-parent.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const startsWith = (path, prefix) =>
  prefix.length <= path.length && prefix.every((part, i) => path[i] === part);
const round = value => Math.round(value * 100) / 100;
// Distância, em pixels de tela, que separa um clique de um arraste.
const DRAG_DISTANCE = 5;

/**
 * Onde a linha solta cai em relação à linha de destino.
 *
 * O quarto de cima põe antes, o quarto de baixo põe depois e o meio põe dentro, quando o
 * destino é contêiner. Num destino que não é contêiner, a metade de cima põe antes e a
 * de baixo põe depois.
 *
 * @param {{top:number,height:number}} rect retângulo da linha de destino na tela
 * @param {number} y posição vertical do ponteiro na tela
 * @param {boolean} container se o destino aceita filhos
 * @returns {'before'|'after'|'inside'}
 * @example
 * dropZone({ top: 100, height: 20 }, 110, true); // 'inside'
 * @example
 * dropZone({ top: 100, height: 20 }, 110, false); // 'after'
 * @warning A raiz da composição não tem irmãos no arquivo: quem chama recusa 'before' e
 * 'after' numa linha de raiz.
 */
export function dropZone(rect, y, container) {
  const ratio = (y - rect.top) / Math.max(1, rect.height);
  if (!container) return ratio < 0.5 ? 'before' : 'after';
  return ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
}

/**
 * Lista de destino e posição dentro dela para um controle solto numa linha da árvore.
 *
 * @param {Array<string|number>} from caminho do controle arrastado, como `['main','controls',0,'a']`
 * @param {Array<string|number>} to caminho do controle da linha de destino
 * @param {'before'|'after'|'inside'} zone resultado de `dropZone`
 * @returns {{parent:Array<string|number>, index:number}} caminho do pai e índice em `controls`,
 * contados antes de o controle sair do lugar de origem
 * @example
 * moveDestination(['main','controls',0,'a'], ['main','controls',2,'grp'], 'inside');
 * // { parent: ['main','controls',2,'grp'], index: Infinity } (no fim da lista do grupo)
 * @example
 * moveDestination(['main','controls',0,'a'], ['main','controls',2,'c'], 'before');
 * // { parent: ['main'], index: 2 }
 * @warning Lança erro ao soltar o controle nele mesmo, num descendente dele, ou antes ou
 * depois de uma raiz (que não fica numa lista `controls`).
 */
export function moveDestination(from, to, zone) {
  if (from.length < 4) throw Error('A raiz da composição não muda de lugar pela árvore.');
  if (startsWith(to, from)) throw Error('Um controle não pode ir para dentro dele mesmo.');
  if (zone === 'inside') return { parent: to, index: Infinity };
  if (to.length < 4) throw Error('Solte dentro da raiz, não antes nem depois dela.');
  return { parent: to.slice(0, -3), index: to.at(-2) + (zone === 'after' ? 1 : 0) };
}

/**
 * Patches que tiram o controle do lugar e o põem no destino, num único `editMany`.
 *
 * @param {object} data dados do documento (`document.data`)
 * @param {Array<string|number>} from caminho do controle arrastado
 * @param {{parent:Array<string|number>, index:number}} destination resultado de `moveDestination`
 * @param {object} [value] valor novo do controle (geometria convertida); sem ele, vai como está
 * @returns {{patches:object[], path:Array<string|number>, changed:boolean}} patches, caminho
 * final do controle e se algo muda
 * @example
 * // Mesma lista: a lista é regravada já reordenada, sem reescrever os irmãos.
 * planControlMove(data, ['main','controls',0,'a'], { parent: ['main'], index: 3 });
 * @example
 * // Outro pai: remove na origem e insere no destino, com o caminho corrigido.
 * planControlMove(data, ['main','controls',0,'a'], { parent: ['main','controls',2,'grp'], index: Infinity }, novoValor);
 * @warning O destino que herda a lista de filhos (sem `controls` próprio) é recusado por
 * quem chama: gravar `controls` ali apagaria os filhos herdados (D12).
 */
export function planControlMove(data, from, destination, value) {
  const list = from.slice(0, -2),
    index = from.at(-2),
    name = from.at(-1),
    source = readPath(data, list);
  if (!Array.isArray(source) || !source[index] || !Object.hasOwn(source[index], name))
    throw Error('O controle arrastado não está mais nesta posição.');
  const entry = { [name]: value === undefined ? source[index][name] : value },
    target = [...destination.parent, 'controls'];
  if (same(target, list)) {
    const at = Math.min(
      destination.index > index ? destination.index - 1 : destination.index,
      source.length - 1,
    );
    if (at === index && value === undefined) return { patches: [], path: from, changed: false };
    const next = [...source];
    next.splice(index, 1);
    next.splice(at, 0, entry);
    return { patches: [{ path: list, value: next }], path: [...list, at, name], changed: true };
  }
  const holder = readPath(data, destination.parent);
  if (!holder || typeof holder !== 'object' || Array.isArray(holder))
    throw Error('O destino não está declarado neste arquivo.');
  if (holder.controls !== undefined && !Array.isArray(holder.controls))
    throw Error('O destino usa uma lista dinâmica de controls.');
  // Tirar da origem desloca os índices que vêm depois na mesma lista.
  const adjusted = [...target];
  if (startsWith(target, list) && target.length > list.length && target[list.length] > index)
    adjusted[list.length]--;
  const removal = { path: [...list, index], value: undefined };
  if (!Array.isArray(holder.controls))
    return {
      patches: [removal, { path: adjusted, value: [entry] }],
      path: [...adjusted, 0, name],
      changed: true,
    };
  const at = Math.min(destination.index, holder.controls.length);
  return {
    patches: [removal, { path: [...adjusted, at], value: entry, isArrayInsertion: true }],
    path: [...adjusted, at, name],
    changed: true,
  };
}
function readPath(data, path) {
  return path.reduce((value, part) => (value == null ? undefined : value[part]), data);
}

/**
 * Valor do controle no novo pai, com a mesma posição e o mesmo tamanho na tela.
 *
 * Grava só o necessário (D11): o `offset` é recalculado a partir das âncoras que já
 * valem, e o `size` só muda no eixo em que o novo pai tem outra medida e o valor depende
 * dela (porcentagem, `fill`, `default`). Grid e Stack Panel posicionam os filhos sozinhos,
 * então lá o `offset` fica como está.
 *
 * @param {object} node controle na cena (com `x`, `y`, `w`, `h`, `value`, `raw`, `parent`)
 * @param {object} destination novo pai na cena
 * @returns {object} valor declarado novo do controle (o `raw` com a geometria convertida)
 * @example
 * // Controle em (20,20) indo para um grupo em (240,120), âncoras top_left: offset [-220,-100].
 * relocatedValue(node, grupo);
 * @example
 * // Indo para um Stack Panel: o offset fica e só sai o grid_position do Grid de origem.
 * relocatedValue(filhoDoGrid, stack);
 * @warning Lança erro quando a posição vem de animação, variável, binding ou expressão:
 * o valor não acompanharia a troca de pai sem virar número (D11).
 */
export function relocatedValue(node, destination) {
  const value = structuredClone(node.raw ?? {}),
    sourceType = node.parent?.value?.type,
    targetType = destination.value?.type;
  if (sourceType === 'grid' || targetType === 'grid') delete value.grid_position;
  if (['grid', 'stack_panel'].includes(targetType)) return value;
  const locks = gestureLocks(node),
    dynamicOffset = locks.offset.find(Boolean);
  if (dynamicOffset) throw Error(gestureLockMessage('offset', dynamicOffset));
  if (![destination.w, destination.h, node.w, node.h].every(Number.isFinite))
    throw Error('O controle ou o novo pai ainda não tem medida na prévia.');
  const declaredSize = node.raw?.size ?? node.value?.size,
    sameBasis = [
      Math.abs((node.parent?.w ?? NaN) - destination.w) < 0.01,
      Math.abs((node.parent?.h ?? NaN) - destination.h) < 0.01,
    ];
  // Tamanho relativo ao pai muda com o pai: vira pixels só no eixo em que a medida difere.
  if (!sameBasis.every(Boolean)) {
    const dynamicSize = locks.size.find((lock, axis) => lock && !sameBasis[axis]);
    if (dynamicSize) throw Error(gestureLockMessage('size', dynamicSize));
    const measured = [round(node.w), round(node.h)];
    if (!Array.isArray(declaredSize)) value.size = measured;
    else if (declaredSize.some((v, axis) => !sameBasis[axis] && typeof v !== 'number'))
      value.size = declaredSize.map((v, axis) =>
        !sameBasis[axis] && typeof v !== 'number' ? measured[axis] : v,
      );
  }
  const from = anchor(node.value?.anchor_from),
    to = anchor(node.value?.anchor_to);
  value.offset = [
    round(node.x - destination.x - from[0] * destination.w + to[0] * node.w),
    round(node.y - destination.y - from[1] * destination.h + to[1] * node.h),
  ];
  return value;
}

/**
 * Controla o arraste das linhas da Hierarquia com o ponteiro.
 *
 * As linhas precisam de `data-path` (caminho em JSON) e `data-container` ("true" quando o
 * tipo aceita filhos). Um arraste de mais de 5 px numa linha de controle filho começa a
 * mover; soltar chama `host.move(from, to, zone)`. Esc cancela.
 *
 * @example
 * new TreeDrag($('tree'), { move: (from, to, zone) => moveTreeControl(from, to, zone), error: toast });
 * @example
 * // Tipos que aceitam filhos, para preencher data-container ao montar a linha.
 * TreeDrag.containerTypes.has('stack_panel'); // true
 * @warning O clique que encerra um arraste é engolido, para não selecionar a linha de destino.
 */
export class TreeDrag {
  static containerTypes = containerTypes;
  constructor(tree, host) {
    this.tree = tree;
    this.host = host;
    tree.addEventListener('pointerdown', event => this.down(event));
    tree.addEventListener('pointermove', event => this.move(event));
    tree.addEventListener('pointerup', event => this.up(event));
    tree.addEventListener('pointercancel', () => this.clear());
    tree.addEventListener(
      'click',
      event => {
        if (!this.swallow) return;
        this.swallow = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    );
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.active) {
        event.preventDefault();
        this.clear();
      }
    });
  }
  row(target) {
    return target?.closest?.('.node-row[data-path]');
  }
  down(event) {
    const row = this.row(event.target);
    if (event.button !== 0 || !row || event.target.closest('.fold')) return;
    const path = JSON.parse(row.dataset.path);
    if (path.length < 4) return;
    this.start = { x: event.clientX, y: event.clientY, path, row, pointer: event.pointerId };
  }
  move(event) {
    if (!this.start || event.pointerId !== this.start.pointer) return;
    if (!this.active) {
      if (Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y) < DRAG_DISTANCE) return;
      this.active = true;
      this.tree.setPointerCapture(event.pointerId);
      this.start.row.classList.add('tree-dragging');
    }
    const row = this.row(document.elementFromPoint(event.clientX, event.clientY));
    this.mark(
      row,
      row && dropZone(row.getBoundingClientRect(), event.clientY, row.dataset.container === 'true'),
    );
  }
  mark(row, zone) {
    if (this.over && (this.over !== row || this.zone !== zone))
      this.over.classList.remove('tree-drop-before', 'tree-drop-after', 'tree-drop-inside');
    this.over = row !== this.start.row ? row : null;
    this.zone = this.over ? zone : null;
    if (this.over) this.over.classList.add('tree-drop-' + zone);
  }
  up(event) {
    if (!this.start || event.pointerId !== this.start.pointer) return;
    const { path } = this.start,
      over = this.over,
      zone = this.zone,
      active = this.active;
    this.clear();
    if (!active) return;
    this.swallow = true;
    setTimeout(() => (this.swallow = false));
    if (!over) return;
    try {
      this.host.move(path, JSON.parse(over.dataset.path), zone);
    } catch (error) {
      this.host.error(error.message);
    }
  }
  clear() {
    if (this.start?.pointer !== undefined && this.tree.hasPointerCapture?.(this.start.pointer))
      this.tree.releasePointerCapture(this.start.pointer);
    this.start?.row.classList.remove('tree-dragging');
    this.over?.classList.remove('tree-drop-before', 'tree-drop-after', 'tree-drop-inside');
    this.start = this.over = this.zone = null;
    this.active = false;
  }
}
