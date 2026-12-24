import { controls, walk, parseUI } from './model.js';
import { controlGraph } from './control-transfer.js';

export function auditNativeDocument(document, registry, assets) {
  if (!document.valid) return { issues: document.issues, graph: null };
  const entries = data => controls(data).map(n => ({ ...n, context: data, vars: assets?.globals || {} }));
  let graph, baseline;
  const old = parseUI(document.saved || document.text),
    issues = [];
  try {
    graph = controlGraph(entries(document.data), registry, {
      source: data => assets?.documentSources?.get(data),
      maxDefinitions: 6000,
    });
    baseline = old.issues.length
      ? null
      : controlGraph(entries({ ...old.data, namespace: document.data.namespace }), registry, {
          maxDefinitions: 6000,
        });
  } catch (error) {
    return {
      issues: [
        {
          message: 'Auditoria de dependências parcial: ' + error.message,
          severity: 'warning',
          category: 'analyzer',
          path: [],
          offset: 0,
        },
      ],
      graph: null,
    };
  }
  const add = (message, severity = 'warning', path = []) =>
    issues.push({ message, severity, path, offset: document.offset(path) });
  for (const id of graph.missing)
    add('Dependência JSON UI ausente: ' + id, baseline?.missing.includes(id) ? 'warning' : 'error');
  const knownTextures = new Set(baseline?.textures.keys() || []);
  for (const reference of graph.textures.keys())
    if (assets?.files?.length && !assets.texturePath(reference))
      add('Textura literal não encontrada: ' + reference, knownTextures.has(reference) ? 'warning' : 'error');
  const oldNodes = new Map(walk(old.data).map(n => [JSON.stringify(n.path), n.value]));
  for (const node of walk(document.data)) {
    const original = oldNodes.get(JSON.stringify(node.path));
    for (const key of Object.keys(node.value))
      if (key.startsWith('_editor'))
        add(
          'Metadado de prévia persistido: ' + key + '. Remova-o do JSON exportado.',
          Object.hasOwn(original || {}, key) ? 'warning' : 'error',
          [...node.path, key],
        );
    if (
      node.value.modifications &&
      !node.name.includes('@') &&
      node.value.type &&
      !original?.modifications &&
      !(registry.layers?.get(document.data.namespace + '.' + node.name) || []).some(
        row => row.data !== document.data && assets?.documentSources?.get(row.data)?.path !== document.path,
      )
    )
      add(
        'modifications foi introduzido em um controle com definição própria. Materialize controls ou use um contexto de herança válido antes de exportar.',
        'error',
        [...node.path, 'modifications'],
      );
  }
  for (const definition of graph.definitions.values())
    if (
      definition.source &&
      definition.source.role !== 'vanilla' &&
      definition.source.source !== assets?.project &&
      definition.source.path !== document.path
    )
      add(
        'Dependência externa ao pack de destino: ' +
          definition.id +
          ' · ' +
          definition.source.relative +
          '. Inclua a definição ou declare o pack que a fornece.',
      );
  if (graph.dynamic.length)
    add(
      graph.dynamic.length +
        ' referências de template dependem de parâmetros/contexto. Confira a composição que as instancia.',
      'info',
    );
  return { issues, graph };
}

export function uiRegistration(files, rows = [], vanillaPaths = new Set()) {
  const file = files.find(f => f.relative === 'ui/_ui_defs.json'),
    source = file && rows.find(r => r.path === file.path);
  let data = { ui_defs: [] };
  if (source) {
    const parsed = parseUI(source.text);
    if (parsed.issues.length) throw Error('_ui_defs.json contém erros.');
    data = parsed.data;
  }
  if (!Array.isArray(data.ui_defs)) throw Error('_ui_defs.json precisa de ui_defs como lista.');
  const registered = new Set(data.ui_defs.map(path => path.replaceAll('\\', '/')));
  const textByPath = new Map(rows.map(r => [r.path, r.text]));
  return {
    file,
    source,
    data,
    registered,
    missing: files.filter(f => {
      if (
        !/\.jsonc?$/i.test(f.relative) ||
        registered.has(f.relative) ||
        vanillaPaths.has(f.relative) ||
        /(^|\/)_(ui_defs|global_variables)\.json$/i.test(f.relative)
      )
        return false;
      // Arquivo quebrado aparece como JSON inválido, não como UI a registrar.
      const parsed = textByPath.has(f.path) ? parseUI(textByPath.get(f.path)) : null;
      return parsed && !parsed.issues.length && typeof parsed.data?.namespace === 'string';
    }),
  };
}
