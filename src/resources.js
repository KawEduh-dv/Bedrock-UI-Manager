import { dynamicTexture } from './preview-diagnostics.js';
import { parseUI, attachNamespace, packJsonIssue, packJsonMessage } from './model.js';
import { unreadLinks } from './resource-links.js';
import { imageFailure, readErrorCode, transientRead } from './texture-failure.js';
export { transientRead };
/**
 * Repeats a read while the file is locked. A program saving an image holds it for a moment, and
 * that is no reason to fail.
 *
 * Example: read the bytes of an image someone may be saving.
 *   const data = await patientRead(() => window.studio.image(file));
 *
 * Example: give up sooner.
 *   await patientRead(read, { attempts: 2 });
 *
 * Warning: any other failure, such as a missing file, is thrown right away. A lock that does not go
 * away ends in a message ready for the screen.
 */
export async function patientRead(read, { attempts = 5, firstMs = 100 } = {}) {
  for (let attempt = 1; ; attempt++)
    try {
      return await read();
    } catch (error) {
      if (!transientRead(error)) throw error;
      if (attempt >= attempts)
        throw Object.assign(
          Error(
            'O arquivo desta imagem está em uso por outro programa. Espere ele terminar de salvar e tente de novo.',
          ),
          { friendly: true },
        );
      await new Promise(resolve => setTimeout(resolve, firstMs * 2 ** (attempt - 1)));
    }
}
/**
 * Where resources come from, from the layer that loses to the one that wins. Resolution and the
 * Resources window both read this list, so what the window says is what happens. Inside a layer
 * the source added last wins. A source with no role, or an unknown one, counts as the open pack.
 *
 * Example: sort sources so that the winner comes last.
 *   sources.sort((a, b) => sourceLayer(a.role) - sourceLayer(b.role));
 *
 * Example: say the order out loud.
 *   sourceLayers.map(layer => layer.name).join(' → ');
 *
 * Warning: the order between packs is the same whatever the extension of each file. That follows
 * the wiki, which says assets are overwritten by path, and still has to be confirmed in the game
 * for a .png over a .tga.
 */
export const sourceLayers = [
  { name: 'Base vanilla', roles: ['vanilla'] },
  { name: 'pastas extras', roles: ['extra'] },
  { name: 'pack aberto', roles: ['project', 'archive'] },
];
export function sourceLayer(role) {
  const layer = sourceLayers.findIndex(({ roles }) => roles.includes(role));
  return layer < 0 ? sourceLayers.length - 1 : layer;
}
/**
 * Which file a reference with no extension opens when one source has the same name twice. This
 * order is a choice of the preview: neither the samples nor the wiki state the rule of the game,
 * so the name also gets a warning in Diagnostics until someone confirms it in Minecraft.
 */
export const textureExtensions = ['png', 'tga', 'jpg', 'jpeg'];
// The two lists above in words, for the Resources window, so the text cannot drift from the code.
export function sourcePrecedence() {
  const names = textureExtensions.map(name => '.' + name);
  return (
    sourceLayers.map(layer => layer.name).join(' → ') +
    '. Cada camada substitui as anteriores, qualquer que seja a extensão do arquivo, e entre pastas extras vale a adicionada por último. No mesmo pack, vale a extensão escrita no JSON; sem ela, a prévia usa ' +
    names.slice(0, -1).join(', ') +
    ' e ' +
    names.at(-1) +
    ', nessa ordem, que ainda não foi confirmada no Minecraft.'
  );
}
const imageExtension = /\.(png|jpe?g|tga)$/i;
// Every extension of a name like botao.png.png: the identity of an identity has to be itself.
const imageExtensions = /(?<=[^/])(\.(png|jpe?g|tga))+$/i;
const extensionOf = reference => imageExtension.exec(reference)?.[1].toLowerCase();
const canonicalKeys = new Map();
/**
 * One identity per texture, however the JSON spells it: separators, a leading `./` or `/`,
 * the image extension and letter case do not name a different file. Dynamic references
 * (`#binding`, `$variable`, expressions) are returned unchanged.
 */
export function canonicalTexture(reference) {
  const text = String(reference ?? '');
  let key = canonicalKeys.get(text);
  if (key === undefined) {
    key = dynamicTexture(text)
      ? text
      : text
          .replaceAll('\\', '/')
          .split('/')
          .filter(part => part && part !== '.')
          .join('/')
          .replace(imageExtensions, '')
          .normalize('NFC')
          .toLowerCase();
    if (canonicalKeys.size >= 8192) canonicalKeys.clear();
    canonicalKeys.set(text, key);
  }
  return key;
}
// True for a value that names a texture: the texture property, or any literal path in textures/.
export function textureReference(value, property = '') {
  if (typeof value !== 'string' || !value || dynamicTexture(value)) return false;
  return property === 'texture' || canonicalTexture(value).startsWith('textures/');
}
// Keyed by the identity of a reference, so every consumer shares one entry per texture.
export class TextureMap extends Map {
  constructor(identity = canonicalTexture) {
    super();
    this.identity = identity;
  }
  get(reference) {
    return super.get(this.identity(reference));
  }
  has(reference) {
    return super.has(this.identity(reference));
  }
  set(reference, value) {
    return super.set(this.identity(reference), value);
  }
  delete(reference) {
    return super.delete(this.identity(reference));
  }
  // Drops what is filed under a key that the identity no longer gives.
  prune() {
    for (const key of this.keys()) if (this.identity(key) !== key) super.delete(key);
  }
}
export function parseLang(text) {
  const values = {};
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    values[line.slice(0, eq).trim()] = line
      .slice(eq + 1)
      .split('\t#')[0]
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t');
  }
  return values;
}
const parsedFiles = new Map(),
  parsedObjects = new WeakMap();
export const resourceParseStats = { hits: 0, misses: 0 };
function cachedParse(file) {
  const known = parsedObjects.get(file);
  if (known?.text === file.text) {
    resourceParseStats.hits++;
    return known.result;
  }
  const key = file.path || file.relative,
    old = parsedFiles.get(key);
  if (old?.text === file.text) {
    resourceParseStats.hits++;
    parsedObjects.set(file, old);
    return old.result;
  }
  resourceParseStats.misses++;
  const result = parseUI(file.text);
  parsedFiles.delete(key);
  parsedFiles.set(key, { text: file.text, result });
  parsedObjects.set(file, { text: file.text, result });
  let bytes = 0;
  for (const e of parsedFiles.values()) bytes += e.text.length * 2;
  while (parsedFiles.size > 2048 || (bytes > 32 * 1048576 && parsedFiles.size > 1)) {
    const first = parsedFiles.keys().next().value;
    bytes -= parsedFiles.get(first).text.length * 2;
    parsedFiles.delete(first);
  }
  return result;
}
// A extração de um pack importado é cópia de trabalho: tão editável quanto a pasta de um projeto.
export const editableRole = role => role === 'project' || role === 'archive';
// The identity of a texture ignores letter case, so its sidecar has to be found the same way.
const texturesFolder = /^textures\//i;
// Which files of a source hold text the preview needs. `declared` is what _ui_defs.json lists.
const indexedText = (file, declared) =>
  !file.image &&
  ((/\.jsonc?$/i.test(file.path) &&
    (file.relative.startsWith('ui/') ||
      texturesFolder.test(file.relative) ||
      file.relative.startsWith('items/') ||
      file.relative === 'texts/languages.json' ||
      declared.has(file.relative) ||
      !file.relative.includes('/'))) ||
    /\.lang$/i.test(file.path));
export class Resources {
  constructor() {
    this.files = [];
    const imageMap = () => new TextureMap(reference => this.imageKey(reference));
    this.images = imageMap();
    this.imageStatus = imageMap();
    this.imageLoads = imageMap();
    this.imageVersions = imageMap();
    this.imageRetries = imageMap();
    this.imageRetry = { firstMs: 100, longestMs: 4000, patienceMs: 3000 };
    this.imageGeneration = 0;
    this.imageListeners = new Set();
    this.fileListeners = new Set();
    this.fileRevisions = new Map();
    this.revisionEpoch = 0;
    this.watchedDocuments = [];
    this.paths = new Map();
    this.textureVariants = new Map();
    this.textureSpellings = new Map();
    this.textureNames = new Map();
    this.metadata = new TextureMap();
    this.brokenSidecars = new TextureMap();
    this.sources = new Map();
    this.globals = {};
    this.documents = [];
    this.languages = new Map();
    this.locale = 'pt_BR';
    this.root = null;
    this.syntax = new WeakMap();
    this.preparedPaths = new Map();
    this.rebuild();
  }
  async open(folder) {
    return this.add(folder);
  }
  async add(folder) {
    const read = await this.readTexts(folder);
    // Só troca o pack com tudo lido: reindexar não pode deixar um intervalo sem pack aberto.
    const id = folder.id || folder.root,
      previous = this.sources.get(id);
    const editable = ['project', 'archive'].includes(folder.role || 'project');
    // Exemplos Bedrock (openAsProject) mostra a base vanilla como pasta aberta sem trocar o papel dela:
    // continua referência, como o processo principal a registrou (BLD-21).
    if (editable || folder.openAsProject) {
      for (const [key, s] of this.sources)
        if (['project', 'archive'].includes(s.role || 'project')) {
          this.sources.delete(key);
          if (s.base) this.sources.set(key, s.base);
        }
      this.root = folder.root;
      this.project = id;
    }
    // Pack de projeto na mesma raiz de uma base guarda a base para ela voltar quando outro pack abrir.
    const base = editable && (previous?.role === 'vanilla' ? previous : previous?.base);
    this.sources.set(id, { ...folder, ...read, ...(base ? { base } : {}) });
    this.rebuild();
    await this.syncWatches();
    return read.texts;
  }
  async readTexts(folder) {
    const definitions = folder.files.filter(f => /(^|\/)_(ui_defs)\.json$/i.test(f.relative));
    const declarations = definitions.length ? await window.studio.index(definitions.map(f => f.path)) : [];
    const declared = new Set(
      declarations
        .flatMap(f => parseUI(f.text).data?.ui_defs || [])
        .filter(v => typeof v === 'string')
        .map(v => v.replaceAll('\\', '/')),
    );
    const files = folder.files.filter(f => indexedText(f, declared));
    const texts = [];
    for (let i = 0; i < files.length; i += 400)
      texts.push(...(await window.studio.index(files.slice(i, i + 400).map(f => f.path))));
    const itemTexts = [];
    for (const source of folder.itemSources || []) {
      const entries = source.files.filter(f => /^items\/.*\.jsonc?$/i.test(f.relative));
      for (let i = 0; i < entries.length; i += 400)
        itemTexts.push(...(await window.studio.index(entries.slice(i, i + 400).map(f => f.path))));
    }
    return { texts, itemTexts, declared };
  }
  // Tells the main process what to watch: every source, and any open file outside them.
  async syncWatches(documents = this.watchedDocuments) {
    this.watchedDocuments = documents;
    try {
      this.watching = await globalThis.window?.studio?.watchResources?.({
        sources: [...this.sources.keys()],
        documents,
      });
    } catch (error) {
      console.warn(error.message);
    }
    return this.watching;
  }
  indexable(file) {
    const source = this.sources.get(file.source);
    return !!source && indexedText(file, source.declared || new Set());
  }
  /**
   * Brings the indexed sources in line with rows from the file watcher. `texts` holds the contents
   * already read for the JSON and .lang rows. Rows of a source that is no longer open are ignored.
   * A new file row replaces nothing else, and a changed image is read again without a rebuild.
   *
   * Example: a file appeared in the pack.
   *   assets.applyFileChanges([{ type: 'created', path, relative, image: true, source: root }]);
   *
   * Example: a sidecar changed, with its new text.
   *   assets.applyFileChanges([{ type: 'changed', path, relative, source: root }], [{ path, text }]);
   *
   * Warning: returns `{ texts, structure, modified }`, where `modified` holds the paths whose
   * text is new, and redraws nothing beyond the image notices. The caller decides what else to
   * rebuild.
   */
  applyFileChanges(changes, texts = []) {
    const contents = new Map(texts.map(row => [row.path, row])),
      outcome = { texts: false, structure: false, modified: new Set() };
    for (const [id, source] of this.sources) {
      const rows = changes.filter(change => change.source === id);
      if (!rows.length) continue;
      const files = new Map(source.files.map(file => [file.path, file])),
        indexed = new Map(source.texts.map(row => [row.path, row]));
      for (const { type, ...row } of rows) {
        const file = files.get(row.path),
          text = contents.get(row.path);
        if (type === 'deleted') {
          outcome.structure = files.delete(row.path) || outcome.structure;
          outcome.texts = indexed.delete(row.path) || outcome.texts;
          continue;
        }
        if (file) Object.assign(file, { size: row.size, mtimeMs: row.mtimeMs });
        else {
          files.set(row.path, row);
          outcome.structure = true;
        }
        if (text && indexed.get(row.path)?.text !== text.text) {
          indexed.set(row.path, text);
          outcome.texts = true;
          outcome.modified.add(row.path);
        }
      }
      source.files = [...files.values()];
      source.texts = [...indexed.values()];
    }
    if (outcome.texts || outcome.structure) this.rebuild();
    // A cached image announces itself when the new read ends. One outside the cache has no read
    // to wait for, and whoever shows a thumbnail of it still has to know.
    let unannounced = false;
    for (const change of changes.filter(row => row.image)) {
      this.touchFile(change.path);
      if (change.type === 'deleted' || !this.invalidateFile(change.path).length) unannounced = true;
    }
    if (unannounced) this.notifyImages();
    for (const listener of this.fileListeners) listener(changes);
    return outcome;
  }
  /**
   * A value that changes every time the bytes of an image may have changed: on a report from the
   * file watcher, and when a read replaces the bitmap. Anything derived from the pixels, such as a
   * thumbnail, is valid only for the revision it was made from.
   *
   * Example: a cache of thumbnails.
   *   const fresh = cached?.revision === assets.fileRevision(path);
   *
   * Example: take the revision after the read, because the read itself moves it.
   *   const image = await assets.load(reference);
   *   cache.set(path, { revision: assets.fileRevision(path), url: render(image) });
   *
   * Warning: it says nothing about order. Compare it for equality only.
   */
  fileRevision(file) {
    return this.revisionEpoch + ':' + (this.fileRevisions.get(String(file).toLowerCase()) || 0);
  }
  // The revision of the file a reference opens, or null when it opens none.
  textureRevision(reference) {
    const file = this.texturePath(reference);
    return file ? this.fileRevision(file) : null;
  }
  touchFile(file) {
    const key = String(file).toLowerCase();
    this.fileRevisions.set(key, (this.fileRevisions.get(key) || 0) + 1);
  }
  // Hears each batch of the file watcher, after the resources took it in. Returns how to stop.
  onFileChange(listener) {
    this.fileListeners.add(listener);
    return () => this.fileListeners.delete(listener);
  }
  async reindexSource(id) {
    const source = this.sources.get(id);
    if (!source) return;
    Object.assign(source, await this.readTexts(source));
    this.rebuild();
  }
  preparedFile(path, text) {
    const entry = this.preparedPaths.get(path);
    return entry?.text === text
      ? { ...entry.result, text, tree: this.syntax.get(entry.result.data) }
      : undefined;
  }
  /**
   * Takes new text for files that are already indexed, read outside the file watcher, as when a tab
   * reloads from disk. Returns the paths whose text changed. A path no source indexes is ignored.
   *
   * Example: the tab took the disk version.
   *   assets.updateTexts([{ path, text, lossless, readOnly }]);
   *
   * Example: know whether anything has to be redrawn.
   *   if (assets.updateTexts(rows).length) render();
   *
   * Warning: the rows replace the indexed ones as they are, and file sizes and dates are left alone.
   * Changes reported by the watcher go through applyFileChanges.
   */
  updateTexts(changes) {
    const modified = [];
    for (const source of this.sources.values())
      for (const row of changes) {
        const old = source.texts.find(t => t.path === row.path);
        if (old && old.text !== row.text) {
          source.texts[source.texts.indexOf(old)] = row;
          modified.push(row.path);
        }
      }
    if (modified.length) this.rebuild();
    return modified;
  }
  remove(id) {
    this.sources.delete(id);
    this.rebuild();
    void this.syncWatches();
  }
  rebuild() {
    this.revision = (this.revision || 0) + 1;
    this.preparedPaths.clear();
    const oldFiles = new Map(this.files.map(f => [f.path, f])),
      oldTargets = new Map([...this.imageStatus.keys()].map(key => [key, this.texturePath(key)])),
      hadVariants = this.textureVariants.size > 0;
    this.paths.clear();
    this.textureVariants.clear();
    this.textureSpellings.clear();
    this.textureNames.clear();
    this.metadata.clear();
    this.brokenSidecars.clear();
    this.documents = [];
    this.documentSources = new WeakMap();
    this.globals = {};
    this.globalFiles = [];
    this.languages.clear();
    const effective = new Map(),
      fileByPath = new Map(
        [...this.sources.values()].flatMap(source => source.files.map(file => [file.path, file])),
      );
    const order = [...this.sources.values()].sort((a, b) => sourceLayer(a.role) - sourceLayer(b.role));
    // JSON quebrado do pack fica fora da indexação, e a pessoa precisa saber qual. Texto que abre com
    // caractere de substituição veio de outra codificação, e quem confere é o processo principal.
    this.invalidFiles = [];
    for (const source of order.filter(row => editableRole(row.role || 'project')))
      for (const text of source.texts) {
        const relative = fileByPath.get(text.path)?.relative;
        if (!/\.jsonc?$/i.test(relative) || text.text.startsWith('\uFFFD')) continue;
        const issue = packJsonIssue(relative, cachedParse(text));
        if (issue)
          this.invalidFiles.push({
            path: text.path,
            relative,
            line: issue.line,
            column: issue.column,
            offset: issue.offset,
            message: packJsonMessage(relative, issue),
          });
      }
    this.invalidFiles.sort((a, b) => a.relative.localeCompare(b.relative));
    this.itemDefinitions = [];
    for (const source of order)
      for (const text of [...source.texts, ...(source.itemTexts || [])]) {
        const parsed = cachedParse(text);
        if (!parsed.issues.length && parsed.data?.['minecraft:item'])
          this.itemDefinitions.push({
            value: parsed.data['minecraft:item'],
            path: text.path,
            source: source.id || source.root,
          });
      }
    this.contextNamespaces = new Map();
    const namespaces = new Map();
    for (const source of order)
      for (const text of source.texts) {
        const file = fileByPath.get(text.path);
        if (!file || !file.relative.startsWith('ui/') || !/\.jsonc?$/i.test(file.relative)) continue;
        const parsed = cachedParse(text);
        if (parsed.issues.length) continue;
        const namespace = parsed.data.namespace || namespaces.get(file.relative);
        if (namespace) {
          namespaces.set(file.relative, namespace);
          this.contextNamespaces.set(file.path, namespace);
          attachNamespace(parsed.data, namespace);
        }
      }
    for (const source of order) for (const file of source.files) effective.set(file.relative, file);
    // Dictionaries layer by key, so a custom language/global file can override
    // a few entries while the vanilla catalog remains available for preview.
    for (const source of order)
      for (const textFile of source.texts) {
        const file = fileByPath.get(textFile.path);
        if (file?.relative.endsWith('_global_variables.json')) {
          const parsed = cachedParse(textFile);
          if (!parsed.issues.length) {
            Object.assign(this.globals, parsed.data);
            this.globalFiles.push({ path: textFile.path, data: parsed.data, role: source.role });
          }
        }
        if (/\.lang$/i.test(textFile.path)) {
          const locale = textFile.path
            .replaceAll('\\', '/')
            .split('/')
            .at(-1)
            .replace(/\.lang$/i, '');
          this.languages.set(locale, { ...this.languages.get(locale), ...parseLang(textFile.text) });
        }
      }
    this.files = [...effective.values()].sort((a, b) => sourceLayer(b.role) - sourceLayer(a.role));
    const images = this.files.filter(f => f.image);
    this.indexTextures(order);
    for (const file of images) {
      const key = file.relative.replace(imageExtension, ''),
        name = key.split('/').at(-1).toLowerCase();
      if (!this.textureNames.has(name)) this.textureNames.set(name, []);
      this.textureNames.get(name).push(key);
    }
    const textsByPath = new Map(order.flatMap(s => s.texts.map(t => [t.path, t])));
    for (const file of this.files.filter(f => !f.image)) {
      const textFile = textsByPath.get(file.path);
      if (!textFile) continue;
      const text = textFile.text;
      if (/\.lang$/i.test(file.path)) {
        const locale = file.relative
          .split('/')
          .at(-1)
          .replace(/\.lang$/i, '');
        continue;
      }
      const result = cachedParse(textFile);
      this.preparedPaths.set(file.path, { text, result });
      if (result.issues.length) {
        if (texturesFolder.test(file.relative))
          this.brokenSidecars.set(file.relative.replace(/\.jsonc?$/i, ''), file);
        continue;
      }
      if (texturesFolder.test(file.relative)) {
        // this.files comes from the highest priority down, whatever the extension of the sidecar.
        const texture = file.relative.replace(/\.jsonc?$/i, '');
        if (!this.metadata.has(texture)) this.metadata.set(texture, result.data);
      } else if (file.relative.endsWith('_global_variables.json')) continue;
      else if (typeof result.data.namespace === 'string') {
        this.documents.push(result.data);
        this.documentSources.set(result.data, { ...file, text, lossless: textFile.lossless });
      }
    }
    const effectivePaths = new Set(this.files.map(f => f.path));
    for (const source of [...order].reverse())
      for (const textFile of source.texts) {
        if (effectivePaths.has(textFile.path)) continue;
        const parsed = cachedParse(textFile);
        this.preparedPaths.set(textFile.path, { text: textFile.text, result: parsed });
        if (parsed.issues.length || typeof parsed.data.namespace !== 'string') continue;
        const file = fileByPath.get(textFile.path);
        this.documents.push(parsed.data);
        this.documentSources.set(parsed.data, { ...file, text: textFile.text, lossless: textFile.lossless });
      }
    if (hadVariants || this.textureVariants.size)
      for (const map of [
        this.images,
        this.imageStatus,
        this.imageLoads,
        this.imageVersions,
        this.imageRetries,
      ])
        map.prune();
    for (const key of this.imageStatus.keys()) {
      const oldPath = oldTargets.get(key),
        newPath = this.texturePath(key);
      if (
        this.imageStatus.get(key)?.state === 'missing' ||
        oldPath !== newPath ||
        oldFiles.get(oldPath) !== fileByPath.get(newPath)
      )
        this.forgetImage(key);
    }
    this.trimImages();
  }
  // `sources` goes from the lowest priority to the highest. A source that has a texture replaces
  // whatever came before it as a whole, so the extension of a file never decides between packs.
  indexTextures(sources) {
    const chosen = new Map();
    for (const source of sources) {
      const own = new Map();
      for (const file of source.files) {
        if (!file.image) continue;
        const canonical = canonicalTexture(file.relative),
          twins = own.get(canonical);
        if (twins) twins.push(file);
        else own.set(canonical, [file]);
      }
      for (const [canonical, files] of own) chosen.set(canonical, files);
    }
    const rank = file => textureExtensions.indexOf(extensionOf(file.relative));
    for (const [canonical, files] of chosen) {
      const [file] = files.length > 1 ? files.sort((a, b) => rank(a) - rank(b)) : files,
        key = file.relative.replace(imageExtension, '');
      this.paths.set(key, file.path);
      this.paths.set(canonical, file.path);
      if (key !== canonical) this.textureSpellings.set(canonical, key);
      if (files.length < 2) continue;
      const variants = new Map();
      for (const row of files)
        if (!variants.has(extensionOf(row.relative))) variants.set(extensionOf(row.relative), row.path);
      if (variants.size > 1) this.textureVariants.set(canonical, variants);
    }
  }
  translate(key, parameters = []) {
    let text = this.languages.get(this.locale)?.[key] ?? this.languages.get('en_US')?.[key] ?? key;
    return formatTranslation(text, parameters);
  }

  /**
   * The file a reference opens. The highest source that has the texture decides, whatever the
   * extension of its file and of the reference. Inside that source, the extension written in the
   * reference comes first, then the order of `textureExtensions`.
   *
   * Example: the pack has a .png and vanilla has a .tga of the same name.
   *   assets.texturePath('textures/items/apple'); // the .png of the pack
   *   assets.texturePath('textures/items/apple.tga'); // still the .png of the pack
   *
   * Example: one pack has both.
   *   assets.texturePath('textures/ui/k.tga'); // k.tga
   *   assets.texturePath('textures/ui/k'); // k.png
   *
   * Warning: this is the rule of the preview. How the game chooses between a .png and a .tga is
   * still to be confirmed in Minecraft.
   */
  texturePath(texture) {
    const canonical = canonicalTexture(texture);
    return this.textureVariants.get(canonical)?.get(extensionOf(texture)) ?? this.paths.get(canonical);
  }
  // The cache key of a reference. A name with two files in one source has one key per file, so two
  // controls that spell different extensions do not share a bitmap. Any other name has one key.
  imageKey(reference) {
    const canonical = canonicalTexture(reference),
      extension = this.textureVariants.has(canonical) && extensionOf(reference),
      file = extension && this.textureVariants.get(canonical).get(extension);
    return file && file !== this.paths.get(canonical) ? canonical + '.' + extension : canonical;
  }
  // The shortest reference that opens this file: with no extension, unless a twin would answer it.
  fileReference(file) {
    const reference = file.relative.replace(imageExtension, '');
    return this.textureVariants.has(canonicalTexture(reference)) && this.texturePath(reference) !== file.path
      ? file.relative
      : reference;
  }
  textureMetadata(texture) {
    return this.metadata.get(texture) || {};
  }
  // The link an unresolved reference would go through, if the scan left one out of its path.
  linkFor(reference) {
    const canonical = canonicalTexture(reference);
    return (
      unreadLinks(this.sources.values()).find(link => {
        const folder = canonicalTexture(link.relative);
        return canonical === folder || canonical.startsWith(folder + '/');
      }) ?? null
    );
  }
  // Cached keys whose file is `file`. Compares physical paths, so any spelling is found.
  textureKeys(file) {
    const target = String(file).toLowerCase();
    return [...new Set([...this.imageStatus.keys(), ...this.images.keys()])].filter(
      key => this.texturePath(key)?.toLowerCase() === target,
    );
  }
  // The file changed: whatever is being read is outdated, and the good image stays until the new one.
  invalidateFile(file) {
    const keys = this.textureKeys(file);
    for (const key of keys) this.refreshImage(key);
    return keys;
  }
  reloadImages() {
    this.revisionEpoch++;
    const keys = [...new Set([...this.imageStatus.keys(), ...this.images.keys()])];
    for (const key of keys) {
      if (this.texturePath(key)) this.refreshImage(key);
      else this.forgetImage(key);
    }
    return keys;
  }
  refreshImage(texture) {
    const spelled = this.imageStatus.get(texture)?.reference ?? texture,
      // The spelling that opened this entry can be the name of a twin by now.
      reference = this.imageKey(spelled) === this.imageKey(texture) ? spelled : texture;
    this.retireImageRead(texture);
    void this.readImage(reference);
  }
  // Bumping the version makes any read in flight discard its bytes when it comes back.
  retireImageRead(texture) {
    this.imageVersions.set(texture, (this.imageVersions.get(texture) || 0) + 1);
    this.imageLoads.delete(texture);
    this.clearImageRetry(texture);
  }
  // Every texture state change reaches the listeners, once per task. Nothing waits on a callback
  // passed to load(): whoever draws a texture hears about every load, whoever started it.
  onImageChange(listener) {
    this.imageListeners.add(listener);
    return () => this.imageListeners.delete(listener);
  }
  notifyImages() {
    if (this.imageNotice) return;
    this.imageNotice = true;
    queueMicrotask(() => {
      this.imageNotice = false;
      for (const listener of this.imageListeners) listener();
    });
  }
  setImageStatus(texture, status) {
    this.imageStatus.set(texture, status);
    this.notifyImages();
  }
  forgetImage(texture) {
    this.retireImageRead(texture);
    this.images.delete(texture);
    this.imageStatus.delete(texture);
    this.notifyImages();
  }
  trimImages() {
    let bytes = 0;
    const pinned = new Set([...(this.pinned || [])].map(reference => this.imageKey(reference)));
    for (const img of this.images.values()) bytes += (img?.naturalWidth || 0) * (img?.naturalHeight || 0) * 4;
    for (const [key, img] of this.images) {
      if (bytes <= 128 * 1048576 && this.images.size <= 512) break;
      if (pinned.has(key) || !img?.complete) continue;
      bytes -= img.naturalWidth * img.naturalHeight * 4;
      this.images.delete(key);
      this.imageStatus.delete(key);
    }
    this.decodedBytes = bytes;
  }
  clearImageCache() {
    this.revisionEpoch++;
    this.imageGeneration = (this.imageGeneration || 0) + 1;
    for (const key of this.imageRetries.keys()) this.clearImageRetry(key);
    this.images.clear();
    this.imageStatus.clear();
    this.imageLoads.clear();
    this.decodedBytes = 0;
  }
  async load(texture) {
    if (typeof texture !== 'string') return null;
    if (this.imageLoads.has(texture)) return this.imageLoads.get(texture);
    if (dynamicTexture(texture)) {
      this.setImageStatus(texture, {
        state: 'unresolved',
        reference: texture,
        reason: 'Textura dinâmica sem valor resolvido. Configure o binding ou variável em Contextos.',
      });
      return null;
    }
    const existing = this.images.get(texture);
    if (existing?.complete && existing.naturalWidth) return existing;
    // A known failure stays until the file changes; reading it again would only blink the preview.
    if (['missing', 'error'].includes(this.imageStatus.get(texture)?.state)) return null;
    return this.readImage(texture);
  }
  readImage(texture) {
    const file = this.texturePath(texture);
    if (!file) {
      this.markMissing(texture);
      return null;
    }
    const version = this.imageVersions.get(texture),
      generation = this.imageGeneration,
      current = () => version === this.imageVersions.get(texture) && generation === this.imageGeneration;
    const pending = this.readImageFile(texture, file, current).finally(() => {
      if (this.imageLoads.get(texture) === pending) this.imageLoads.delete(texture);
    });
    this.imageLoads.set(texture, pending);
    return pending;
  }
  async readImageFile(texture, file, current) {
    if (!this.images.get(texture)?.naturalWidth) {
      this.images.set(texture, null);
      if (this.imageStatus.get(texture)?.state !== 'loading')
        this.setImageStatus(texture, { state: 'loading', reference: texture });
    }
    // A read that lost its turn hands over to the one that replaced it, with the newest bytes.
    const superseded = () => this.imageLoads.get(texture) ?? this.images.get(texture) ?? null;
    try {
      const data = await window.studio.image(file);
      if (!current()) return superseded();
      if (!data) throw Error('Arquivo indisponível ou formato não suportado.');
      const img = new Image();
      img.src = data;
      await img.decode();
      if (!current()) return superseded();
      this.clearImageRetry(texture);
      if (this.texturePath(texture) !== file) {
        this.forgetImage(texture);
        return null;
      }
      this.images.set(texture, img);
      this.touchFile(file);
      this.setImageStatus(texture, { state: 'ready', reference: texture });
      this.trimImages();
      return img;
    } catch (error) {
      if (!current()) return superseded();
      if (transientRead(error)) return this.retryImage(texture);
      this.clearImageRetry(texture);
      const reason = imageFailure(error, { name: texture, file });
      if (readErrorCode(error) === 'ENOENT') {
        this.markMissing(texture, reason);
        return null;
      }
      this.images.delete(texture);
      this.setImageStatus(texture, {
        state: 'error',
        reference: texture,
        reason,
        detail: String(error.message || error),
      });
      return null;
    }
  }
  markMissing(texture, reason) {
    const name = canonicalTexture(texture).split('/').at(-1),
      candidates = [...new Set(this.textureNames.get(name) || [])].slice(0, 5);
    this.images.delete(texture);
    this.setImageStatus(texture, {
      state: 'missing',
      reference: texture,
      candidates,
      reason:
        reason ??
        'Caminho não encontrado nas fontes de recursos: ' +
          texture +
          (candidates.length ? '. Mesmo nome em: ' + candidates.join(', ') : '.'),
    });
  }
  // The file is there but cannot be read now. The good image stays and the read comes back by
  // itself, because releasing a lock produces no file system event.
  retryImage(texture) {
    const retry = this.imageRetries.get(texture) || { attempts: 0, since: Date.now() },
      delay = Math.min(this.imageRetry.firstMs * 2 ** retry.attempts, this.imageRetry.longestMs);
    clearTimeout(retry.timer);
    retry.attempts++;
    retry.timer = setTimeout(() => {
      if (!this.imageLoads.has(texture)) void this.readImage(texture);
    }, delay);
    retry.timer.unref?.();
    this.imageRetries.set(texture, retry);
    const kept = this.images.get(texture),
      status = {
        reference: texture,
        retrying: true,
        reason:
          'O arquivo está em uso por outro programa ou sem permissão de leitura. A leitura será repetida sozinha.',
      };
    const waiting = Date.now() - retry.since < this.imageRetry.patienceMs;
    if (kept?.naturalWidth) {
      // A short lock goes unnoticed. Past the patience, the person has to know the image is old.
      const told = this.imageStatus.get(texture)?.stale,
        next = { ...status, state: 'ready', stale: !waiting };
      if (waiting || told) this.imageStatus.set(texture, next);
      else this.setImageStatus(texture, next);
      return kept;
    }
    this.setImageStatus(texture, { ...status, state: waiting ? 'loading' : 'error' });
    return null;
  }
  clearImageRetry(texture) {
    clearTimeout(this.imageRetries.get(texture)?.timer);
    this.imageRetries.delete(texture);
  }
}

export function formatTranslation(text, parameters = []) {
  let index = 0;
  text = String(text).replace(/%(?:(\d+)\$)?[sd]/g, (_, i) =>
    String(parameters[i ? Number(i) - 1 : index++] ?? '%s'),
  );
  const keys = {
    forward: 'W',
    back: 'S',
    left: 'A',
    right: 'D',
    jump: 'Espaço',
    sneak: 'Shift',
    sprint: 'Ctrl',
    inventory: 'E',
    drop: 'Q',
    chat: 'T',
    use: 'Botão direito',
    attack: 'Botão esquerdo',
  };
  return text.replace(/:_input_key\.([\w]+):?/g, (_, key) => '[' + (keys[key] || key) + ']');
}
