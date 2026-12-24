import { anchor, childAnchorsEnabled, flowAxes } from './layout.js';

/**
 * Diz quem decide a posição de um filho de stack_panel ou grid, pelas mesmas regras que
 * `place()` usa em src/layout.js: o grid decide os dois eixos; o stack decide o eixo dele e,
 * sem `use_child_anchors`, também o outro. Nos eixos decididos pelo pai, anchor_from e
 * anchor_to não mudam nada; o offset sempre desloca só o filho.
 *
 * Exemplo: filho de um stack vertical sem use_child_anchors.
 *   layoutConstraints(s2); // { kind: 'stack_panel', name: 'box', managed: [true, true], primary: 1, childAnchors: false }
 *
 * Exemplo: o mesmo stack com use_child_anchors.
 *   layoutConstraints(s2).managed; // [false, true]: a âncora vale só na horizontal
 *
 * Avisos:
 * - Devolve null fora de stack_panel e grid: lá as âncoras valem nos dois eixos.
 * - As frases descrevem a prévia. Que o jogo siga a mesma regra ainda precisa ser conferido nele.
 * - Cada frase é fixa, sem nome de controle, para o tradutor por texto exato achar o inglês.
 */
export function layoutConstraints(node) {
  const parent = node?.parent?.key ? node.parent : null,
    kind = parent?.value?.type;
  if (kind !== 'stack_panel' && kind !== 'grid') return null;
  const stack = kind === 'stack_panel';
  return {
    parent,
    kind,
    name: parent.runtimeName || parent.name,
    managed: flowAxes(node),
    primary: stack ? (parent.value.orientation === 'horizontal' ? 0 : 1) : null,
    childAnchors: stack ? childAnchorsEnabled(parent.value) : null,
  };
}

// Título da faixa: frase fixa e, depois do separador, o tipo e o nome do pai.
export function constraintTitle(constraints) {
  return 'Posição definida pelo contêiner pai · ' + constraints.kind + ' ' + constraints.name;
}

/**
 * Frases sobre cada propriedade de layout do filho, na ordem em que a pessoa precisa delas.
 * `dragsContainer` diz se arrastar no canvas move o contêiner em vez do filho.
 */
export function constraintLines(constraints, { dragsContainer = false } = {}) {
  const { kind, managed, primary, childAnchors } = constraints,
    lines = [
      kind === 'grid'
        ? 'O grid põe cada filho numa célula, por grid_position ou pela ordem da lista.'
        : 'O stack põe os filhos um depois do outro, na ordem da lista.',
    ];
  if (managed[0] && managed[1]) {
    lines.push('anchor_from e anchor_to não têm efeito aqui.');
    if (kind === 'stack_panel' && !childAnchors)
      lines.push('Ligue use_child_anchors no stack para as âncoras valerem no outro eixo.');
  } else
    lines.push(
      managed[0]
        ? 'Com use_child_anchors, as âncoras valem só na vertical.'
        : 'Com use_child_anchors, as âncoras valem só na horizontal.',
    );
  lines.push('O offset desloca só este controle; os irmãos não mudam de lugar.');
  if (primary !== null)
    lines.push(
      primary
        ? 'Mudar a altura empurra os irmãos seguintes.'
        : 'Mudar a largura empurra os irmãos seguintes.',
    );
  if (dragsContainer)
    lines.push(
      'Arrastar no canvas move o contêiner inteiro. Para deslocar só este controle, use as setas ou o offset.',
    );
  return lines;
}

/**
 * Aviso para uma âncora gravada que não muda nada: os eixos em que ela mudou são todos
 * decididos pelo pai. Devolve '' quando a mudança tem efeito ou o controle não está em fluxo.
 *
 * Exemplo: center para top_right num filho de grid.
 *   anchorEditWarning(cell, 'center', 'top_right'); // 'Âncora gravada, mas sem efeito: ...'
 */
export function anchorEditWarning(node, before, after) {
  const constraints = layoutConstraints(node);
  if (!constraints) return '';
  const from = anchor(before),
    to = anchor(after),
    changed = [0, 1].filter(axis => from[axis] !== to[axis]);
  return changed.length && changed.every(axis => constraints.managed[axis])
    ? 'Âncora gravada, mas sem efeito: o contêiner pai decide a posição deste controle nesse eixo.'
    : '';
}

/**
 * Faixa curta do topo do Inspector com as frases de `constraintLines` e o botão para o pai.
 *
 * Exemplo: no painel do filho selecionado.
 *   target.append(constraintNote(node, { dragsContainer: true, select: selectItem }));
 */
export function constraintNote(node, { dragsContainer = false, select } = {}) {
  const constraints = layoutConstraints(node);
  if (!constraints) return null;
  const note = document.createElement('div'),
    title = document.createElement('strong'),
    list = document.createElement('ul');
  note.className = 'hint layout-constraints';
  note.setAttribute('role', 'note');
  note.setAttribute('aria-label', 'Restrições de layout');
  title.textContent = constraintTitle(constraints);
  for (const line of constraintLines(constraints, { dragsContainer })) {
    const item = document.createElement('li');
    item.textContent = line;
    list.append(item);
  }
  note.append(title, list);
  if (select) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Selecionar contêiner pai';
    button.onclick = () => select(constraints.parent);
    note.append(button);
  }
  return note;
}

/**
 * Nota curta para a linha de uma propriedade no painel, ou '' quando ela vale como sempre.
 *
 * Exemplo: anchor_from num filho de grid.
 *   propertyConstraint(cell, 'anchor_from'); // 'Sem efeito aqui: o contêiner pai decide a posição.'
 */
export function propertyConstraint(node, property) {
  if (property !== 'anchor_from' && property !== 'anchor_to') return '';
  const constraints = layoutConstraints(node);
  if (!constraints) return '';
  const [x, y] = constraints.managed;
  if (x && y) return 'Sem efeito aqui: o contêiner pai decide a posição.';
  return x
    ? 'Vale só na vertical (use_child_anchors do stack).'
    : 'Vale só na horizontal (use_child_anchors do stack).';
}
