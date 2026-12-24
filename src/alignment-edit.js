import { Document, Registry, attachNamespace } from './model.js';
import { layout } from './layout.js';
import { localPropertiesPatch, protectedTargetError } from './local-property.js';
import { planContextEdit, contextPathIdentity } from './context-editing.js';

// Resolve every row against the preceding draft. Two inherited siblings can
// materialize the same controls list; planning them against the original would
// silently discard the first sibling's override.
export function planAlignmentEdit(
  owner,
  rows,
  { registry, root, width, height, globals = {}, options = {}, context = false } = {},
) {
  if (!owner.valid) throw Error('Corrija o JSON antes de posicionar controles.');
  if (owner.readOnly) throw protectedTargetError(owner);
  if (rows.some(row => ['stack_panel', 'grid'].includes(row.node.parent?.value?.type)))
    throw Error(
      'Este layout automático organiza os filhos. Selecione o contêiner ou desagrupe pelo menu do controle.',
    );
  const before = owner.text,
    draft = new Document({ text: before, name: owner.name });
  const dependencies = registry.documents.filter(data => data !== owner.data),
    index = new Registry();
  index.animationAssets = registry.animationAssets;
  const scene = () => {
    attachNamespace(draft.data, owner.data.namespace);
    index.set([draft.data, ...dependencies]);
    return layout(draft.data, root, index, width, height, globals, {
      ...options,
      nodeOverrides: new Map(),
      controlValues: undefined,
    });
  };
  for (const row of rows) {
    const current = scene().items.find(
      node => contextPathIdentity(node.path) === contextPathIdentity(row.node.path),
    );
    if (!current) throw Error('Um controle mudou de origem. Atualize a seleção.');
    draft.editMany(
      context
        ? planContextEdit(draft, current, row.values, index).patches
        : localPropertiesPatch(draft, current, row.values),
    );
  }
  const result = scene();
  for (const row of rows) {
    const current = result.items.find(
      node => contextPathIdentity(node.path) === contextPathIdentity(row.node.path),
    );
    if (!current || Math.abs(current.x - row.rect.x) > 0.1 || Math.abs(current.y - row.rect.y) > 0.1)
      throw Error(
        'O layout automático ou uma expressão impede esta posição. Selecione o contêiner ou edite seu layout.',
      );
  }
  return { document: owner, before, after: draft.text };
}
