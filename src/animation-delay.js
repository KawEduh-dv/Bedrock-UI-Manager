// Trechos de espera (anim_type wait) dentro de uma faixa da timeline.
//
// Um keyframe com `wait: true` marca que o trecho que chega nele é um wait: a propriedade fica parada no
// valor do keyframe anterior e o valor do próprio keyframe é o `from` do trecho seguinte. Quando esse trecho
// é o primeiro da faixa, ele é o atraso inicial e a propriedade fica com o valor do controle até o fim dele.
const round = value => Number(value.toFixed(6));
const sorted = points => structuredClone(points).sort((a, b) => a.time - b.time);

/**
 * Duração do atraso inicial da faixa, em segundos (0 quando a faixa começa animando).
 *
 * Exemplos:
 *   leadingDelay([{ time: 0, value: 0 }, { time: 0.5, value: 0, wait: true }, { time: 1.5, value: 1 }]) // 0.5
 *   leadingDelay([{ time: 0, value: 0 }, { time: 1, value: 1 }]) // 0
 *
 * Avisos:
 *   - Só o primeiro trecho conta. Uma espera no meio da faixa não é atraso inicial.
 *
 * @param {{ time: number, wait?: boolean }[]} points keyframes da faixa
 * @returns {number}
 */
export function leadingDelay(points) {
  const frames = Array.isArray(points) ? points.slice().sort((a, b) => a.time - b.time) : [];
  return frames.length > 2 && frames[1].wait ? frames[1].time - frames[0].time : 0;
}

/**
 * Cria, muda ou remove o atraso inicial da faixa. O resto da faixa anda junto, sem mudar de duração.
 *
 * Exemplos:
 *   setLeadingDelay(points, 0.5) // começa a animar em 0,5 s, com um wait de 0,5 s antes
 *   setLeadingDelay(points, 0)   // remove o wait inicial
 *
 * Avisos:
 *   - O atraso fica entre 0 e 3600 s, o limite da timeline.
 *   - Devolve uma cópia; os ids dos keyframes existentes são mantidos.
 *
 * @param {{ id?: string, time: number, value: unknown, wait?: boolean }[]} points keyframes da faixa
 * @param {number} delay atraso em segundos
 * @returns {object[]}
 */
export function setLeadingDelay(points, delay) {
  if (!Number.isFinite(delay) || delay < 0 || delay > 3600)
    throw Error('O atraso precisa estar entre 0 e 3600 s.');
  let frames = sorted(points);
  const current = leadingDelay(frames);
  if (current) {
    frames = [{ ...frames[1] }, ...frames.slice(2)].map(p => ({ ...p, time: round(p.time - current) }));
    delete frames[0].wait;
  }
  if (!(delay > 0)) return frames;
  const [first, ...rest] = frames;
  return [
    { id: 'delay_' + (first.id || 'start'), time: 0, value: structuredClone(first.value), easing: 'linear' },
    { ...first, time: round(delay), wait: true },
    ...rest.map(p => ({ ...p, time: round(p.time + delay) })),
  ];
}

/**
 * Liga ou desliga a espera no trecho que chega ao keyframe `id`.
 *
 * Exemplos:
 *   toggleWait(points, 'b') // o trecho até b vira wait: a propriedade para no valor anterior
 *   toggleWait(points, 'b') // de novo: volta a interpolar até b
 *
 * Avisos:
 *   - O primeiro keyframe não tem trecho antes dele, então não aceita espera.
 *
 * @param {{ id: string, time: number, wait?: boolean }[]} points keyframes da faixa
 * @param {string} id keyframe no fim do trecho
 * @returns {object[]}
 */
export function toggleWait(points, id) {
  const frames = sorted(points),
    index = frames.findIndex(p => p.id === id);
  if (index < 0) throw Error('Keyframe não encontrado.');
  if (index === 0) throw Error('O primeiro keyframe não tem trecho antes dele para virar espera.');
  if (frames[index].wait) delete frames[index].wait;
  else frames[index].wait = true;
  return frames;
}
