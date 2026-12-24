import { animationKinds, easingNames } from './ui-constants.js';

const kinds = new Set(animationKinds),
  easings = new Set(easingNames);
// Só valores escritos à mão: variável, binding, referência ou expressão ficam para o jogo resolver.
const literalText = v => typeof v === 'string' && !/[$#@(]/.test(v);
const dynamic = v => typeof v === 'string' && !literalText(v);
const inUnitRange = v => typeof v === 'number' && v >= 0 && v <= 1;

/**
 * Confere os campos de uma definição de animação (objeto com anim_type) e devolve um aviso por campo.
 *
 * Cobre anim_type e easing fora dos nomes conhecidos, alpha e color fora de 0 a 1, frame_step que não é
 * número e next que não aponta para nenhuma definição. Valores com variável, binding ou expressão são
 * ignorados, porque só o jogo sabe o que eles valem.
 *
 * Exemplos:
 *   animationDefinitionIssues({ anim_type: 'alpha', easing: 'ease_in_out', from: 0, to: 1 })
 *   // [{ property: 'easing', code: 'animation.easing', message: 'Easing desconhecido: ease_in_out...' }]
 *   animationDefinitionIssues(def, { resolveNext: ref => registry.lookup(ref, document.data) })
 *   // inclui o aviso de next quando a referência não existe
 *
 * Avisos:
 *   - Só confere next quando resolveNext é passado; sem ele, quem chama já valida referências por outro caminho.
 *   - A faixa de 0 a 1 de alpha e color segue a wiki; o app não corrige o valor, só avisa.
 *
 * @param {Record<string, unknown>} definition definição de animação como está no JSON
 * @param {{ resolveNext?: (reference: string) => unknown }} [options]
 * @returns {{ property: string, code: string, message: string, recommendation: string }[]}
 */
export function animationDefinitionIssues(definition, { resolveNext } = {}) {
  const issues = [],
    add = (property, message, recommendation) =>
      issues.push({ property, code: 'animation.' + property, message, recommendation });
  const type = definition.anim_type;
  if (literalText(type) && !kinds.has(type))
    add(
      'anim_type',
      'Tipo de animação desconhecido: ' + type + '.',
      'Use um destes tipos: ' + animationKinds.join(', ') + '.',
    );
  if (literalText(definition.easing) && !easings.has(definition.easing))
    add(
      'easing',
      'Easing desconhecido: ' + definition.easing + '. A prévia usa linear no lugar.',
      'Escolha um easing da lista do editor de animação, como in_out_quad.',
    );
  for (const property of ['from', 'to']) {
    const value = definition[property];
    if (type === 'alpha' && typeof value === 'number' && !inUnitRange(value))
      add(
        property,
        'alpha vai de 0 a 1, mas ' + property + ' vale ' + value + '.',
        'Use um valor entre 0 e 1.',
      );
    if (type === 'color' && Array.isArray(value)) {
      if (![3, 4].includes(value.length))
        add(
          property,
          'color precisa de RGB ou RGBA em ' + property + '.',
          'Informe três ou quatro componentes.',
        );
      else if (value.some(c => !dynamic(c) && !inUnitRange(c)))
        add(
          property,
          'Cada componente de color vai de 0 a 1, mas ' + property + ' tem ' + JSON.stringify(value) + '.',
          'Use componentes entre 0 e 1.',
        );
    }
  }
  if (
    'frame_step' in definition &&
    typeof definition.frame_step !== 'number' &&
    !dynamic(definition.frame_step)
  )
    add(
      'frame_step',
      'frame_step precisa ser um número, como nos samples; o valor atual é ' +
        JSON.stringify(definition.frame_step) +
        '.',
      'Informe o passo em pixels entre um quadro e o próximo.',
    );
  const next = definition.next;
  if (
    resolveNext &&
    typeof next === 'string' &&
    next.startsWith('@') &&
    !/[$#(]/.test(next) &&
    !resolveNext(next.slice(1))
  )
    add(
      'next',
      'A próxima animação não foi encontrada: ' + next + '.',
      'Confira o nome em next ou importe o arquivo que a define.',
    );
  return issues;
}

// Campos nativos que a prévia ainda não simula; o JSON os preserva.
const unsimulated = ['start_event', 'activated', 'destroy_at_end', 'scale_from_starting_alpha'];

/**
 * Campos de uma cadeia de animação que a prévia não simula, para avisar a pessoa.
 *
 * O jogo usa start_event, activated, destroy_at_end e scale_from_starting_alpha, mas o efeito exato deles
 * não está descrito na wiki; a prévia anima como se eles não existissem e o arquivo os mantém.
 *
 * Exemplos:
 *   unsimulatedAnimationFields([{ anim_type: 'alpha', destroy_at_end: 'item' }]) // ['destroy_at_end']
 *   unsimulatedAnimationFields([{ anim_type: 'offset', activated: '#active' }, { start_event: 'x' }])
 *   // ['start_event', 'activated']
 *
 * Avisos:
 *   - Só diz quais campos existem; não confere os valores.
 *
 * @param {Iterable<Record<string, unknown> | undefined>} definitions segmentos da cadeia (valores do JSON)
 * @returns {string[]} na ordem fixa start_event, activated, destroy_at_end, scale_from_starting_alpha
 */
export function unsimulatedAnimationFields(definitions) {
  const found = new Set();
  for (const definition of definitions)
    if (definition && typeof definition === 'object')
      for (const field of unsimulated) if (field in definition) found.add(field);
  return unsimulated.filter(field => found.has(field));
}
