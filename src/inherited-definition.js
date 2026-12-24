// Gravação de uma definição de animação que herda de outra (`nome@base`): a filha só guarda o que é dela.

const stable = value =>
  JSON.stringify(value, (_key, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map(key => [key, item[key]]),
        )
      : item,
  );

/**
 * Reduz a definição compilada de uma filha `nome@base` aos campos que ela precisa escrever.
 *
 * Explicação: a timeline edita a definição já resolvida, com os campos que vêm da base. Gravar tudo
 * copiaria na filha o que ela herdava, e mudar a base deixaria de valer para ela (D11). Um campo fica
 * quando a filha já o escrevia ou quando o valor novo é diferente do herdado.
 *
 * @example
 * // base: { anim_type: 'alpha', duration: 1, from: 0, to: 1 }; filha: { to: 0.5 }
 * ownDefinitionFields({ anim_type: 'alpha', duration: 1, from: 0, to: 0.3 }, { to: 0.5 }, base);
 * // → { to: 0.3 }
 * @example
 * // A duração mudou: a filha passa a escrever duration, e o resto continua herdado.
 * ownDefinitionFields({ anim_type: 'alpha', duration: 2, from: 0, to: 0.5 }, { to: 0.5 }, base);
 * // → { to: 0.5, duration: 2 }
 *
 * Avisos: campo que só a base tem e que a definição compilada não traz continua herdado, porque a
 * filha não tem como apagar um campo da base. Sem a base resolvida (`inherited` nulo), devolve a
 * definição compilada inteira, como antes. A ordem segue a da filha e depois a da definição compilada.
 * @param {Record<string, unknown>} compiled definição compilada pela timeline
 * @param {Record<string, unknown>} own o que a filha escreve hoje no arquivo
 * @param {Record<string, unknown> | null | undefined} inherited o que ela herda da base, já resolvido
 * @returns {Record<string, unknown>}
 */
export function ownDefinitionFields(compiled, own, inherited) {
  if (!inherited || typeof inherited !== 'object') return compiled;
  const mine = own && typeof own === 'object' ? own : {},
    result = {};
  for (const key of [...Object.keys(mine), ...Object.keys(compiled)]) {
    if (Object.hasOwn(result, key) || compiled[key] === undefined) continue;
    if (Object.hasOwn(mine, key) || stable(compiled[key]) !== stable(inherited[key]))
      result[key] = compiled[key];
  }
  return result;
}
