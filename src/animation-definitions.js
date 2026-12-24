// Definições de animação carregadas, inclusive as que herdam anim_type de outra (nome@base).

/**
 * Diz se a definição é uma animação, olhando o valor resolvido com herança.
 *
 * Exemplos:
 *   isAnimationDefinition(registry, registry.references.get('m.reuse')) // true: tem anim_type
 *   isAnimationDefinition(registry, registry.references.get('m.child')) // true: "child@m.reuse" herda anim_type
 *
 * Avisos:
 *   - Só resolve a herança quando o nome tem @; definição comum é lida direto.
 *   - Herança quebrada (base ausente ou em ciclo) conta como não animação, sem lançar erro.
 *
 * @param {{ resolve: Function }} registry registro de definições do app
 * @param {{ name: string, value: object, data: object }} definition entrada de registry.references
 * @returns {boolean}
 */
export function isAnimationDefinition(registry, definition) {
  if (!definition?.value || typeof definition.value !== 'object') return false;
  if (definition.value.anim_type) return true;
  if (!String(definition.name || '').includes('@')) return false;
  try {
    return !!registry.resolve(definition.name, definition.value, definition.data).value?.anim_type;
  } catch {
    return false;
  }
}

/**
 * Todas as definições de animação do registro, na ordem de registry.references.
 *
 * Exemplos:
 *   animationDefinitionEntries(registry).map(([ref]) => ref) // ['m.reuse', 'm.child']
 *   for (const [ref, definition] of animationDefinitionEntries(registry)) select.append(new Option(ref, ref));
 *
 * Avisos:
 *   - A referência vem sem @, como as chaves de registry.references.
 *
 * @param {{ references: Map<string, object>, resolve: Function }} registry
 * @returns {[string, object][]}
 */
export function animationDefinitionEntries(registry) {
  return [...registry.references.entries()].filter(([, definition]) =>
    isAnimationDefinition(registry, definition),
  );
}
