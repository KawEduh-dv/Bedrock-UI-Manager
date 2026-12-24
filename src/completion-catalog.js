// Resolve expensive catalogs only when that kind of completion is requested.
// Property suggestions should never enumerate every texture or UI definition.
import { scope, evaluate } from './expression.js';
export function completionControlType(root, path, registry) {
  let value = root,
    vars = {},
    type;
  for (let i = 0; i < path.length; i++) {
    const part = path[i];
    value = value?.[part];
    const control = i === 0 || (i >= 3 && path[i - 2] === 'controls');
    if (!control || typeof part !== 'string' || !value || typeof value !== 'object' || Array.isArray(value))
      continue;
    const local = scope(vars, value),
      resolved = registry.resolve(part, value, root, new Set(), local, {}, path.slice(0, i + 1)).value;
    vars = scope(vars, resolved);
    type = evaluate(resolved.type, vars);
  }
  return type;
}
export function createCompletionCatalog(host) {
  let referenceRevision,
    references = [],
    animationRevision,
    animations = [],
    parameterStamp,
    parameters = [],
    runtimeStamp,
    runtime;
  const runtimeCatalog = () => {
    const source = host.document(),
      registrations = host.registrationDocuments?.() || [],
      stamp = [
        host.registry.revision,
        source,
        source?.revision,
        host.assets.revision,
        ...registrations.flatMap(row => [row.path, row.data]),
      ];
    if (runtimeStamp && stamp.length === runtimeStamp.length && stamp.every((v, i) => v === runtimeStamp[i]))
      return runtime;
    const events = new Set(),
      bindings = new Set(),
      namespaces = new Set(),
      files = new Set(),
      seen = new WeakSet();
    const visit = value => {
      if (!value || typeof value !== 'object' || seen.has(value)) return;
      seen.add(value);
      if (typeof value.namespace === 'string') namespaces.add(value.namespace);
      if (Array.isArray(value.ui_defs))
        for (const file of value.ui_defs) if (typeof file === 'string') files.add(file);
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === 'string') {
          if (
            [
              'play_event',
              'reset_event',
              'end_event',
              'from_button_id',
              'to_button_id',
              '$pressed_button_name',
            ].includes(key) &&
            child &&
            !/^[$#(@]/.test(child)
          )
            events.add(child);
          if (
            [
              'binding_name',
              'binding_name_override',
              'source_property_name',
              'target_property_name',
              'text',
            ].includes(key) &&
            /^#[\w.]+$/.test(child)
          )
            bindings.add(child);
        } else visit(child);
      }
    };
    for (const data of [...(host.registry.documents || []), source?.data]) visit(data);
    // Registered paths, including _ui_defs documents without a namespace.
    const overrides = new Set(registrations.map(row => row.path));
    for (const [path, parsed] of host.assets.preparedPaths || [])
      if (!overrides.has(path) && parsed.result?.data?.ui_defs) visit(parsed.result.data);
    for (const row of registrations) visit(row.data);
    runtime = {
      events: [...events],
      bindings: [...bindings],
      namespaces: [...namespaces],
      registeredFiles: [...files],
    };
    runtimeStamp = stamp;
    return runtime;
  };
  return () => ({
    translate: text => host.translate?.(text) ?? text,
    controlType: (root, path) =>
      completionControlType(
        root?.namespace ? root : { ...root, namespace: host.document()?.data?.namespace },
        path,
        host.registry,
      ),
    get references() {
      if (referenceRevision !== host.registry.revision) {
        references = [...host.registry.references.keys()];
        referenceRevision = host.registry.revision;
      }
      return references;
    },
    get animations() {
      if (animationRevision !== host.registry.revision) {
        animations = [];
        for (const [name, entry] of host.registry.references) {
          const kind =
            entry.value?.anim_type ||
            (entry.name?.includes('@') &&
              host.registry.resolve?.(entry.name, entry.value, entry.data)?.value?.anim_type);
          if (kind) animations.push(name);
        }
        animationRevision = host.registry.revision;
      }
      return animations;
    },
    get parameters() {
      const source = host.document(),
        node = host.selection?.(),
        stamp = [source, source?.revision, host.registry.revision, node?.key, host.globalRevision?.()];
      if (!parameterStamp || stamp.some((value, index) => value !== parameterStamp[index])) {
        const symbols = new Set(source?.text.match(/[#\$][\w.]+/g) || []);
        for (const values of [host.globals?.(), node?.vars])
          if (values)
            for (const key in values) {
              if (/^[#$][\w.]+$/.test(key)) symbols.add(key);
              if (typeof values[key] === 'string')
                for (const match of values[key].matchAll(/[#\$][\w.]+/g)) symbols.add(match[0]);
            }
        parameters = [...symbols];
        parameterStamp = stamp;
      }
      return parameters;
    },
    get events() {
      return runtimeCatalog().events;
    },
    get bindings() {
      return runtimeCatalog().bindings;
    },
    get namespaces() {
      return runtimeCatalog().namespaces;
    },
    get registeredFiles() {
      return runtimeCatalog().registeredFiles;
    },
    get textures() {
      return [...host.assets.paths.keys()];
    },
    get languages() {
      return Object.keys({
        ...host.assets.languages.get('en_US'),
        ...host.assets.languages.get(host.assets.locale),
      });
    },
    texturePreview: label => host.assets.load?.(label),
  });
}
