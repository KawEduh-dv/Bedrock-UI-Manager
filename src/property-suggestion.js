import { controlProperties, propertyMetadata } from './ui-schema.js';

/**
 * Valor que o diálogo "Adicionar propriedade" põe no campo, e de onde ele vem. A ordem é:
 * o valor que o controle já tem pela herança, a medida que a prévia usa (size), o padrão da
 * documentação e, por último, o valor inicial do aplicativo. Assim adicionar a propriedade sem
 * mexer no campo não muda a prévia.
 *
 * Exemplo: num painel sem size, `suggestedPropertyValue(node, 'size')` devolve
 * `{ value: ['100%', '100%'], origin: 'current' }`, a medida que a prévia já usa.
 * Exemplo: num controle sem layer, devolve `{ value: 0, origin: 'documented' }`.
 *
 * Aviso: `origin: 'current'` descreve a prévia do aplicativo, não uma garantia do jogo.
 */
export function suggestedPropertyValue(node, property) {
  // controls e anims abrem os próprios editores; o valor do campo não é usado.
  if (['controls', 'animations'].includes(controlProperties[property]?.kind))
    return { value: controlProperties[property].value ?? null, origin: 'authoring' };
  const current = node?.value?.[property];
  if (current !== undefined) return { value: current, origin: 'current' };
  if (property === 'size' && Array.isArray(node?.sizeSpec))
    return { value: node.sizeSpec, origin: 'current' };
  const documented = propertyMetadata(property).documentedDefault;
  if (documented !== undefined) return { value: documented, origin: 'documented' };
  return { value: controlProperties[property]?.value ?? null, origin: 'authoring' };
}

export const suggestionOrigins = {
  current: 'valor que o controle já usa na prévia',
  documented: 'padrão da documentação',
  authoring: 'valor inicial sugerido pelo aplicativo',
};
