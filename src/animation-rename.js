import { parseTree } from 'jsonc-parser';
import { definitionKey } from './animation-chain.js';
import { patchJsonText } from './json-text-edit.js';

const identifier = /^[A-Za-z_]\w*$/;

// Referências que apontam para a definição: "@ns.nome" e, dentro do próprio arquivo, "@nome".
function referenceNames(namespace, old, name) {
  return new Map([
    ['@' + namespace + '.' + old, '@' + namespace + '.' + name],
    ['@' + old, '@' + name],
  ]);
}

// Base de herança na chave ("filho@ns.nome"): devolve a chave nova, ou undefined se não aponta para a definição.
function inheritedKey(key, namespace, old, name) {
  const at = key.indexOf('@');
  if (at < 0) return undefined;
  const base = key.slice(at + 1);
  if (base === namespace + '.' + old) return key.slice(0, at + 1) + namespace + '.' + name;
  if (base === old) return key.slice(0, at + 1) + name;
  return undefined;
}

function mentions(value, references, namespace, old) {
  if (typeof value === 'string') return references.has(value);
  if (Array.isArray(value)) return value.some(item => mentions(item, references, namespace, old));
  if (value && typeof value === 'object')
    return Object.entries(value).some(
      ([key, item]) =>
        key.slice(key.indexOf('@') + 1) === namespace + '.' + old ||
        mentions(item, references, namespace, old),
    );
  return false;
}

/**
 * Renomeia uma definição no texto do arquivo, numa só edição: a chave e todas as referências do
 * arquivo (`@ns.nome`, `@nome`, `next` e herança `filho@ns.nome`) passam para o nome novo.
 *
 * Quando outro arquivo usa a definição pelo nome com namespace, a antiga fica como está e a nova entra
 * como cópia; as referências deste arquivo passam para a nova.
 *
 * Exemplos:
 *   renameDefinitionText(doc.text, doc.data, 'fade', 'surgir')
 *   // { text: '...', key: 'surgir', preserved: false, references: 2 }
 *   renameDefinitionText(doc.text, doc.data, 'fade', 'surgir', { documents: outros })
 *   // { ..., preserved: true } quando outro arquivo cita "@m.fade"
 *
 * Avisos:
 *   - Só troca texto que é exatamente a referência; expressões e variáveis com o nome ficam como estão.
 *   - Comentários e formatação do arquivo são mantidos, porque só os trechos trocados mudam.
 *
 * @param {string} text texto atual do arquivo
 * @param {object} data dados do arquivo (com namespace)
 * @param {string} old nome curto atual, sem @base
 * @param {string} name nome curto novo
 * @param {{ documents?: object[] }} [options] dados dos outros arquivos carregados
 * @returns {{ text: string, key: string, preserved: boolean, references: number }}
 */
export function renameDefinitionText(text, data, old, name, { documents = [] } = {}) {
  const namespace = data.namespace;
  if (!identifier.test(name)) throw Error('Use letras, números e _, começando por letra ou _.');
  const oldKey = definitionKey(data, old);
  if (!Object.hasOwn(data, oldKey)) throw Error('A definição ' + old + ' não está neste arquivo.');
  if (name !== old && Object.keys(data).some(key => key.split('@')[0] === name))
    throw Error('Já existe uma definição chamada ' + name + '.');
  const newKey = name + oldKey.slice(old.length),
    references = referenceNames(namespace, old, name),
    external = new Map([...references].filter(([reference]) => reference.includes('.'))),
    preserved = documents.some(document => document !== data && mentions(document, external, namespace, old)),
    edits = [],
    root = parseTree(text);
  if (root?.type !== 'object') throw Error('Corrija o JSON antes de renomear.');
  const visit = (node, top) => {
    if (node.type === 'string' && references.has(node.value))
      edits.push({
        offset: node.offset,
        length: node.length,
        text: JSON.stringify(references.get(node.value)),
      });
    for (const child of node.children || []) {
      if (child.type === 'property') {
        const [keyNode, valueNode] = child.children;
        // A definição antiga, quando preservada, fica inteira como está.
        if (top && keyNode.value === oldKey && preserved) continue;
        const renamed =
          top && keyNode.value === oldKey ? newKey : inheritedKey(keyNode.value, namespace, old, name);
        if (renamed !== undefined)
          edits.push({ offset: keyNode.offset, length: keyNode.length, text: JSON.stringify(renamed) });
        if (valueNode) visit(valueNode, false);
      } else visit(child, false);
    }
  };
  visit(root, true);
  let next = text;
  for (const edit of edits.sort((a, b) => b.offset - a.offset))
    next = next.slice(0, edit.offset) + edit.text + next.slice(edit.offset + edit.length);
  if (preserved) {
    // Cópia com as próprias referências (next em loop, por exemplo) já no nome novo.
    const copy = JSON.parse(
      JSON.stringify(data[oldKey], (key, value) =>
        typeof value === 'string' && references.has(value) ? references.get(value) : value,
      ),
    );
    next = patchJsonText(next, [newKey], copy);
  }
  return { text: next, key: newKey, preserved, references: edits.length - (preserved ? 0 : 1) };
}
