import { animationReferences } from './animation-binding.js';
import { identifier, evaluate } from './expression.js';
import { animationProperty } from './timeline.js';
export const interactionEventRows = (edges, events) =>
  events.slice(-50).map(event => ({
    ...event,
    receivers: edges
      .filter(edge => edge.kind === 'animation' && edge.event === event.event)
      .map(edge => ({ reference: edge.reference, target: edge.target.runtimeName || edge.target.name })),
    simulatedOnly: event.simulatedOnly === true || String(event.event).startsWith('preview.'),
  }));
export function inspectInteractions(scene, registry, events = [], limit = 2000, document) {
  // Limit rendered relations separately from source discovery. A late button
  // must not become a false "no local emitter" diagnostic for an early target.
  const indexed = (scene?.items || []).slice(0, Math.max(limit, 10000)),
    nodes = indexed.slice(0, limit),
    edges = [],
    diagnostics = [],
    byName = new Map(),
    outputs = new Map();
  for (const node of indexed) {
    const name = node.runtimeName || node.name.split('@')[0];
    const matches = byName.get(name) || [];
    matches.push(node);
    byName.set(name, matches);
    const value = node.value,
      vars = node.vars || {},
      ids = new Set();
    for (const mapping of Array.isArray(value.button_mappings) ? value.button_mappings : []) {
      if (evaluate(mapping.ignored, vars) === true) continue;
      const id = identifier(mapping.to_button_id, vars);
      if (typeof id === 'string' && id) ids.add(id);
    }
    if (value.type === 'toggle')
      for (const key of ['toggle_on_button', 'toggle_off_button']) {
        const id = identifier(value[key], vars);
        if (typeof id === 'string' && id) ids.add(id);
      }
    for (const id of ids) {
      const sources = outputs.get(id) || [];
      sources.push(node);
      outputs.set(id, sources);
    }
  }
  for (const target of nodes) {
    for (const reference of animationReferences({ ...target.value, ...target.raw }, target.vars || {})) {
      const found = registry.lookup(reference.replace(/^@/, ''), target.context);
      if (!found) {
        diagnostics.push({
          kind: 'missing-animation',
          target,
          message: 'Animação não encontrada: ' + reference,
        });
        continue;
      }
      const definition = registry.resolve(found.name, found.value, found.data, new Set(), target.vars).value,
        event = evaluate(definition.play_event, target.vars || {}),
        sources = outputs.get(event) || [];
      edges.push({
        kind: 'animation',
        target,
        reference,
        event,
        sources,
        definition,
        classification: sources.some(n => n.value.type === 'toggle')
          ? 'Dependente de contexto · IDs toggle_on/off documentados; emissão e reprodução por transição ainda não verificadas no Minecraft'
          : 'Estrutura JSON UI · execução Minecraft pendente',
      });
      // Inspect the whole attached chain: a destructive final segment prevents
      // replay even when the first segment is resettable. Do not rewrite policy.
      {
        let part = found;
        const seen = new Set();
        for (let step = 0; part && step < 512; step++) {
          if (seen.has(part.value)) break;
          seen.add(part.value);
          const resolved = registry.resolve(part.name, part.value, part.data, new Set(), target.vars).value,
            partReference = '@' + part.data.namespace + '.' + part.name;
          if (evaluate(resolved.destroy_at_end, target.vars || {}) === true)
            diagnostics.push({
              kind: 'animation-destroys-control',
              target,
              reference: partReference,
              message:
                'A animação ' +
                partReference +
                ' usa destroy_at_end: destrói o controle ao terminar. Resetar não recria o controle; para tocar novamente ele precisa ser instanciado de novo. Nenhuma propriedade foi alterada automaticamente.',
            });
          if (evaluate(resolved.resettable, target.vars || {}) === false)
            diagnostics.push({
              kind: 'animation-reset-disabled',
              target,
              reference: partReference,
              message:
                'A animação ' +
                partReference +
                ' tem resettable:false explícito. O reset está desativado nesta definição e foi preservado; revise essa escolha se deseja reiniciar o ciclo.',
            });
          const play = identifier(resolved.play_event, target.vars || {}),
            reset = identifier(resolved.reset_event, target.vars || {}),
            end = identifier(resolved.end_event, target.vars || {});
          if (play && play === reset)
            diagnostics.push({
              kind: 'animation-play-reset-collision',
              target,
              reference: partReference,
              message:
                'A animação ' +
                partReference +
                ' usa ' +
                play +
                ' para iniciar e resetar. O mesmo clique solicita ações concorrentes; escolha eventos distintos e teste o ciclo no Minecraft. Nenhum evento foi substituído automaticamente.',
            });
          if (play && play === end)
            diagnostics.push({
              kind: 'animation-end-retriggers-play',
              target,
              reference: partReference,
              message:
                'A animação ' +
                partReference +
                ' emite ao terminar o mesmo evento que a inicia: ' +
                play +
                '. Isso pode reativar receptores e controles de categoria. Use um evento de conclusão próprio quando necessário; nenhuma ligação foi alterada automaticamente.',
            });
          const next = evaluate(resolved.next, target.vars || {});
          part = typeof next === 'string' ? registry.lookup(next.replace(/^@/, ''), part.data) : null;
        }
      }
      if (event && !sources.length) {
        const local = [...outputs.keys()].slice(0, 8);
        diagnostics.push({
          kind: 'external-event',
          target,
          message:
            'A animação ' +
            reference +
            ' espera ' +
            event +
            ', sem emissor local nesta composição. ' +
            (local.length
              ? 'Os controles locais emitem: ' +
                local.join(', ') +
                '. Confira se o evento da ação e play_event são iguais. '
              : '') +
            'O evento também pode depender da tela, de um ancestral ou de contexto externo.',
        });
      }
    }
    const bindings = Array.isArray(target.value.bindings) ? target.value.bindings : [];
    for (const [bindingIndex, binding] of bindings.entries()) {
      if (!binding || typeof binding !== 'object' || Array.isArray(binding)) continue;
      const control = identifier(binding.source_control_name, target.vars || {});
      if (!control) continue;
      const sources = byName.get(control) || [];
      edges.push({
        kind: 'binding',
        target,
        sources,
        bindingIndex,
        binding: structuredClone(binding),
        source: control,
        property: binding.source_property_name,
        destination: binding.target_property_name,
        classification: 'Binding de view · depende da origem no contexto',
      });
      if (sources.length !== 1)
        diagnostics.push({
          kind: sources.length ? 'ambiguous-view' : 'missing-view',
          target,
          message:
            'Origem ' +
            control +
            ': ' +
            sources.length +
            ' candidatos nesta composição. Confira escopo, nome de view e dependências.',
        });
    }
  }
  const sharedEvents = [...outputs]
      .filter(([, sources]) => sources.length > 1)
      .map(([event, sources]) => ({ event, sources })),
    competing = new Map();
  for (const edge of edges.filter(edge => edge.kind === 'animation')) {
    const property = animationProperty(edge.definition.anim_type);
    if (!property || edge.definition.anim_type === 'wait') continue;
    const key = JSON.stringify([edge.target.key, edge.event || '', property]),
      group = competing.get(key) || [];
    group.push(edge);
    competing.set(key, group);
  }
  for (const group of competing.values())
    if (group.length > 1)
      diagnostics.push({
        kind: 'competing-animation',
        target: group[0].target,
        references: group.map(edge => edge.reference),
        message:
          'Revise as animações ' +
          group.map(edge => edge.reference).join(', ') +
          ': mesmo destino, propriedade ' +
          animationProperty(group[0].definition.anim_type) +
          ' e evento ' +
          (group[0].event || 'de inicialização') +
          '. A lista não define uma sequência de execução.',
      });
  // A local definition may be used by a different screen. Report its absence
  // from this composition, never as a globally unused or safe-to-delete symbol.
  if (document) {
    const used = new Set();
    for (const target of indexed)
      for (const reference of animationReferences({ ...target.value, ...target.raw }, target.vars || {})) {
        let ref = reference,
          context = target.context;
        const seen = new Set();
        for (let step = 0; step < 512 && typeof ref === 'string'; step++) {
          const found = registry.lookup(ref.replace(/^@/, ''), context);
          if (!found || seen.has(found.value)) break;
          seen.add(found.value);
          used.add(found.value);
          const resolved = registry.resolve(
            found.name,
            found.value,
            found.data,
            new Set(),
            target.vars,
          ).value;
          ref = evaluate(resolved.next, target.vars || {});
          context = found.data;
        }
      }
    for (const [name, value] of Object.entries(document))
      if (value?.anim_type && !used.has(value))
        diagnostics.push({
          kind: 'unattached-animation',
          reference: '@' + document.namespace + '.' + name,
          target: null,
          message:
            'Animação local sem destino identificado nesta composição: ' +
            name +
            '. Pode ser usada por outra tela ou por referências dinâmicas; não exclua automaticamente.',
        });
  }
  const recent = interactionEventRows(edges, events);
  const unique = new Set();
  return {
    edges,
    diagnostics: diagnostics.filter(row => {
      const key = (row.target?.key || row.reference || '') + '|' + row.message;
      if (unique.has(key)) return false;
      unique.add(key);
      return true;
    }),
    sharedEvents,
    events: recent,
    truncated: (scene?.items.length || 0) > limit,
    inspected: nodes.length,
    indexed: indexed.length,
  };
}
