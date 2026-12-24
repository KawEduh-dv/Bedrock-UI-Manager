// Copiar e colar faixas de animação levando só os dados da animação, sem o estado da interface.

const plain = value => JSON.parse(JSON.stringify(value));

/**
 * Monta o conteúdo da área de transferência de animação a partir de uma faixa da timeline.
 *
 * Leva o nome, o tipo, os keyframes, o comportamento, os eventos e os campos nativos da definição.
 * Deixa de fora o que pertence à interface ou ao documento de origem: sampler, spriteView, alvo,
 * fonte e model.chain (que aponta para o documento inteiro).
 *
 * Exemplos:
 *   this.animationClipboard = copiedAnimation(this.track);
 *   copiedAnimation({ name: 'fade', model: { type: 'alpha', points }, sampler: t => t }).model.type // 'alpha'
 *
 * Avisos:
 *   - O resultado é JSON puro: funções, Set e objetos de tela não sobrevivem, de propósito.
 *   - frameSize e spriteEdited seguem junto porque o Inspector de sprite precisa deles ao colar.
 *
 * @param {{ name: string, model: Record<string, unknown>, frameSize?: unknown, spriteEdited?: boolean }} track
 * @returns {{ name: string, model: Record<string, unknown>, frameSize?: unknown, spriteEdited?: boolean }}
 */
export function copiedAnimation(track) {
  const model = { ...track.model };
  delete model.chain;
  return plain({
    name: track.name,
    model,
    ...(track.frameSize !== undefined ? { frameSize: track.frameSize } : {}),
    ...(track.spriteEdited !== undefined ? { spriteEdited: track.spriteEdited } : {}),
  });
}

/**
 * Cria uma faixa nova e independente a partir do que foi copiado com copiedAnimation.
 *
 * Exemplos:
 *   this.tracks.set(id, pastedAnimationTrack(this.animationClipboard, { id, name, target: this.target }));
 *   pastedAnimationTrack(copiado, { id: 'b|paste:fade_copy', name: 'fade_copy', target }).reference // null
 *
 * Avisos:
 *   - A faixa colada não tem definição ainda: reference e source ficam nulos até o próximo commit.
 *   - Cada chamada devolve cópia nova; colar duas vezes não compartilha keyframes.
 *
 * @param {ReturnType<typeof copiedAnimation>} copied
 * @param {{ id: string, name: string, target: unknown }} placement
 */
export function pastedAnimationTrack(copied, { id, name, target }) {
  return {
    ...plain(copied),
    id,
    name,
    target,
    source: null,
    reference: null,
    attached: false,
    external: false,
    generatedNames: new Set(),
  };
}
