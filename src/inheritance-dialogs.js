import { Document } from './model.js';
import { localPropertiesPatch, withCopyConsent } from './local-property.js';

// Nome do controle e dos que estão dentro dele, na ordem do arquivo.
export function controlNames(value, names = []) {
  if (Array.isArray(value)) for (const item of value) controlNames(item, names);
  else if (value && typeof value === 'object')
    for (const [key, child] of Object.entries(value)) {
      if (key === 'controls' && Array.isArray(child))
        for (const entry of child)
          for (const [name, inner] of Object.entries(entry || {})) {
            names.push(name.split('@')[0]);
            controlNames(inner, names);
          }
      else if (child && typeof child === 'object') controlNames(child, names);
    }
  return names;
}
// O que a cópia muda no arquivo, calculado sobre um rascunho antes de qualquer gravação.
export function copyImpact(error) {
  const { document: target, node, properties } = error;
  if (!properties) return null;
  try {
    const patches = withCopyConsent(() =>
        localPropertiesPatch(target, node, properties, { shared: () => error.shared }),
      ),
      draft = new Document({ text: target.text, name: target.name });
    draft.editMany(patches);
    return {
      before: target.text.length,
      after: draft.text.length,
      names: patches.flatMap(patch =>
        controlNames({ controls: patch.path.at(-1) === 'controls' ? patch.value : patch.value?.value }),
      ),
    };
  } catch {
    return null;
  }
}
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
function modal(label, children) {
  const dialog = element('dialog');
  dialog.className = 'operation-preview';
  dialog.setAttribute('aria-label', label);
  dialog.append(...children);
  document.body.append(dialog);
  dialog.showModal();
  return () => {
    dialog.close();
    dialog.remove();
  };
}
// D12: copiar a árvore herdada para o arquivo é o último recurso e só acontece com um sim.
// `definition` existe quando a alternativa é mudar a origem, para todos os usos dela.
export function copyDialog(button, error, { apply, cancel, definition }) {
  const impact = copyImpact(error),
    detail = impact
      ? 'O arquivo vai de ' +
        impact.before +
        ' para ' +
        impact.after +
        ' caracteres e recebe ' +
        (impact.names.length === 1 ? '1 controle copiado.' : impact.names.length + ' controles copiados.')
      : '';
  const close = modal('Copiar controles para este arquivo', [
    element('h2', 'Copiar controles para ' + error.document.name + '?'),
    element('p', error.reason),
    ...(error.properties
      ? [
          element(
            'p',
            'O formato não tem como gravar só esta alteração aqui, então a lista herdada precisa ser copiada para o arquivo.',
          ),
        ]
      : []),
    element('p', 'A cópia deixa de acompanhar a origem. Ctrl+Z desfaz.'),
    element('p', detail),
    element('pre', impact?.names.slice(0, 40).join('\n') || ''),
    button('Copiar e aplicar', () => {
      close();
      apply();
    }),
    ...(definition
      ? [
          button('Editar a definição compartilhada', () => {
            close();
            definition();
          }),
        ]
      : []),
    button('Cancelar', () => {
      close();
      cancel?.();
    }),
  ]);
}
export function definitionRemovalDialog(button, name, rows, remove) {
  const close = modal('Excluir definição usada', [
    element('h2', 'Excluir ' + name + '?'),
    element(
      'p',
      'Esta definição é usada em ' +
        rows.length +
        (rows.length === 1 ? ' lugar' : ' lugares') +
        '. Se ela sair, esses controles ficam sem origem. Ctrl+Z desfaz.',
    ),
    element('pre', rows.slice(0, 30).join('\n')),
    button('Excluir mesmo assim', () => {
      close();
      remove();
    }),
    button('Cancelar', () => close()),
  ]);
}
