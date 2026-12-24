import { syntaxTree } from '@codemirror/language';
import { hoverTooltip } from '@codemirror/view';
import { propertyMetadata } from './ui-schema.js';
import { findNodeAtOffset } from 'jsonc-parser';

// Use CodeMirror's incremental tree: hovering never reparses the whole pack.
export function propertyTokenAt(state, pos, jsoncTree) {
  let from, to;
  if (jsoncTree) {
    // The editor's JSON grammar can stop at JSONC comments. Reuse the model's
    // existing JSONC tree in that case; never parse again on pointer movement.
    const key = jsoncTree && findNodeAtOffset(jsoncTree, pos, true);
    if (key?.type !== 'string' || key.parent?.type !== 'property' || key.parent.children[0] !== key)
      return null;
    from = key.offset;
    to = key.offset + key.length;
  } else {
    const node = syntaxTree(state).resolveInner(pos, 1);
    if (node.name !== 'PropertyName') return null;
    from = node.from;
    to = node.to;
  }
  let property;
  try {
    property = JSON.parse(state.sliceDoc(from, to));
  } catch {
    return null;
  }
  const metadata = propertyMetadata(property);
  return metadata ? { from, to, ...metadata } : null;
}
export function propertyDocumentationDOM(metadata, host = {}) {
  const root = document.createElement('div');
  root.className = 'json-property-help';
  const append = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = host.translate?.(text) ?? text;
    root.append(node);
    return node;
  };
  append('strong', metadata.name);
  append('p', metadata.description);
  if (metadata.legacy)
    append('strong', 'Legado: a wiki lista esta propriedade como sem efeito nas versões atuais do jogo.');
  if (metadata.kindLabel || metadata.kind)
    append('p', 'Tipo esperado: ' + (metadata.kindLabel || metadata.kind));
  if (metadata.choices?.length) append('p', 'Valores: ' + metadata.choices.join(', '));
  if (metadata.namedValues?.length)
    append('p', 'Nomes vistos nos samples: ' + metadata.namedValues.join(', '));
  if (metadata.documentedDefault !== undefined)
    append('p', 'Padrão documentado: ' + JSON.stringify(metadata.documentedDefault));
  if (metadata.authoringDefault !== undefined)
    append('p', 'Valor inicial sugerido pelo aplicativo: ' + JSON.stringify(metadata.authoringDefault));
  append('small', 'Compatibilidade com a versão-alvo: não verificada.');
  if (host.reference) {
    const local = append('button', 'Abrir na Biblioteca');
    local.type = 'button';
    local.onclick = () => host.reference(metadata.name);
  }
  if (host.documentation) {
    const link = append('button', 'Abrir documentação desta propriedade');
    link.type = 'button';
    // Abre o mesmo endereço exibido como fonte; recusa do processo principal não vira erro de página.
    link.onclick = () =>
      Promise.resolve()
        .then(() => host.documentation(metadata.source || metadata.name))
        .catch(error => host.error?.(error));
  }
  return root;
}
export function propertyDocumentationHover(host) {
  return hoverTooltip(
    (view, pos) => {
      const metadata = propertyTokenAt(view.state, pos, host.source?.()?.tree);
      if (!metadata) return null;
      return {
        pos: metadata.from,
        end: metadata.to,
        above: true,
        create: () => ({ dom: propertyDocumentationDOM(metadata, host) }),
      };
    },
    { hoverTime: 350 },
  );
}
