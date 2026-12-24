import { ease } from './animation-interpolation.js';
import { easingNames } from './ui-constants.js';
export function keyframeEasing(points, selected, name) {
  if (!easingNames.includes(name)) throw Error('Curva não suportada pelo formato.');
  const next = structuredClone(points),
    indices = new Set();
  for (let index = 0; index < points.length; index++)
    if (selected.has(points[index].id)) indices.add(Math.max(1, index));
  if (!indices.size || points.length < 2) throw Error('Selecione um keyframe.');
  for (const index of indices) next[index].easing = name;
  return next;
}
export function easingPicker({ selected, onChoose }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-tool animation-curve-picker';
  dialog.ariaLabel = 'Curvas de interpolação';
  const title = document.createElement('h2');
  title.textContent = 'Curvas de interpolação';
  const note = document.createElement('p');
  note.textContent =
    'Escolha a transição até o keyframe. No primeiro ponto, a curva afeta o próximo intervalo.';
  const grid = document.createElement('div');
  grid.className = 'animation-curve-grid';
  const error = document.createElement('p');
  error.setAttribute('role', 'status');
  for (const name of easingNames.filter(name => name !== 'spring')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = name;
    button.ariaLabel = 'Curva ' + name;
    button.setAttribute('aria-pressed', String(name === selected));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 96 64');
    svg.setAttribute('aria-hidden', 'true');
    const axis = document.createElementNS(svg.namespaceURI, 'path');
    axis.setAttribute('d', 'M8 8V56H88');
    axis.setAttribute('class', 'curve-axis');
    svg.append(axis);
    const curve = document.createElementNS(svg.namespaceURI, 'path');
    curve.setAttribute(
      'd',
      Array.from(
        { length: 81 },
        (_, i) => (i ? 'L' : 'M') + (8 + i) + ',' + (48 - ease(name, i / 80) * 32),
      ).join(' '),
    );
    curve.setAttribute('class', 'curve-line');
    svg.append(curve);
    // Nome visível sob cada curva, não só na dica do mouse.
    const caption = document.createElement('span');
    caption.className = 'animation-curve-name';
    caption.textContent = name;
    button.append(svg, caption);
    button.onclick = () => {
      try {
        onChoose(name);
        dialog.close();
        dialog.remove();
      } catch (e) {
        error.textContent = e.message;
      }
    };
    grid.append(button);
  }
  const close = document.createElement('button');
  close.textContent = 'Cancelar';
  close.onclick = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.addEventListener('cancel', () => dialog.remove());
  dialog.append(title, note, grid, error, close);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
