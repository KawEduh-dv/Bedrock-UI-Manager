import { usageCompositions } from './usage-compositions.js';
import { evaluate } from './expression.js';
import { rootCandidates } from './model.js';
import { discoverUIContexts } from './context-editing.js';
export function discoverScreenContents(data, rootName, registry, scene) {
  const found = new Map(),
    root = scene.items.find(node => node.depth === 0),
    add = (reference, context, evidence, node) => {
      if (typeof reference !== 'string') return;
      const definition = registry.lookup(reference.replace(/^@/, ''), context);
      if (!definition) return;
      const id =
        definition.data.namespace + '.' + definition.name.split('@')[0] + '|' + (node?.key || 'declaration');
      if (found.has(id)) return;
      const members = node
          ? scene.items.filter(item => {
              for (let parent = item; parent?.key; parent = parent.parent)
                if (parent.key === node.key) return true;
              return false;
            })
          : [],
        bindings = new Set();
      for (const member of members)
        for (const symbol of JSON.stringify(member.raw.bindings || []).match(/#[\w.]+/g) || [])
          if (member.vars[symbol] === undefined) bindings.add(symbol);
      found.set(id, {
        id,
        reference,
        definition,
        node,
        evidence,
        confidence: node ? 'instantiated' : 'declared',
        visible: node
          ? members.filter(item => !item.hidden && !item.stateHidden && item.alpha > 0).length
          : 0,
        bindings: [...bindings],
        collection: node?.collectionName,
      });
    };
  if (root)
    for (const node of scene.items) {
      const rawReference = node.name.split('@')[1],
        reference = evaluate(rawReference, node.vars);
      if (typeof rawReference === 'string' && /content/i.test(rawReference))
        add(reference, node.context, 'Referência de conteúdo resolvida no layout', node);
      if (node.value.factory) {
        for (const target of Object.values(node.value.factory.control_ids || {})) {
          const reference = evaluate(target, node.vars),
            instance = scene.items.find(
              item =>
                item.parent === node &&
                String(item.name.split('@')[1]).replace(/^@/, '') === String(reference).replace(/^@/, ''),
            );
          add(reference, node.context, 'Destino declarado pela factory', instance);
        }
      }
    }
  const inspect = (value, context, vars) => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith('$') && /content/i.test(key) && typeof child === 'string') {
        const reference = evaluate(child, vars),
          node = scene.items.find(item => evaluate(item.name.split('@')[1], item.vars) === reference);
        add(reference, context, 'Parâmetro de conteúdo declarado', node);
      }
      if (key === 'variables' && Array.isArray(child))
        for (const branch of child) inspect(branch, context, vars);
    }
  };
  const rootDefinition = registry.resolve(rootName, data[rootName] || root?.raw || {}, data);
  inspect(rootDefinition.value, data, root?.vars || {});
  return {
    contents: [...found.values()],
    manual: rootCandidates(data, registry).map(definition => ({ name: definition.name, definition })),
    root,
  };
}
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export function screenContentsDialog(host) {
  if (!host.document().data) throw Error('Corrija o JSON primeiro.');
  const discovered = discoverScreenContents(host.document().data, host.root(), host.registry, host.scene()),
    dialog = el('dialog');
  dialog.className = 'studio-tool';
  dialog.setAttribute('aria-label', 'Screen Contents');
  const close = () => {
      dialog.close();
      dialog.remove();
    },
    button = (text, run) => {
      const b = el('button', text);
      b.onclick = () => {
        try {
          run();
        } catch (error) {
          host.error(error.message);
        }
      };
      return b;
    };
  dialog.append(
    el('h2', 'Screen Contents'),
    el(
      'p',
      'Instanciado significa que a composição foi encontrada no layout atual. Referências declaradas podem exigir condições ou dados do Minecraft. O escopo de edição não cria uma nova Screen no JSON.',
    ),
  );
  const usages = usageCompositions(host.document().data, host.registry);
  if (usages.length) {
    dialog.append(
      el('h3', 'Composições que usam este arquivo'),
      el(
        'p',
        'A raiz isolada mostra uma definição. Abra uma composição para ver os elementos que o arquivo de entrada reúne. Os valores de simulação continuam separados por documento.',
      ),
    );
    for (const usage of usages) {
      const source = host.source(usage.definition.data),
        section = el('fieldset');
      section.className = 'ui-usage-composition';
      section.append(
        el('legend', usage.definition.data.namespace + '.' + usage.definition.name.split('@')[0]),
        el('p', source?.relative || usage.definition.data.namespace),
        el('p', usage.references.join(' · ')),
        button('Abrir composição', () => {
          close();
          host.open(usage.definition);
        }),
      );
      dialog.append(section);
    }
  }
  const contexts = discoverUIContexts(host.document().data, host.registry);
  if (contexts.length) {
    dialog.append(el('h3', 'Contextos da UI · entradas nativas'));
    for (const context of contexts) {
      const field = el('fieldset');
      field.className = 'ui-context-root';
      field.append(
        el('legend', context.label),
        el('code', context.reference),
        el('p', context.evidence.join(' · ')),
        button('Editar apenas ' + context.label, () => {
          close();
          Promise.resolve(host.activate(context)).catch(error => host.error(error.message));
        }),
      );
      dialog.append(field);
    }
  }
  for (const entry of discovered.contents) {
    const section = el('fieldset'),
      title = el('legend', entry.reference),
      source = host.source(entry.definition.data);
    section.append(
      title,
      el(
        'p',
        (entry.confidence === 'instantiated' ? 'Instanciado' : 'Declarado; ativação não confirmada') +
          ' · ' +
          entry.evidence +
          ' · ' +
          (source?.relative || entry.definition.data.namespace),
      ),
      el(
        'p',
        entry.visible +
          ' controles visíveis · ' +
          (entry.collection ? 'Coleção ' + entry.collection : 'sem coleção'),
      ),
    );
    if (entry.bindings.length)
      section.append(el('p', 'Runtime ainda necessário: ' + entry.bindings.join(', ')));
    if (entry.node)
      section.append(
        button('Editar apenas este contexto', () => {
          close();
          host.focus(entry.node);
        }),
        button('Inspecionar raiz do contexto', () => {
          close();
          host.select(entry.node);
        }),
      );
    section.append(
      button('Editar definição compartilhada', () => {
        close();
        host.open(entry.definition);
      }),
    );
    dialog.append(section);
  }
  if (!discovered.contents.length)
    dialog.append(
      el(
        'p',
        'Nenhum Screen Content confirmado nesta composição. Escolha manualmente uma raiz para trabalhar com suas definições reais.',
      ),
    );
  const manual = el('select');
  manual.setAttribute('aria-label', 'Raiz de conteúdo manual');
  for (const row of discovered.manual) manual.append(new Option(row.name, row.name));
  dialog.append(
    el('h3', 'Seleção manual de raiz'),
    manual,
    button('Abrir raiz selecionada', () => {
      close();
      host.manual(manual.value);
    }),
    button('Sair do contexto de edição', () => {
      close();
      host.clear();
    }),
    button('Fechar', close),
  );
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
