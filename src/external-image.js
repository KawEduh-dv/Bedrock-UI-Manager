import { dynamicTexture } from './preview-diagnostics.js';

// The preview reads files up to this size; a larger one still opens in the external program.
const previewLimit = 32 * 1024 * 1024;
const opening = result => {
  if (result.copied)
    return 'Esta imagem é protegida. O app criou uma cópia no pack, no mesmo caminho, e abriu a cópia no editor externo';
  if (result.reused) return 'Esta imagem é protegida. O editor externo abriu a cópia que já está no pack';
  return result.size > previewLimit
    ? 'Imagem aberta no editor externo, mas arquivos acima de 32 MB não aparecem na prévia'
    : 'Imagem aberta no editor externo. Ao salvar lá, a prévia atualiza sozinha';
};
export const canOpenExternally = (studio = globalThis.window?.studio) =>
  typeof studio?.externalTexture === 'function';
/**
 * Asks the main process to open a texture in the external program, and says what happened.
 *
 * The main process decides between the file itself and a copy in the pack. When something comes
 * out of it, the file watcher brings the new pixels back: nothing here waits for the program.
 *
 * Example: from a button of the Inspector.
 *   const opened = await openExternalImage(assets, node.value.texture);
 *   if (opened) status.textContent = opened.message;
 *
 * Example: the file behind a reference.
 *   const { file, copied } = await openExternalImage(assets, 'textures/ui/button');
 *
 * Warning: resolves to null when the person cancels the choice of a program, which is not an error.
 * Rejects with a message ready for the screen when the texture has no file to open.
 */
export async function openExternalImage(assets, reference, studio = globalThis.window?.studio) {
  if (!canOpenExternally(studio)) throw Error('O editor externo só funciona no aplicativo de computador.');
  const name = String(reference ?? '');
  if (!name || dynamicTexture(name))
    throw Error('Esta textura só é definida durante o jogo. Escolha uma imagem do pack para abrir.');
  const file = assets.texturePath(name);
  if (!file)
    throw Error(
      'O arquivo desta textura não está nas fontes abertas. Confira o caminho ou recarregue os recursos.',
    );
  const result = await studio.externalTexture({ action: 'edit', file, project: assets.project });
  return (
    result && { ...result, message: [opening(result), result.label, result.relative ?? name].join(' · ') }
  );
}
