import { evaluate } from './expression.js';

/**
 * Propriedades que um fade novo precisa no controle de destino para alcançar os filhos.
 *
 * Segundo a wiki, alpha muda só o próprio elemento. Um fade novo num controle com filhos não
 * apareceria neles, então a animação nova de alpha também liga `propagate_alpha` (D118).
 *
 * Exemplo: fade novo num painel com filhos.
 *   fadeChildrenProperties({ value: { type: 'panel', controls: [{ a: {} }] } }, 'alpha');
 *   // { propagate_alpha: true }
 *
 * Exemplo: o destino já propaga, ou a animação não é de alpha.
 *   fadeChildrenProperties({ value: { controls: [{ a: {} }], propagate_alpha: true } }, 'alpha'); // {}
 *   fadeChildrenProperties({ value: { controls: [{ a: {} }] } }, 'offset'); // {}
 *
 * Avisos:
 * - Só vale para animação criada agora. Ligar uma animação existente não muda o destino (D118).
 * - `target.raw` vale mais que `target.value`, como no Inspector; variáveis são avaliadas com `target.vars`.
 * - Destino sem filhos escritos (inclusive filhos que só vêm de factory) não recebe nada.
 *
 * @param {{ value?: object, raw?: object, vars?: object }} target controle de destino
 * @param {string} type anim_type da animação nova
 * @returns {{ propagate_alpha?: true }}
 */
export function fadeChildrenProperties(target, type) {
  const children = target?.value?.controls ?? target?.raw?.controls;
  return type === 'alpha' &&
    Array.isArray(children) &&
    children.length &&
    evaluate(target.raw?.propagate_alpha ?? target.value?.propagate_alpha, target.vars) !== true
    ? { propagate_alpha: true }
    : {};
}
