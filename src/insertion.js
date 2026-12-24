import { get } from './model.js';
import { uniqueName } from './operations.js';
import { qualifyNodeControls } from './dependency-tools.js';
import { localPropertiesPatch } from './local-property.js';
import { planContextEdit } from './context-editing.js';
export function insertionPatch(document, path, node, name, value, items = [], contextRegistry) {
  const generated = path.some(part => part === '$factory' || part === '$preview');
  if (generated && !contextRegistry)
    throw Error('Este controle é gerado. Escolha um template ou uma variante de contexto para inserir.');
  if (
    (node?.value?.grid_item_template && !node.raw?.controls?.length) ||
    (node?.value?.factory && !node.raw?.controls?.length)
  )
    throw Error(
      'Este contêiner gera seus filhos por template/factory. Escolha um painel da composição ou o template da célula para inserir sem substituir a coleção.',
    );
  const raw = get(document.data, path) || (!node?.editable || generated ? {} : null);
  if (!raw || typeof raw !== 'object') throw Error('Selecione um contêiner válido.');
  const names = new Set((node?.kids || []).map(n => (n.runtimeName || n.name).split('@')[0]));
  for (const entry of [
    ...(raw.controls || []),
    ...(Array.isArray(node?.value.controls) ? node.value.controls : []),
  ])
    for (const key of Object.keys(entry)) names.add(key.split('@')[0]);
  const id = uniqueName(name, names),
    top = Math.max(0, ...items.map(n => Number(n.layer) || 0)),
    layer = top - (Number(node?.layer) || 0) + 1,
    entry = { [id]: { ...structuredClone(value), layer } },
    index = (Array.isArray(node?.value.controls) ? node.value.controls : raw.controls || []).length;
  if (generated) {
    if (typeof node?.value.controls === 'string')
      throw Error('Este contêiner recebe controls por variável; escolha sua definição antes de inserir.');
    const controls = qualifyNodeControls(node) || [];
    controls.push(entry);
    const plan = planContextEdit(document, node, { controls }, contextRegistry);
    return { patches: plan.patches, name: id, index, contextPath: plan.path };
  }
  // Quem herda a lista recebe a inserção como `modifications`, na forma que a wiki
  // comprova: sobre a definição de mesmo namespace da camada de baixo. Fora disso o
  // planejador pede a cópia da lista, porque `modifications` numa definição nova pode
  // fazer o jogo recusar a definição inteira.
  if ((!Array.isArray(raw.controls) || node?.controlOrigins) && Array.isArray(node?.value.controls)) {
    const controls = qualifyNodeControls(node);
    controls.push(entry);
    return {
      patches: localPropertiesPatch(document, node?.path ? node : { ...node, path, editable: true }, {
        controls,
      }),
      name: id,
      index,
    };
  }
  if (
    !Array.isArray(raw.controls) &&
    typeof node?.value.controls === 'string' &&
    node.value.controls.startsWith('$')
  )
    throw Error(
      'Este contêiner recebe controls por variável; não é possível inserir um filho estático sem substituir a lista dinâmica.',
    );
  // Lista própria do arquivo: só o item novo entra no texto.
  if (Array.isArray(raw.controls) && (!node?.path || node.editable) && !raw.modifications)
    return {
      patches: [{ path: [...path, 'controls', raw.controls.length], value: entry, isArrayInsertion: true }],
      name: id,
      index,
    };
  const controls = [...(raw.controls || []), entry];
  // A leaf can be inherited too. Writing its deep path directly would let
  // jsonc-parser create thin ancestor arrays and replace all inherited siblings.
  const patches = localPropertiesPatch(document, node?.path ? node : { ...node, path, editable: true }, {
    controls,
  });
  return { patches, name: id, index };
}
