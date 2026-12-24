// Gravação das definições de uma faixa: só vai para o arquivo o que mudou.

function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .filter(key => value[key] !== undefined)
        .sort()
        .map(key => JSON.stringify(key) + ':' + stable(value[key]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}

/**
 * Monta os patches das definições compiladas, pulando as que já estão iguais no arquivo.
 *
 * Explicação: compara cada definição nova com a que está em `data` na mesma chave, sem
 * olhar a ordem das chaves. Igual não gera patch; diferente ou ausente gera um patch com a
 * definição inteira (o editor de texto mantém a ordem e o formato do que já existe).
 *
 * Exemplo 1: definitionPatches({a: {to: 1}}, {a: {to: 1}}) → []
 * Exemplo 2: definitionPatches({a: {to: 1}}, {a: {to: 2}, b: {to: 0}}) → patches de a e b
 *
 * Avisos: numa cadeia longa, mudar um keyframe só regrava os segmentos que ele toca, e o
 * custo da gravação deixa de crescer com o tamanho da cadeia. Remoções não passam por aqui.
 *
 * @param {Record<string, unknown>} data dados atuais do documento
 * @param {Record<string, unknown>} replaced definições compiladas, por chave do arquivo
 * @returns {{path: string[], value: unknown}[]}
 */
export function definitionPatches(data, replaced) {
  return Object.entries(replaced)
    .filter(([key, value]) => !Object.hasOwn(data || {}, key) || stable(data[key]) !== stable(value))
    .map(([key, value]) => ({ path: [key], value }));
}
