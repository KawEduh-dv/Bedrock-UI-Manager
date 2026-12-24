export const dynamicTexture = texture => typeof texture === 'string' && /^(?:[#$]|\()/.test(texture.trim());
const visualTypes = ['image', 'label', 'button', 'custom', 'edit_box', 'input_panel'];
export function previewMessage(scene, width, height) {
  const visual = scene.items.filter(n => visualTypes.includes(n.value.type));
  const shown = visual.filter(
    n => !n.hidden && !n.stateHidden && !n.editorHidden && n.alpha > 0 && n.w > 0 && n.h > 0,
  );
  if (shown.some(n => n.x < width && n.y < height && n.x + n.w > 0 && n.y + n.h > 0)) return '';
  if (scene.warnings.some(w => w.includes('Referência não resolvida')))
    return 'Esta raiz depende de definições ausentes. Abra o pack ou adicione uma base em Recursos.';
  // Contêiner visível sem conteúdo é intencional, mas não quando o conteúdo está oculto:
  // controle oculto sai de scene.items e só aparece em bindingNodes.
  const hiddenVisual = (scene.bindingNodes || []).some(n => n.hidden && visualTypes.includes(n.value.type));
  if (
    !visual.length &&
    !hiddenVisual &&
    scene.items.some(n => ['panel', 'stack_panel', 'grid'].includes(n.value.type) && !n.hidden && n.alpha > 0)
  )
    return '';
  if (shown.length)
    return 'Os controles desta raiz estão fora do viewport. Ajuste o enquadramento ou confira size, offset e anchors.';
  if (
    visual.length ||
    (scene.bindingNodes || []).some(n => n.hidden) ||
    scene.warnings.some(w => w.includes('visibilidade depende'))
  )
    return 'Os controles desta raiz estão ocultos, transparentes ou sem tamanho no cenário atual. Confira Contextos, bindings e animações; o JSON não foi alterado.';
  return 'Esta definição não contém controles visuais instanciados. Escolha outra Raiz ou abra uma tela que utilize este template.';
}
