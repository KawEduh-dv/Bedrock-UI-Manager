/**
 * Avisa sempre que `playback.running` muda de ligado para desligado ou o contrário.
 *
 * A reprodução da prévia é ligada e desligada por vários caminhos: o botão global, a agulha, o editor
 * de animações, o fim natural das animações e a preparação do arquivo. Quem mostra o estado (o botão
 * global de animações) não precisa conhecer cada um deles: basta observar a propriedade.
 *
 * @example
 * const playback = { running: false };
 * watchPlaybackRunning(playback, running => console.log(running ? 'tocando' : 'parado'));
 * playback.running = true; // 'tocando'
 * @example
 * // Gravar o mesmo estado de novo não avisa.
 * playback.running = true; // nada
 * playback.running = false; // 'parado'
 *
 * Avisos: troca a propriedade por um acessor enumerável, então `{ ...playback }` e `Object.assign`
 * continuam lendo e gravando o valor normalmente. O aviso é síncrono, dentro da própria gravação; quem
 * escuta não deve gravar `running` de volta. O valor gravado é guardado como veio; a comparação usa
 * verdadeiro ou falso.
 * @param {{ running?: unknown }} playback estado da reprodução da prévia
 * @param {(running: boolean) => void} onChange chamado com o novo estado
 * @returns {() => void} desfaz a observação, deixando o valor atual como propriedade comum
 */
export function watchPlaybackRunning(playback, onChange) {
  let value = playback.running;
  Object.defineProperty(playback, 'running', {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next) {
      const changed = !!next !== !!value;
      value = next;
      if (changed) onChange(!!next);
    },
  });
  return () =>
    Object.defineProperty(playback, 'running', {
      configurable: true,
      enumerable: true,
      writable: true,
      value,
    });
}

/**
 * Troca todo o estado da reprodução pelo de `next`, sem desfazer a observação de `running`.
 *
 * Apagar as chaves uma a uma com `delete` também apagaria o acessor de `watchPlaybackRunning`, e o botão
 * global de animações deixaria de acompanhar a reprodução. Aqui `running` nunca é apagado: recebe o valor
 * de `next` pelo próprio acessor.
 *
 * @example
 * replacePlayback(playback, { ...saved, running: false }); // volta ao estado guardado, parado
 * @example
 * replacePlayback(playback, { time: 0, event: 'screen.enter', running: false });
 *
 * Avisos: sem `running` em `next`, o valor atual de `running` continua. As outras chaves que não estão em
 * `next` são apagadas.
 * @param {object} playback estado da reprodução da prévia
 * @param {object} next estado novo
 */
export function replacePlayback(playback, next) {
  for (const key of Object.keys(playback)) if (key !== 'running') delete playback[key];
  Object.assign(playback, next);
}
