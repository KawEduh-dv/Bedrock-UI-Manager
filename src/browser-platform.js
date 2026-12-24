import { textureFilePath, textureOutputPath } from '../texture-output-path.mjs';
import { gameFonts, recognizeGameFont } from '../game-font-catalog.mjs';
import { paletteSite, loadLospecPalette } from '../palette-source.mjs';
import { exportContents, finishExportEntries, isPackFile } from '../export-entries.mjs';
import { unzip, zip, strToU8 } from 'fflate';
import { browserRecovery, indexedRecoveryStore } from './browser-recovery.js';

const MAX_FILE = 64 * 1024 * 1024,
  MAX_PACK = 256 * 1024 * 1024,
  MAX_FILES = 20000;
export function safeRelative(value) {
  const path = String(value).replaceAll('\\', '/');
  if (
    !path ||
    path.startsWith('/') ||
    /^[a-z]:/i.test(path) ||
    path.includes('\0') ||
    path.split('/').some(p => p === '..' || p === '.' || p === '')
  )
    throw Error('Caminho inválido no pack: ' + path.slice(0, 100));
  return path;
}
export function validateEntries(entries) {
  if (entries.length > MAX_FILES) throw Error('Pack excede 20.000 arquivos.');
  let total = 0;
  const seen = new Set();
  for (const [name, size] of entries) {
    safeRelative(name);
    if (seen.has(name)) throw Error('Caminho duplicado no pack.');
    seen.add(name);
    if (size > MAX_FILE || (total += size) > MAX_PACK)
      throw Error('Pack excede os limites de memória (64 MiB por arquivo; 256 MiB no total).');
  }
}
// Compactadores gravam ./ no início quando a pasta é zipada por dentro.
const archiveName = value => safeRelative(String(value).replace(/^(?:\.[\\/])+/, ''));
export async function unpackArchive(bytes, warnings = []) {
  let total = 0,
    count = 0;
  const names = new Set(),
    all = Object.create(null);
  async function decode(input, prefix = '', depth = 0) {
    if (depth > 4) throw Error('Mais de quatro níveis de ZIP/MCPACK/MCADDON.');
    let invalid, files;
    try {
      files = await new Promise((resolve, reject) =>
        unzip(
          input,
          {
            filter: entry => {
              if (entry.name.endsWith('/')) return false;
              try {
                const name = prefix + archiveName(entry.name),
                  key = name.toLowerCase();
                if (names.has(key)) throw Error('Caminho duplicado no arquivo: ' + name);
                names.add(key);
                if (
                  ++count > MAX_FILES ||
                  entry.originalSize > MAX_FILE ||
                  (total += entry.originalSize) > MAX_PACK
                )
                  throw Error('Arquivo ZIP excede os limites de memória.');
                return !invalid;
              } catch (error) {
                invalid = error;
                return false;
              }
            },
          },
          (error, files) => (error || invalid ? reject(invalid || error) : resolve(files)),
        ),
      );
    } catch (error) {
      // Só falha de leitura de arquivo interno passa: caminho inválido e limite recusam o pack inteiro.
      if (!depth || typeof error.code !== 'number') throw error;
      warnings.push(prefix.slice(0, -'.contents/'.length));
      return;
    }
    for (const [relative, data] of Object.entries(files)) {
      const name = prefix + archiveName(relative);
      all[name] = data;
      if (/\.(?:mcpack|mcaddon|zip)$/i.test(relative)) await decode(data, name + '.contents/', depth + 1);
    }
  }
  await decode(bytes);
  return all;
}
export function archiveRoots(entries) {
  const roots = new Set(),
    manifests = [];
  for (const [name, bytes] of Object.entries(entries))
    if (/(?:^|\/)manifest\.json$/i.test(name))
      try {
        const manifest = JSON.parse(new TextDecoder().decode(bytes).replace(/^\uFEFF/, '')),
          root = name.slice(0, -'manifest.json'.length);
        manifests.push({ root, manifest });
        if (manifest.modules?.some(module => module.type === 'resources')) roots.add(root);
      } catch {}
  for (const name of Object.keys(entries)) {
    const match = name.match(/^(.*?)(?:^|\/)(ui|textures)\//i);
    if (!match) continue;
    const inferred = match[1] ? (match[1].endsWith('/') ? match[1] : match[1] + '/') : '',
      owner = manifests
        .filter(row => name.startsWith(row.root))
        .sort((a, b) => b.root.length - a.root.length)[0];
    if (
      owner &&
      !owner.manifest.modules?.some(module => module.type === 'resources') &&
      match[2].toLowerCase() !== 'ui'
    )
      continue;
    roots.add(owner?.root ?? inferred);
  }
  return [...roots];
}
function choose({ accept = '', multiple = false, directory = false } = {}) {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    if (directory) input.webkitdirectory = true;
    input.hidden = true;
    document.body.append(input);
    const done = files => {
      input.remove();
      resolve(files);
    };
    input.addEventListener('change', () => done([...input.files]), { once: true });
    input.addEventListener('cancel', () => done([]), { once: true });
    input.click();
  });
}
function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export function createBrowserStudio() {
  const files = new Map(),
    sources = new Map(),
    urls = new Set();
  let serial = 0,
    dirty = false,
    activeVanilla = null;
  const storageKey = 'bedrock-browser-library';
  const unsupported = feature => {
    throw Error(
      feature +
        ' está disponível no aplicativo desktop. No navegador, importe os arquivos locais por Abrir pack ou Abrir ZIP.',
    );
  };
  const entry = path => {
    const value = files.get(path);
    if (!value) throw Error('Arquivo não selecionado nesta sessão.');
    return value;
  };
  const install = (rows, { label = 'Pack', role = 'project', mount = '', warnings } = {}) => {
    validateEntries(rows.map(([relative, file]) => [relative, file.size]));
    const root = 'browser://source-' + ++serial,
      records = [];
    for (const [raw, file] of rows) {
      const relative = safeRelative((mount ? mount + '/' : '') + raw),
        path = root + '/' + relative;
      files.set(path, { file, relative, source: root });
      records.push({
        path,
        relative,
        name: relative.split('/').at(-1),
        image: /\.(png|jpe?g|tga)$/i.test(relative),
        source: root,
        role,
      });
    }
    const source = { id: root, root, label, role, mount, files: records, warnings };
    sources.set(root, source);
    return source;
  };
  const sessionFonts = new Map();
  const writeUi = async ({ project, relative, text, expected = null }) => {
    const target = sources.get(project);
    if (!target || target.role === 'vanilla') throw Error('Abra um pack de projeto.');
    const existing = target.files.find(f => f.relative === relative);
    if (existing && (expected === null || (await entry(existing.path).file.text()) !== expected))
      throw Error('O registro mudou; conteúdo preservado.');
    const path = target.root + '/' + relative,
      file = new File([text], relative.split('/').at(-1));
    files.set(path, { file, relative, source: target.root });
    if (!existing)
      target.files.push({
        path,
        relative,
        name: file.name,
        image: false,
        source: target.root,
        role: target.role,
      });
    return { folder: target, path };
  };
  const pickFolder = async ({ role = 'project', mount = '' } = {}) => {
    const picked = await choose({ directory: true, multiple: true });
    if (!picked.length) return null;
    const label = picked[0].webkitRelativePath.split('/')[0],
      rows = picked.map(file => [file.webkitRelativePath.split('/').slice(1).join('/'), file]);
    let inferred = mount;
    // Pasta com manifest próprio é o pack inteiro, mesmo com um nome como UI ou Textures.
    if (
      !mount &&
      ['ui', 'textures', 'texts'].includes(label.toLowerCase()) &&
      !rows.some(([relative]) => relative.toLowerCase() === 'manifest.json')
    )
      inferred = label.toLowerCase();
    return install(rows, { label, role, mount: inferred });
  };
  const pickArchive = async (role = 'archive') => {
    const [file] = await choose({ accept: '.zip,.mcpack,.mcaddon' });
    if (!file) return null;
    if (file.size > MAX_PACK) throw Error('ZIP maior que 256 MiB.');
    const warnings = [],
      decoded = await unpackArchive(new Uint8Array(await file.arrayBuffer()), warnings),
      roots = archiveRoots(decoded);
    if (!roots.length) throw Error('Não foi encontrado um Resource Pack com manifest, ui/ ou textures/.');
    let prefix = roots[0];
    if (roots.length > 1) {
      prefix = await new Promise(resolve => {
        const dialog = document.createElement('dialog'),
          heading = document.createElement('h2'),
          select = document.createElement('select'),
          open = document.createElement('button'),
          cancel = document.createElement('button');
        heading.textContent = 'Escolha o pack dentro do arquivo';
        select.setAttribute('aria-label', 'Packs encontrados');
        select.append(...roots.map(root => new Option(root || 'Raiz', root)));
        open.textContent = 'Abrir pack selecionado';
        cancel.textContent = 'Cancelar';
        const done = value => {
          dialog.close();
          dialog.remove();
          resolve(value);
        };
        open.onclick = () => done(select.value);
        cancel.onclick = () => done(null);
        dialog.oncancel = event => {
          event.preventDefault();
          done(null);
        };
        dialog.append(heading, select, open, cancel);
        document.body.append(dialog);
        dialog.showModal();
      });
      if (prefix === null) return null;
    }
    const rows = Object.keys(decoded)
      .filter(name => name.startsWith(prefix))
      .map(name => [
        name.slice(prefix.length),
        new File([decoded[name]], name.split('/').at(-1), { lastModified: file.lastModified }),
      ]);
    return install(rows, { label: file.name, role, warnings });
  };
  const read = async path => {
    const row = entry(path),
      text = await row.file.text();
    return {
      path,
      name: row.relative.split('/').at(-1),
      text,
      readOnly: sources.get(row.source)?.role === 'vanilla',
      identity: {
        path,
        bytes: row.file.size,
        relative: row.relative,
        modified: new Date(row.file.lastModified).toISOString(),
      },
    };
  };
  const download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    urls.add(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      urls.delete(url);
    }, 60000);
  };
  window.addEventListener('beforeunload', event => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  window.addEventListener('pagehide', () => {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
  });
  const api = {
    platform: 'browser',
    paletteResource: async request => {
      if (request?.action === 'browse') {
        window.open(paletteSite, '_blank', 'noopener,noreferrer');
        return true;
      }
      if (request?.action !== 'load') throw Error('Ação de paleta inválida.');
      return loadLospecPalette(request.slug);
    },
    open: async () => {
      const selected = await choose({ accept: '.json,.jsonc,.lang', multiple: true });
      validateEntries(selected.map((f, i) => [i + '/' + f.name, f.size]));
      return Promise.all(
        selected.map(async (file, i) => {
          const src = install([[file.name, file]], { label: file.name });
          return read(src.files[0].path);
        }),
      );
    },
    folder: () => pickFolder(),
    archive: () => pickArchive(),
    read,
    index: async paths => {
      if (!Array.isArray(paths) || paths.length > 5000) throw Error('Lista de arquivos inválida.');
      return Promise.all(
        paths
          .filter(p => /\.(jsonc?|lang)$/i.test(p))
          .map(async path => ({ path, text: await entry(path).file.text() })),
      );
    },
    image: async path => {
      const { file } = entry(path);
      if (!/\.(png|jpe?g)$/i.test(path)) return null;
      if (file.size > 32 * 1024 * 1024) throw Error('Imagem maior que 32 MiB.');
      return dataURL(file);
    },
    context: async path => sources.get(entry(path).source),
    reindexProject: async id =>
      ['project', 'archive'].includes(sources.get(id)?.role) ? sources.get(id) : null,
    inspectFile: async path => (await read(path)).identity,
    defaults: async () => ({ loaded: [], errors: [] }),
    thirdPartyNotices: async () => (await fetch('./licenses/THIRD_PARTY_NOTICES.txt')).text(),
    gameFonts: async ({ action } = {}) => {
      if (action === 'list') return { fonts: [...sessionFonts.values()], ignored: [], folder: null };
      if (action !== 'add') return unsupported('Abrir a pasta das fontes');
      const selected = await choose({ accept: '.ttf,.otf,.woff,.woff2', multiple: true }),
        added = [],
        rejected = [];
      for (const file of selected) {
        const family = recognizeGameFont({ file: file.name });
        if (!family) {
          rejected.push(file.name + ': use o nome original do arquivo, com Seven, Five ou Ten.');
          continue;
        }
        const { label } = gameFonts.find(row => row.family === family);
        sessionFonts.set(family, {
          family,
          label,
          file: file.name,
          origin: 'user',
          data: new Uint8Array(await file.arrayBuffer()),
        });
        added.push(file.name);
      }
      return { fonts: [...sessionFonts.values()], ignored: [], added, rejected };
    },
    samples: async () => {
      const src = await pickFolder({ role: 'vanilla' });
      if (src) {
        activeVanilla = src.id;
        return { ...src, role: 'project' };
      }
      return null;
    },
    addSource: async ({ mount = '' } = {}) => pickFolder({ role: 'extra', mount }),
    removeSource: async id => {
      const src = sources.get(id);
      if (src) for (const row of src.files) files.delete(row.path);
      sources.delete(id);
      return true;
    },
    recovery: browserRecovery(indexedRecoveryStore(globalThis.indexedDB)),
    save: async ({ file, text, copy, automatic, hint }) => {
      if (automatic) throw Error('No navegador, use os rascunhos locais e exporte os arquivos manualmente.');
      if (typeof text !== 'string') throw Error('Texto inválido.');
      const name = (file || hint || 'minha_ui.json').split('/').at(-1);
      download(new Blob([text], { type: 'application/json' }), name);
      if (file && files.has(file) && sources.get(entry(file).source)?.role !== 'vanilla' && !copy) {
        entry(file).file = new File([text], name);
        return { path: file, name, text, exported: true };
      }
      const source = install([[name, new File([text], name)]], { label: name });
      return { ...(await read(source.files[0].path)), exported: true };
    },
    copyResources: async ({ project, files: requested, dryRun = false }) => {
      const target = sources.get(project);
      if (!target || target.role === 'vanilla') throw Error('Abra um pack de projeto.');
      if (!Array.isArray(requested) || requested.length > 2048) throw Error('Lista de recursos inválida.');
      const copies = [],
        conflicts = [];
      for (const row of requested) {
        const relative = textureFilePath(safeRelative(row.relative));
        const source = entry(row.path);
        if (sources.get(source.source)?.role === 'vanilla')
          throw Error('Recursos vanilla permanecem como dependências externas.');
        const existing = target.files.find(f => f.relative === relative);
        if (existing) {
          const a = new Uint8Array(await entry(existing.path).file.arrayBuffer()),
            b = new Uint8Array(await source.file.arrayBuffer());
          if (a.length !== b.length || a.some((v, i) => v !== b[i])) conflicts.push(relative);
        } else copies.push({ source, relative });
      }
      if (dryRun || conflicts.length) return { conflicts, files: copies.map(c => c.relative) };
      for (const copy of copies) {
        const path = target.root + '/' + copy.relative;
        files.set(path, { file: copy.source.file, relative: copy.relative, source: target.root });
        target.files.push({
          path,
          relative: copy.relative,
          name: copy.relative.split('/').at(-1),
          image: /\.(png|jpe?g|tga)$/i.test(copy.relative),
          source: target.root,
          role: target.role,
        });
      }
      return { folder: target, conflicts: [] };
    },
    saveProjectText: async ({ project, relative, text, expected = null }) => {
      const target = sources.get(project);
      safeRelative(relative);
      if (!target || target.role === 'vanilla' || !/^texts\/[\w-]+\.(lang|json)$/.test(relative))
        throw Error('Destino de localização inválido.');
      const old = target.files.find(f => f.relative === relative);
      if (old && (expected === null || (await entry(old.path).file.text()) !== expected))
        throw Error('O arquivo mudou; conteúdo original preservado.');
      const path = target.root + '/' + relative,
        file = new File([text], relative.split('/').at(-1));
      files.set(path, { file, relative, source: target.root });
      if (!old)
        target.files.push({
          path,
          relative,
          name: file.name,
          image: false,
          source: target.root,
          role: target.role,
        });
      return { folder: target, path };
    },
    registerUi: ({ project, text, expected = null }) =>
      writeUi({ project, text, expected, relative: 'ui/_ui_defs.json' }),
    saveProjectUi: writeUi,
    exportPreview: async ({ project, files: additions = [], includeOutside = false }) => {
      const rows = (sources.get(project)?.files || []).map(row => row.relative),
        kept = rows.filter(relative => includeOutside || isPackFile(relative));
      return exportContents([...kept, ...additions.map(row => row.relative)], {
        pack: sources.get(project)?.label,
        outside: rows.filter(relative => !kept.includes(relative)).sort(),
      });
    },
    exportZip: async ({
      project,
      changes = [],
      files: additions = [],
      uiFiles = [],
      title,
      includeOutside = false,
    }) => {
      const src = sources.get(project);
      if (!src) throw Error('Abra um pack antes de exportar.');
      const changed = new Map();
      for (const row of changes) {
        const original = entry(row.path);
        if (original.source !== project || typeof row.text !== 'string')
          throw Error('Alteração fora do pack.');
        changed.set(row.path, row.text);
      }
      const entries = new Map(),
        put = (relative, data) => entries.set(safeRelative(relative).toLowerCase(), { relative, data });
      for (const row of src.files.filter(row => includeOutside || isPackFile(row.relative)))
        put(
          row.relative,
          changed.has(row.path)
            ? strToU8(changed.get(row.path))
            : new Uint8Array(await entry(row.path).file.arrayBuffer()),
        );
      for (const row of additions) put(row.relative, strToU8(row.text));
      finishExportEntries(entries, {
        uiFiles,
        vanillaFiles: [...sources.values()]
          .filter(row => row.role === 'vanilla')
          .flatMap(row => row.files.map(file => file.relative)),
        title,
      });
      const payload = Object.fromEntries([...entries.values()].map(row => [row.relative, row.data]));
      const bytes = await new Promise((resolve, reject) =>
        zip(payload, { level: 3 }, (e, data) => (e ? reject(e) : resolve(data))),
      );
      const name = src.label.replace(/\.(zip|mcpack)$/i, '') + '.zip';
      download(new Blob([bytes], { type: 'application/zip' }), name);
      return name;
    },
    importImage: async ({ project, relative }) => {
      relative = textureFilePath(safeRelative(relative), /\.(png|jpe?g)$/i);
      const src = sources.get(project);
      if (!src || src.role === 'vanilla') throw Error('Abra um pack de projeto.');
      if (src.files.some(f => f.relative === relative))
        throw Error('Este caminho já existe. Escolha outro para preservar o original.');
      const [file] = await choose({ accept: '.png,.jpg,.jpeg' });
      if (!file) return null;
      if (file.size > 32 * 1024 * 1024) throw Error('Imagem maior que 32 MiB.');
      const path = src.root + '/' + relative;
      files.set(path, { file, relative, source: src.root });
      src.files.push({
        path,
        relative,
        name: relative.split('/').at(-1),
        image: true,
        source: src.root,
        role: src.role,
      });
      return { folder: src, texture: relative.replace(/\.[^.]+$/, '') };
    },
    library: async next => {
      if (next === undefined) {
        try {
          return JSON.parse(localStorage.getItem(storageKey)) || { presets: [], templates: [] };
        } catch {
          return { presets: [], templates: [] };
        }
      }
      const text = JSON.stringify(next);
      if (text.length > 2 * 1024 * 1024 || !Array.isArray(next?.presets) || !Array.isArray(next?.templates))
        throw Error('Biblioteca inválida ou maior que 2 MiB.');
      localStorage.setItem(storageKey, text);
      return next;
    },
    vanillaLibrary: async request => {
      switch (request?.action) {
        case 'list':
          return {
            active: activeVanilla,
            libraries: [...sources.values()]
              .filter(s => s.role === 'vanilla')
              .map(s => ({
                id: s.id,
                label: s.label,
                ui: s.files.filter(f => f.relative.startsWith('ui/')).length,
                textures: s.files.filter(f => f.image).length,
                bytes: s.files.reduce((n, f) => n + entry(f.path).file.size, 0),
              })),
            state: { phase: 'idle' },
          };
        case 'activate': {
          const source = sources.get(request.id);
          if (!source || source.role !== 'vanilla') throw Error('Biblioteca não encontrada nesta sessão.');
          activeVanilla = source.id;
          return source;
        }
        case 'import': {
          if (request.kind === 'url') return unsupported('Importar vanilla por URL');
          const src =
            request.kind === 'folder' ? await pickFolder({ role: 'vanilla' }) : await pickArchive('vanilla');
          if (src) activeVanilla = src.id;
          return src ? { phase: 'completed', id: src.id } : null;
        }
        case 'status':
          return { phase: activeVanilla ? 'completed' : 'idle', id: activeVanilla };
        case 'cancel':
          return { phase: 'cancelled' };
        case 'delete': {
          if (request.id === activeVanilla)
            throw Error('Esta biblioteca está ativa. Ative outra antes de excluir esta.');
          const source = sources.get(request.id);
          if (!source || source.role !== 'vanilla') throw Error('Biblioteca não encontrada nesta sessão.');
          for (const row of source.files) files.delete(row.path);
          sources.delete(request.id);
          return true;
        }
        default:
          return unsupported('Consultar releases oficiais');
      }
    },
    fullScreen: async enabled => {
      if (enabled && !document.fullscreenElement && document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else if (!enabled && document.fullscreenElement) await document.exitFullscreen();
      return !!document.fullscreenElement;
    },
    recipeLibrary: async () => {
      const rows = [...files].filter(
        ([, v]) => v.relative.startsWith('recipes/') && v.relative.endsWith('.json'),
      );
      return Promise.all(
        rows.slice(0, 3000).map(async ([, v]) => ({ name: v.relative, text: await v.file.text() })),
      );
    },
    entityDefaults: async () => ({ horse: null, source: null }),
    entityAsset: async kind => {
      const image = kind === 'skin' || kind === 'reference';
      const [file] = await choose({ accept: image ? '.png' : '.json,.jsonc' });
      if (!file) return null;
      if (file.size > 16 * 1024 * 1024) throw Error('Recurso maior que 16 MiB.');
      return { name: file.name, ...(image ? { image: await dataURL(file) } : { text: await file.text() }) };
    },
    derivedTexture: async ({ png, root, metadata, relative: requestedPath }) => {
      const src = sources.get(root);
      if (!src || !['project', 'archive'].includes(src.role))
        throw Error('Abra um pack de projeto ou exporte o PNG.');
      if (
        typeof png !== 'string' ||
        !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(png) ||
        png.length > 32 * 1048576
      )
        throw Error('PNG inválido ou muito grande.');
      const bytes = Uint8Array.from(atob(png.split(',')[1]), c => c.charCodeAt(0));
      if (bytes.length < 33 || bytes[0] !== 137 || String.fromCharCode(...bytes.slice(1, 4)) !== 'PNG')
        throw Error('Cabeçalho PNG inválido.');
      const sidecar = metadata === undefined ? null : JSON.stringify(metadata, null, 2) + '\n';
      if (sidecar && sidecar.length > 512 * 1024) throw Error('Metadados maiores que 512 KiB.');
      const relative =
        textureOutputPath(requestedPath) || 'textures/studio_generated/texture_' + crypto.randomUUID();
      if (src.files.some(file => file.relative === relative + '.png' || file.relative === relative + '.json'))
        throw Error('Já existe um arquivo neste caminho. Escolha outro nome.');
      const rows = [
        [relative + '.png', new File([bytes], relative.split('/').at(-1) + '.png', { type: 'image/png' })],
      ];
      if (sidecar)
        rows.push([
          relative + '.json',
          new File([sidecar], relative.split('/').at(-1) + '.json', { type: 'application/json' }),
        ]);
      for (const [name, file] of rows) {
        const path = src.root + '/' + name;
        files.set(path, { file, relative: name, source: src.root });
        src.files.push({
          path,
          relative: name,
          name: name.split('/').at(-1),
          image: name.endsWith('.png'),
          source: src.root,
          role: src.role,
        });
      }
      const view = new DataView(bytes.buffer);
      return {
        texture: relative,
        destination: src.root,
        width: view.getUint32(16),
        height: view.getUint32(20),
        metadata,
        folder: src,
      };
    },
    clickSound: async () => {
      const [file] = await choose({ accept: '.ogg,.wav,.mp3' });
      if (!file) return null;
      if (file.size > 16 * 1024 * 1024) throw Error('Som maior que 16 MiB.');
      return { data: await dataURL(file), name: file.name };
    },
    vanillaSound: async () => unsupported('Sons internos do Minecraft'),
    recents: async () => [],
    setDirty: value => {
      dirty = !!value;
    },
    setEditorFocused: () => {},
    onCompletion: () => () => {},
    onSaveClose: () => () => {},
    onDiscardClose: () => () => {},
    onCloseRequest: () => () => {},
    onResourcesChanged: () => () => {},
    watchResources: async () => ({ roots: 0, directories: 0, files: 0, passes: 0 }),
    reloadResources: async () => ({ created: 0, changed: 0, deleted: 0, roots: 0, files: 0 }),
    acceptDependency: async () => false,
    diskState: async () => [],
    closeSaved: async () => false,
    closeDiscarded: async () => false,
  };
  return api;
}
if (typeof window !== 'undefined' && !window.studio) window.studio = createBrowserStudio();
