import { DependencyIndex } from './preparation.js';
import { packJsonIssue, packJsonMessage, parseUI } from './model.js';
import { animationDefinitionIssues } from './animation-diagnostics.js';
import { isUiDefinitionFile } from '../export-entries.mjs';

const normalizedPath = value => value.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
// Caminho a partir da raiz do pack: serve também para o arquivo que o índice ainda não conhece.
function relativeInPack(project, file) {
  const root = project?.root && normalizedPath(project.root) + '/';
  if (!root || !file || !normalizedPath(file).startsWith(root)) return null;
  // Conta pelo caminho como ele é: há letra que muda de tamanho em minúscula.
  const start = project.root.replaceAll('\\', '/').replace(/\/+$/, '').length + 1;
  return (project.mount ? project.mount + '/' : '') + file.replaceAll('\\', '/').slice(start);
}

// A biblioteca vanilla aberta pelo botão Samples chega como projeto, mas segue sendo referência: a
// edição sai como arquivo do pack, sem copiar o resto.
export function openPack(resources) {
  const source = resources.sources.get(resources.project);
  return source?.files?.some(file => file.role === 'vanilla') ? undefined : source;
}

// Abas que saem com o pack aberto. Só aba com edição vale pelo texto: arquivo sem edição sai do disco, com
// os bytes dele e com o que mudou fora do aplicativo. Aba de arquivo que saiu do índice, como um apagado,
// só existe no texto dela. Edição de referência protegida e documento ainda sem arquivo entram como
// arquivos a mais, com o caminho que teriam no pack.
export function projectExportTabs(resources, documents = [], project = openPack(resources)) {
  if (!project) return { open: [], changes: [], additions: [] };
  const known = new Set(project.files.map(file => file.path)),
    inside = tab => tab.path && (known.has(tab.path) || relativeInPack(project, tab.path) !== null),
    open = documents.filter(inside);
  return {
    open,
    changes: open.filter(tab => tab.dirty || !known.has(tab.path)),
    additions: documents.filter(
      tab =>
        !inside(tab) &&
        tab.dirty &&
        !tab.training &&
        (!tab.path || tab.readOnly) &&
        tab.contextProject === resources.project,
    ),
  };
}
// Arquivo real fica no caminho dele. Só documento sem arquivo ganha caminho novo, e o resumo avisa qual.
function packRelative(tab, file, project) {
  const known = file?.relative || relativeInPack(project, tab.path) || tab.identity?.relative;
  if (known) return known;
  const relative = 'ui/' + tab.name.replace(/[^\w. -]/g, '_');
  return /\.jsonc?$/i.test(relative) ? relative : relative + '.json';
}
const packTitle = project => (project.label || 'Bedrock UI export').replace(/\.(?:zip|mcpack|mcaddon)$/i, '');
// Lista todos os arquivos com JSON quebrado de uma vez.
function refuseInvalidJson(rows) {
  const invalid = new Map();
  for (const { relative, text } of rows)
    if (/\.jsonc?$/i.test(relative) && !invalid.has(relative)) {
      const issue = packJsonIssue(relative, parseUI(text));
      if (issue) invalid.set(relative, issue);
    }
  if (invalid.size)
    throw Object.assign(
      Error('JSON inválido. Corrija antes de exportar: ' + [...invalid.keys()].join(', ')),
      {
        exportIssues: [...invalid].map(([relative, issue]) => ({
          severity: 'error',
          message: packJsonMessage(relative, issue),
        })),
      },
    );
}
// O que está nas abas e o que está salvo: aba fechada com JSON quebrado também sairia no pack. Texto
// que abre com caractere de substituição veio de outra codificação, e quem confere é o processo principal.
function exportTexts(project, tabs, relativeOf) {
  const open = new Set(tabs.changes.map(tab => tab.path)),
    files = new Map((project?.files || []).map(file => [file.path, file]));
  return [
    ...[...tabs.changes, ...tabs.additions].map(tab => ({ relative: relativeOf(tab), text: tab.text })),
    ...(project?.texts || [])
      .filter(
        row =>
          !open.has(row.path) &&
          !row.text.startsWith('\uFFFD') &&
          /^(?:ui\/|manifest\.json$)/i.test(files.get(row.path)?.relative),
      )
      .map(row => ({ relative: files.get(row.path).relative, text: row.text })),
  ];
}
function packWarnings(project, additions, relativeOf) {
  const warnings = additions.map(tab =>
    tab.path
      ? 'Edição de referência protegida sai como arquivo do pack: ' + relativeOf(tab)
      : 'Documento ainda sem arquivo entra no pack como: ' + relativeOf(tab),
  );
  if (project && !project.files.some(file => file.relative.toLowerCase() === 'manifest.json'))
    warnings.push('O pack não tem manifest.json: a exportação cria um com identificador novo.');
  return warnings;
}
// Tradução de fora do pack, como a da base vanilla, não sai como arquivo inteiro: quem leva a alteração
// é o override, que grava só as chaves mudadas.
function languageWarnings(documents, exported, byPath) {
  return documents
    .filter(tab => tab.dirty && /\.lang$/i.test(tab.path || '') && !exported.includes(tab.path))
    .map(
      tab =>
        'Tradução alterada fora do pack não entra na exportação. Para levar, use Criar override no pack em Localização: ' +
        (byPath.get(tab.path)?.relative ?? tab.name),
    );
}
// Aba de outro pack com alteração não vai nesta exportação, e a pessoa precisa saber disso.
const otherPackWarnings = (resources, documents) =>
  documents
    .filter(tab => tab.dirty && tab.contextProject && tab.contextProject !== resources.project)
    .map(tab => 'Aba de outro pack fica de fora desta exportação: ' + tab.name);
// Exportação do pack aberto inteiro. Ao contrário da pasta, não depende da aba ativa.
// O pacote final só sai com manifest que declara um módulo resources (ensureManifest, em
// export-entries.mjs). Manifest sem modules também fica de fora, senão a revisão prometia a exportação e o
// erro aparecia só depois de Continuar. JSON quebrado fica com a mensagem de JSON inválido de lá.
function refuseNonResourceManifest(project) {
  const manifestPath = project?.files?.find(
      file => file.relative.replaceAll('\\', '/').toLowerCase() === 'manifest.json',
    )?.path,
    manifest = project?.texts?.find(file => file.path === manifestPath),
    data = manifest && parseUI(manifest.text).data,
    modules = data?.modules,
    resourcePack = Array.isArray(modules) && modules.some(module => module?.type === 'resources');
  if (data && typeof data === 'object' && !resourcePack)
    throw Error(
      'A origem selecionada não declara um módulo Resource Pack. Behavior Packs (BP) não podem receber arquivos JSON UI; abra a pasta do Resource Pack (RP) do addon.',
    );
}

export function projectExportPlan(resources, documents = []) {
  const project = openPack(resources);
  if (!project) throw Error('Abra um pack ou crie um com Novo pack, na tela Início.');
  const tabs = projectExportTabs(resources, documents),
    byPath = new Map([...resources.sources.values()].flatMap(s => s.files).map(f => [f.path, f])),
    relativeOf = tab => packRelative(tab, byPath.get(tab.path), project);
  refuseInvalidJson(exportTexts(project, tabs, relativeOf));
  refuseNonResourceManifest(project);
  return {
    tabs: [...tabs.open, ...tabs.additions],
    project: resources.project,
    files: tabs.additions.map(tab => ({ path: tab.path, relative: relativeOf(tab), text: tab.text })),
    changes: tabs.changes.map(tab => ({ path: tab.path, text: tab.text })),
    uiFiles: [],
    title: packTitle(project),
    warnings: [
      ...packWarnings(project, tabs.additions, relativeOf),
      ...otherPackWarnings(resources, documents),
      ...languageWarnings(
        documents,
        tabs.changes.map(tab => tab.path),
        byPath,
      ),
    ],
  };
}
// Export source documents, never the evaluated preview or simulated # values.
// The project is copied intact, so runtime texture families and custom fonts
// inside it remain available even when their exact runtime value is unknown.
export async function folderExportPlan(document, registry, resources, documents = []) {
  const project = document.formBundle ? null : openPack(resources),
    tabs = projectExportTabs(resources, documents, project),
    allFiles = [...resources.sources.values()].flatMap(s => s.files),
    byPath = new Map(allFiles.map(f => [f.path, f])),
    files = new Map(),
    uiFiles = new Set(),
    warnings = [],
    external = new Set(),
    index = new DependencyIndex();
  const relativeOf = tab => packRelative(tab, byPath.get(tab.path), project),
    own = byPath.get(document.path),
    main = { ...own, path: document.path, relative: relativeOf(document), role: 'project' },
    // Com pack aberto, a aba ativa precisa ser dele ou de uma fonte de recursos: o que sobra, como a
    // aba de boas-vindas ou um arquivo de outra pasta, não ganha caminho no pack.
    foreign = project && !own && ![...tabs.changes, ...tabs.additions].includes(document);
  if (foreign)
    warnings.push(
      'Aba de fora do pack aberto não entra na exportação. Para levar, salve o arquivo dentro do pack: ' +
        document.name,
    );
  refuseInvalidJson([
    ...(foreign ? [] : [{ relative: main.relative, text: document.text }]),
    ...exportTexts(project, tabs, relativeOf),
  ]);
  refuseNonResourceManifest(project);
  const source = data => {
    const open = documents.find(d => d.data === data),
      file = resources.documentSources.get(data) || byPath.get(open?.path);
    return file
      ? { ...file, text: open?.text ?? file.text }
      : open
        ? {
            path: open.path,
            relative: relativeOf(open),
            text: open.text,
            role: open.readOnly ? 'vanilla' : 'project',
          }
        : null;
  };
  const include = (file, text) => {
    if (!file || file.role === 'vanilla') {
      if (file) external.add(file.relative);
      return;
    }
    const relative = file.relative.replaceAll('\\', '/');
    if (relative === 'manifest.json' || relative === 'ui/_ui_defs.json') return;
    const existing = files.get(relative.toLowerCase());
    if (existing && existing.path !== file.path && existing.text !== text)
      throw Error('Dependências com o mesmo caminho: ' + relative);
    const row = { path: file.path, relative, ...(text !== undefined ? { text } : {}) };
    files.set(relative.toLowerCase(), row);
    if (isUiDefinitionFile(relative)) uiFiles.add(relative);
  };
  if (!foreign) include(main, document.text);
  for (const tab of tabs.additions)
    if (tab !== document) include({ path: tab.path, relative: relativeOf(tab), role: 'project' }, tab.text);
  const textureRefs = new Set(),
    literals = new Set(),
    globals = { ...resources.globals };
  for (const open of documents)
    if (
      open !== document &&
      open.contextProject === resources.project &&
      /_global_variables\.json$/i.test(open.name) &&
      !open.readOnly
    ) {
      if (!open.valid) throw Error('Variáveis globais inválidas: ' + open.name);
      Object.assign(globals, open.data);
      include(
        byPath.get(open.path) || { path: open.path, relative: relativeOf(open), role: 'project' },
        open.text,
      );
    }
  const bundleDocuments = foreign
    ? []
    : document.formBundle
      ? documents.filter(d => d.formBundle === document.formBundle)
      : [document];
  for (const member of bundleDocuments) {
    if (!member.valid) throw Error('Formulário inválido: ' + member.name);
    if (member !== document)
      include({ path: member.path, relative: 'ui/' + member.name, role: 'project' }, member.text);
    for (const entry of registry.entries(member.data).values()) {
      const graph = await index.prepare(member.data, entry.name, registry, { globals, source });
      for (const file of graph.files.values())
        include(file, documents.find(d => d.path === file.path)?.text ?? file.text);
      for (const texture of graph.textures) textureRefs.add(texture);
      for (const row of graph.references)
        if (!row.target) warnings.push('Definição não resolvida: ' + row.reference);
      for (const row of graph.pending) warnings.push('Referência de runtime não resolvida: ' + row.reference);
      for (const definition of graph.definitions) {
        // next quebrado já sai como definição não resolvida acima.
        if (definition.value?.anim_type !== undefined)
          for (const issue of animationDefinitionIssues(definition.value))
            warnings.push('Animação ' + definition.id + ': ' + issue.message);
        const pending = [definition.value];
        while (pending.length) {
          const value = pending.pop();
          if (typeof value === 'string')
            for (const match of value.matchAll(/['"](textures\/[\w./ -]+)['"]/g)) literals.add(match[1]);
          else if (value && typeof value === 'object') pending.push(...Object.values(value));
        }
      }
    }
  }
  for (const reference of textureRefs) {
    const path = resources.texturePath(reference),
      file = byPath.get(path);
    if (file) {
      include(file);
      // The graph knows the texture, not the extension the JSON wrote: every twin goes with it.
      for (const twin of resources.textureVariants?.get(reference)?.values() ?? []) include(byPath.get(twin));
      const stem = file.relative.replace(/\.[^.]+$/, '');
      for (const sidecar of allFiles.filter(f => f.source === file.source && f.relative === stem + '.json'))
        include(sidecar, documents.find(d => d.path === sidecar.path)?.text);
    } else if (!/[#$()]/.test(reference)) warnings.push('Textura não encontrada nas fontes: ' + reference);
  }
  // A quoted prefix in a computed path is a family, not one missing filename.
  for (const prefix of literals) {
    const family = allFiles.filter(
      f => f.relative.startsWith(prefix) && /\.(png|jpg|jpeg|tga|json)$/i.test(f.relative),
    );
    for (const file of family) include(file, documents.find(d => d.path === file.path)?.text);
    if (!family.length) warnings.push('Família de texturas sem arquivos disponíveis: ' + prefix);
  }
  // Preserve custom language/global inputs used by expressions and labels.
  for (const file of resources.files)
    if (
      file.role !== 'vanilla' &&
      (/\.lang$/i.test(file.relative) ||
        /(?:^|\/)_(?:global_variables)\.json$/i.test(file.relative) ||
        file.relative === 'texts/languages.json')
    )
      include(file, documents.find(d => d.path === file.path)?.text);
  // Arquivo que ninguém editou é lido do disco: os bytes dele chegam à exportação como estão.
  const edited = new Set([...tabs.changes, ...documents.filter(tab => tab.dirty)].map(tab => tab.path)),
    rows = [...files.values()].map(({ text, ...row }) =>
      !row.path || edited.has(row.path) ? { ...row, text } : row,
    );
  refuseInvalidJson(rows.filter(file => file.text !== undefined));
  return {
    project: project?.id || project?.root,
    files: rows,
    changes: tabs.changes.map(tab => ({ path: tab.path, text: tab.text })),
    uiFiles: [...uiFiles],
    title: foreign ? packTitle(project) : document.name.replace(/\.jsonc?$/i, ''),
    warnings: [
      ...new Set([
        ...warnings,
        ...packWarnings(project, tabs.additions, relativeOf),
        ...otherPackWarnings(resources, documents),
        ...languageWarnings(
          documents,
          [...tabs.changes, ...files.values()].map(row => row.path),
          byPath,
        ),
      ]),
    ],
    external: [...external].filter(relative => !files.has(relative.toLowerCase())),
  };
}
