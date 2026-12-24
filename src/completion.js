import {
  wikiContexts,
  wikiContextKeys,
  wikiAllowed,
  documentedSymbols,
  wikiCatalog,
} from './wiki-ui-catalog.js';
import { valueCompletions } from './completion-values.js';
import { propertyDocumentationDOM } from './property-documentation.js';
import { propertyMetadata } from './ui-schema.js';
import { getLocation, parse } from 'jsonc-parser';
import { documentLimitIssue } from './document-limits.js';
import { propertyHelp, propertyEnums as enums, propertyAllowedForType } from './ui-schema.js';
import { supplementalAllowed } from './supplemental-ui-catalog.js';
export { propertyHelp } from './ui-schema.js';
const prefixIsReference = text => /^[#$@]/.test(text);
export function completionLocation(text, pos) {
  const location = getLocation(text, pos),
    node = location.previousNode;
  if (node?.type === 'property' && pos > node.offset && pos <= node.offset + node.length)
    location.isAtPropertyKey = true;
  return location;
}
export function completionSource(catalog) {
  return context => {
    const text = context.state.doc.toString();
    // O leitor de posição é recursivo e não aguenta o que passa dos limites do documento.
    if (documentLimitIssue(text)) return null;
    const pos = context.pos,
      location = completionLocation(text, pos);
    let before = context.matchBefore(/[\w.$#@/\-]*/);
    if (!before) return null;
    const line = text.slice(Math.max(0, pos - 500), pos);
    const prop =
      /"([\w_]+)"\s*:\s*"[^"\n]*$/.exec(line)?.[1] ||
      (typeof location.path.at(-1) === 'number' ? location.path.at(-2) : location.path.at(-1));
    const node = location.previousNode;
    const closedKey =
      location.isAtPropertyKey &&
      node?.type === 'property' &&
      pos === node.offset + node.length &&
      text[pos - 1] === '"';
    if (closedKey) before = { from: node.offset + 1, to: pos, text: node.value };
    const inString =
      closedKey ||
      (['string', 'property'].includes(node?.type) &&
        text[node.offset] === '"' &&
        pos > node.offset &&
        (pos < node.offset + node.length || text[pos - 1] !== '"'));
    // Empty quoted keys and compatible value positions are useful before a
    // prefix exists. Blank lines outside a property still keep normal editing.
    const eventValue = ['play_event', 'reset_event', 'end_event', 'from_button_id', 'to_button_id'].includes(
      prop,
    );
    const contextualValue =
      !location.isAtPropertyKey &&
      (valueCompletions(prop, { inString }).length > 0 ||
        Object.hasOwn(enums, prop) ||
        ['texture', 'text', 'easing', 'next', 'grid_item_template', 'anims', 'namespace', 'ui_defs'].includes(
          prop,
        ) ||
        eventValue ||
        String(prop).includes('binding') ||
        prefixIsReference(before.text));
    const afterColon = /"[\w_]+"\s*:\s*$/.test(line);
    if (!context.explicit && !location.isAtPropertyKey && (!contextualValue || (!inString && !afterColon)))
      return null;
    if (!context.explicit && location.isAtPropertyKey && !inString) return null;
    const data = catalog(),
      prefix = before.text;
    const root = parse(text),
      parentPath = location.path.slice(0, -1);
    let owner = root;
    for (const key of parentPath) owner = owner?.[key];
    const rawType = owner?.type,
      resolvedType = data.controlType?.(root, parentPath),
      inheritedType = wikiCatalog.typeSections[resolvedType]
        ? resolvedType
        : wikiCatalog.typeSections[rawType]
          ? rawType
          : undefined,
      contextName =
        wikiContexts[typeof parentPath.at(-1) === 'number' ? parentPath.at(-2) : parentPath.at(-1)];
    let choices;
    if (
      location.isAtPropertyKey &&
      !prefix.startsWith('$') &&
      (!prefix.startsWith('#') || contextName === 'property-bag')
    ) {
      const contextKeys = contextName
        ? new Set(wikiContextKeys(contextName))
        : owner?.anim_type
          ? new Set(wikiContextKeys('animations'))
          : null;
      const allowed = key =>
        supplementalAllowed(key, { type: inheritedType, animType: owner?.anim_type, context: contextName }) ??
        (contextKeys
          ? contextKeys.has(key) && wikiAllowed(key, inheritedType, contextName, owner?.renderer) !== false
          : propertyAllowedForType(key, inheritedType));
      choices = Object.entries(propertyHelp)
        .filter(([key]) => allowed(key))
        .map(([label, info]) => ({
          label,
          type: 'property',
          propertyKey: true,
          info: () =>
            propertyDocumentationDOM(propertyMetadata(label), {
              translate: data.translate,
              documentation: typeof window !== 'undefined' && window.studio?.documentation,
            }),
          apply: inString ? label : JSON.stringify(label) + ': ',
        }));
    } else if (prefix.startsWith('@') || prop === 'grid_item_template' || prop === 'next' || prop === 'anims')
      choices = (
        ['next', 'anims'].includes(prop) ? (data.animations ?? data.references) : data.references
      ).map(ref => ({
        label: (prefix.startsWith('@') || ['next', 'anims'].includes(prop) ? '@' : '') + ref,
        type: 'class',
      }));
    else if (Object.hasOwn(enums, prop) && !prefixIsReference(prefix))
      choices = enums[prop].map(label => ({ label, type: 'enum' }));
    else if (
      prefix.startsWith('$') ||
      prefix.startsWith('#') ||
      String(prop).includes('binding') ||
      prop === 'source_property_name' ||
      prop === 'target_property_name'
    )
      choices = [...new Set([...data.parameters, ...(data.bindings || [])])]
        .map(label => ({
          label,
          type: label.startsWith('$') ? 'variable' : 'property',
          detail: 'Encontrado no projeto; confira o escopo',
        }))
        .concat(documentedSymbols('Hardcoded Binding Names', prefix.startsWith('$') ? '$' : '#'));
    else if (eventValue)
      choices = [
        ...(data.events || []).map(label => ({
          label,
          type: 'constant',
          detail: 'Evento encontrado no projeto; confira o contexto de runtime',
        })),
        ...documentedSymbols('Hardcoded Button IDs'),
      ];
    else if (prop === 'collection_name') choices = documentedSymbols('Hardcoded Collection Names');
    else if (prop === 'namespace')
      choices = (data.namespaces || []).map(label => ({ label, type: 'namespace' }));
    else if (prop === 'ui_defs')
      choices = (data.registeredFiles || []).map(label => ({ label, type: 'text' }));
    else if (prop === 'texture')
      choices = data.textures.map(label => ({
        label,
        type: 'constant',
        info: async () => {
          const root = document.createElement('div');
          root.className = 'json-texture-help';
          const caption = document.createElement('p');
          caption.textContent = label;
          root.append(caption);
          const image = await data.texturePreview?.(label);
          if (image) {
            const thumbnail = document.createElement('img');
            thumbnail.src = image.src;
            thumbnail.alt = label;
            root.prepend(thumbnail);
          }
          return root;
        },
      }));
    else if (prop === 'text') choices = data.languages.map(label => ({ label, type: 'text' }));
    else choices = (enums[prop] || []).map(label => ({ label, type: 'enum' }));
    if (!location.isAtPropertyKey && typeof location.path.at(-1) !== 'number') {
      const forms = valueCompletions(prop, { inString });
      if (!prefix.length) choices = [...forms, ...choices];
    }
    const seenLabels = new Set();
    return {
      from: before.from,
      inString,
      closedKey,
      node,
      property: prop,
      propertyKey: location.isAtPropertyKey,
      options: choices
        .filter(
          (c, i, all) =>
            c.label.toLowerCase().startsWith(prefix.toLowerCase()) &&
            !seenLabels.has(c.label) &&
            seenLabels.add(c.label),
        )
        .slice(0, location.isAtPropertyKey ? 600 : 150)
        .map(c => ({
          ...c,
          detail: c.detail && (data.translate?.(c.detail) ?? c.detail),
          apply: c.apply || (inString ? c.label : JSON.stringify(c.label)),
        })),
      validFor: /^[\w.$#@/\-]*$/,
    };
  };
}
