import { animationProperty } from './timeline.js';
import { evaluate } from './expression.js';
import { animationKinds } from './ui-constants.js';
export const animatedControlProperties = Object.freeze([
  'alpha',
  'offset',
  'size',
  'color',
  'uv',
  'clip_ratio',
]);
export const animationReferences = (value, vars = {}) => [
  ...new Set(
    [
      ...(Array.isArray(evaluate(value?.anims, vars)) ? evaluate(value.anims, vars) : []),
      ...animatedControlProperties.map(property => evaluate(value?.[property], vars)),
    ].filter(ref => typeof ref === 'string' && ref.startsWith('@')),
  ),
];
// `@nome` e `@namespace.nome` são a mesma animação dentro do namespace do arquivo.
export function sameAnimation(a, b, namespace) {
  const qualified = reference =>
    reference.includes('.') ? reference : '@' + namespace + '.' + reference.slice(1);
  return qualified(a) === qualified(b);
}
// Propriedades do controle que guardam a referência no lugar do valor.
export const referencedProperties = (target, reference) =>
  animatedControlProperties.filter(
    property => evaluate((target.raw || target.value)?.[property], target.vars || {}) === reference,
  );
// Valor que dá para gravar no lugar de uma referência, sem depender de variável ou dado do jogo.
export const concreteValue = value =>
  value !== undefined &&
  (Array.isArray(value)
    ? value.every(concreteValue)
    : typeof value === 'number'
      ? Number.isFinite(value)
      : typeof value === 'string' && !/^[$#@(]/.test(value));
// A propriedade foi escrita neste controle ou veio da definição herdada?
export function writtenOnControl(target, property) {
  const origin = target.origins?.[property];
  return (
    !!origin &&
    (String(origin.path[0]).includes('/') ||
      JSON.stringify(origin.path.slice(0, -1)) === JSON.stringify(target.originPath || target.path))
  );
}
export function detachEventAnimationProperties(target, reference, registry, { endpoint = 'from' } = {}) {
  if (!['from', 'to', 'remove'].includes(endpoint))
    throw Error('Escolha manter o valor inicial ou final da animação.');
  const raw = target.raw || {},
    properties = {};
  let changed = false;
  if (Array.isArray(raw.anims) && raw.anims.includes(reference)) {
    properties.anims = raw.anims.filter(ref => ref !== reference);
    changed = true;
  }
  const affected = animatedControlProperties.filter(property => raw[property] === reference);
  if (affected.length && endpoint === 'remove') {
    if (affected.some(property => !writtenOnControl(target, property)))
      throw Error(
        'Esta animação vem da definição herdada. Escolha o valor inicial ou final para trocar só neste controle.',
      );
    for (const property of affected) properties[property] = undefined;
    changed = true;
  } else if (affected.length) {
    const found = registry.lookup(reference.replace(/^@/, ''), target.context);
    if (!found) throw Error('A animação não foi encontrada para recuperar seu valor.');
    const definition = registry.resolve(found.name, found.value, found.data, new Set(), target.vars).value,
      value = evaluate(definition[endpoint], target.vars || {});
    if (!concreteValue(value))
      throw Error('O valor da animação é dinâmico ou indisponível. Edite sua origem antes de desvincular.');
    for (const property of affected) properties[property] = structuredClone(value);
    changed = true;
  }
  if (!changed)
    throw Error('O vínculo é herdado ou dinâmico. Abra sua origem para editar sem substituir outras ações.');
  return properties;
}
// Event actions coexist in anims. Replacing offset/alpha with the latest event
// would erase the base layout and disconnect an earlier opposite transition.
export function eventAnimationAttachmentProperties(
  target,
  reference,
  type,
  event,
  registry,
  { replaceReference } = {},
) {
  const inherited = target.raw?.anims ?? target.value?.anims;
  if (inherited !== undefined && !Array.isArray(inherited))
    throw Error('anims é dinâmico. Edite sua origem para preservar as ações existentes.');
  const retained = [...new Set(inherited || [])].filter(ref => ref !== replaceReference),
    properties = {};
  if (replaceReference)
    for (const property of animatedControlProperties)
      if (evaluate(target.raw?.[property] ?? target.value?.[property], target.vars) === replaceReference)
        properties[property] = reference;
  for (const ref of animationReferences(target.value || target.raw, target.vars)) {
    const found = registry.lookup(ref.replace(/^@/, ''), target.context);
    if (!found || ref === replaceReference) continue;
    const definition = registry.resolve(found.name, found.value, found.data, new Set(), target.vars).value;
    if (
      evaluate(definition.play_event, target.vars) === event &&
      animationProperty(definition.anim_type) === animationProperty(type)
    )
      throw Error(
        'Este evento já anima a mesma propriedade no destino. Edite a ação existente ou escolha outro evento para evitar concorrência.',
      );
  }
  return { ...properties, anims: Object.keys(properties).length ? retained : [...retained, reference] };
}
function referenceKind(ref, context, vars, registry) {
  const resolved = evaluate(ref, vars),
    definition = typeof resolved === 'string' && registry.lookup(resolved.replace(/^@/, ''), context);
  return (
    definition &&
    registry.resolve(definition.name, definition.value, definition.data, new Set(), vars).value.anim_type
  );
}
// Referências de `anims` que animam a propriedade. O que está escrito nela é o valor base.
export function listedAnimations(target, property, registry) {
  const vars = target.vars || {},
    list = (target.raw || target.value)?.anims;
  if (!Array.isArray(list)) return [];
  return list.filter(ref => {
    const kind = typeof ref === 'string' && referenceKind(ref, target.context, vars, registry);
    return !!kind && kind !== 'wait' && animationProperty(kind) === property;
  });
}
// Vínculo novo entra em `anims`, que mantém o valor base do controle e as outras animações da mesma
// propriedade. O canal uv fica na propriedade, como nos samples. Referência que já está no controle não
// muda de forma: se o nome muda, a nova entra no mesmo lugar, e sem mudança a resposta vem vazia.
export function animationAttachmentProperties(
  target,
  reference,
  type,
  { registry, oldReference, replacesReference } = {},
) {
  if (!animationKinds.includes(type)) throw Error('Tipo de animação não reconhecido para este vínculo.');
  const raw = target.raw || target.value,
    original = raw.anims,
    vars = target.vars || {},
    list = Array.isArray(original) ? original : [],
    replaced = new Set([oldReference, replacesReference].filter(ref => ref && ref !== reference)),
    held = value => replaced.has(evaluate(value, vars)),
    slots = animatedControlProperties.filter(property => held(raw[property]));
  if (slots.length || list.some(held)) {
    const values = Object.fromEntries(slots.map(property => [property, reference]));
    if (list.some(held))
      values.anims = slots.length
        ? list.filter(ref => !held(ref))
        : [...new Set(list.map(ref => (held(ref) ? reference : ref)))];
    return values;
  }
  if (animationReferences(raw, vars).includes(reference)) return {};
  if (original !== undefined && !Array.isArray(original))
    throw Error('anims é dinâmico. Edite sua origem antes de substituir vínculos para preservar o template.');
  if (animationProperty(type) === 'uv') return { uv: reference };
  return { anims: [...list, reference] };
}
// Animações já ligadas ao controle que disputam a propriedade no mesmo evento de início (vazio é o
// início da tela). Em uv, que tem uma só posição, é a referência que o vínculo novo substitui.
export function competingAnimations(target, reference, type, registry, event) {
  const property = animationProperty(type),
    vars = target.vars || {},
    raw = target.raw || target.value || {},
    context = target.context || { namespace: reference.slice(1).split('.')[0] },
    start = value => evaluate(value, vars) || '',
    others = ref =>
      typeof ref === 'string' && ref.startsWith('@') && !sameAnimation(ref, reference, context.namespace);
  if (property === 'uv') {
    const written = evaluate(raw.uv, vars);
    return others(written) ? [written] : [];
  }
  if (type === 'wait') return [];
  return animationReferences(raw, vars).filter(ref => {
    if (!others(ref)) return false;
    const found = registry?.lookup(ref.replace(/^@/, ''), context);
    if (!found) return false;
    const definition = registry.resolve(found.name, found.value, found.data, new Set(), vars).value;
    return (
      definition.anim_type !== 'wait' &&
      animationProperty(definition.anim_type) === property &&
      start(definition.play_event) === start(event)
    );
  });
}
// Tira a referência do controle nas duas formas. Na propriedade entra `value`; sem valor a
// propriedade sai, porque o arquivo não guarda o que havia antes do vínculo.
export function animationDetachmentProperties(target, reference, value) {
  const raw = target.raw || target.value,
    properties = {};
  if (Array.isArray(raw.anims) && raw.anims.includes(reference))
    properties.anims = raw.anims.filter(ref => ref !== reference);
  for (const property of referencedProperties(target, reference))
    properties[property] = value === undefined ? undefined : structuredClone(value);
  if (!Object.keys(properties).length)
    throw Error('O vínculo é herdado ou dinâmico. Abra sua origem para editar sem substituir outras ações.');
  return properties;
}
