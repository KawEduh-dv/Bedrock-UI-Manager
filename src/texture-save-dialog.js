import { textureOutputPath } from '../texture-output-path.mjs';
import { commandIcon } from './workspace-chrome.js';
import './texture-palette-panel.css';
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
};
export function chooseTexturePath({ reference, current = '', root } = {}) {
  return new Promise(resolve => {
    const d = el('dialog');
    d.className = 'texture-editor-save-path';
    d.ariaLabel = 'Salvar textura no pack';
    const header = el('header');
    header.append(el('h3', 'Salvar textura no pack'));
    const label = el('label', 'Nome e caminho dentro do pack'),
      input = el('input'),
      target = el('p'),
      error = el('p');
    input.type = 'text';
    input.ariaLabel = 'Caminho de destino da textura';
    input.placeholder = 'textures/ui/minha_textura.png';
    input.oninput = () => (error.textContent = '');
    const name = (reference?.split('/').at(-1) || 'nova_textura')
      .replace(/\.png$/i, '')
      .replace(/[^\p{L}\p{N}_-]+/gu, '_');
    input.value = current.trim() || 'textures/ui/' + name + (reference ? '_editada' : '') + '.png';
    target.textContent = root || 'O pack de destino será escolhido ao salvar.';
    target.dataset.userContent = '';
    error.setAttribute('role', 'alert');
    label.append(input);
    let done = false;
    const finish = value => {
      if (done) return;
      done = true;
      d.close();
      d.remove();
      resolve(value);
    };
    const action = (name, icon, callback) => {
      const button = el('button');
      button.title = button.ariaLabel = name;
      button.append(commandIcon(icon));
      button.onclick = callback;
      return button;
    };
    const confirm = action('Confirmar caminho e salvar', 'save', () => {
        try {
          const path = textureOutputPath(input.value.trim());
          if (!path) throw Error('Informe um nome para a imagem.');
          finish(path + '.png');
        } catch (e) {
          error.textContent = e.message;
        }
      }),
      cancel = action('Cancelar', 'close', () => finish(null));
    d.append(
      header,
      label,
      target,
      error,
      confirm,
      cancel,
      el('p', 'A cópia não substitui imagens existentes.'),
    );
    d.oncancel = e => {
      e.preventDefault();
      finish(null);
    };
    d.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        confirm.click();
      }
    };
    document.body.append(d);
    d.showModal();
    input.focus();
    input.select();
  });
}
