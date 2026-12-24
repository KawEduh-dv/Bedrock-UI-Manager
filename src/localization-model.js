export function langRows(text) {
  const rows = [];
  let offset = 0,
    number = 0;
  for (const line of text.split(/\n/)) {
    number++;
    const clean = line.replace(/\r$/, ''),
      match = /^(\uFEFF?\s*)([^#\s][^=]*?)(\s*)=(.*)$/.exec(clean);
    if (match) {
      const comment = match[4].indexOf('\t#'),
        raw = comment < 0 ? match[4] : match[4].slice(0, comment);
      rows.push({
        key: match[2],
        value: raw,
        comment: comment < 0 ? '' : match[4].slice(comment + 2),
        offset,
        length: clean.length,
        prefix: match[1],
        gap: match[3],
        line: number,
      });
    }
    offset += line.length + 1;
  }
  return rows;
}
export function langValues(text) {
  return Object.fromEntries(
    langRows(text).map(r => [r.key, r.value.replace(/\\n/g, '\n').replace(/\\t/g, '\t')]),
  );
}
export function validateLang(text) {
  const rows = langRows(text),
    byOffset = new Map(rows.map(r => [r.offset, r])),
    seen = new Set(),
    issues = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    const row = byOffset.get(offset),
      clean = line.replace(/^\uFEFF/, '').trim();
    if (row) {
      if (seen.has(row.key))
        issues.push({
          from: offset,
          to: offset + row.length,
          severity: 'warning',
          message: 'Chave LANG duplicada: ' + row.key,
        });
      seen.add(row.key);
    } else if (clean && !clean.startsWith('#'))
      issues.push({
        from: offset,
        to: offset + Math.max(1, line.length),
        severity: 'error',
        message: 'Linha LANG precisa de chave=valor ou comentário.',
      });
    if (line.includes('\uFFFD'))
      issues.push({
        from: offset,
        to: offset + Math.max(1, line.length),
        severity: 'warning',
        message: 'Caractere de substituição: confira se o arquivo foi salvo em UTF-8.',
      });
    offset += line.length + 1;
  }
  return issues;
}
// Avisa de forma síncrona quando um arquivo LANG muda, como documentChanges faz com o JSON.
export const langDocumentChanges = new Set();
export class LangDocument {
  constructor(file) {
    Object.assign(this, file);
    this.name ??= String(file.path || 'texts/pt_BR.lang')
      .replaceAll('\\', '/')
      .split('/')
      .at(-1);
    this.saved = this.text;
    this.undoStack = [];
    this.redoStack = [];
    this.revision = 0;
    this.update();
  }
  update() {
    this.revision++;
    this.rows = langRows(this.text);
    this.entries = new Map(this.rows.map(r => [r.key, r]));
    for (const changed of langDocumentChanges) changed(this);
  }
  get dirty() {
    return this.saved !== this.text;
  }
  setText(text) {
    if (text === this.text) return;
    this.undoStack.push(this.text);
    if (this.undoStack.length > 300) this.undoStack.shift();
    this.redoStack = [];
    this.text = text;
    this.update();
  }
  edit(key, { key: nextKey = key, value, comment } = {}) {
    if (!nextKey || /[\n\r=\t]/.test(nextKey) || nextKey.startsWith('#')) throw Error('Chave LANG inválida.');
    if (nextKey !== key && this.entries.has(nextKey)) throw Error('Essa chave já existe no arquivo.');
    const old = this.entries.get(key),
      rawValue = String(value ?? old?.value ?? '').replace(/\r?\n/g, '\\n'),
      rawComment = String(comment ?? old?.comment ?? '').replace(/[\n\r]/g, ' '),
      line =
        (old?.prefix || '') +
        nextKey +
        (old?.gap || '') +
        '=' +
        rawValue +
        (rawComment ? '\t#' + rawComment : '');
    if (old) this.setText(this.text.slice(0, old.offset) + line + this.text.slice(old.offset + old.length));
    else
      this.setText(
        this.text +
          (this.text && !/\n$/.test(this.text) ? (this.text.includes('\r\n') ? '\r\n' : '\n') : '') +
          line +
          (this.text.includes('\r\n') ? '\r\n' : '\n'),
      );
  }
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.text);
    this.text = this.undoStack.pop();
    this.update();
  }
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.text);
    this.text = this.redoStack.pop();
    this.update();
  }
}

export function translationCategory(key, uses = []) {
  if (/^tile\.[^.]+(?:\..*)?\.name$/.test(key))
    return { category: 'Blocos', evidence: 'Prefixo vanilla tile e sufixo .name.' };
  if (/^item\.[^.]+(?:\..*)?\.name$/.test(key))
    return { category: 'Itens', evidence: 'Prefixo vanilla item e sufixo .name.' };
  if (/^entity\.[^.]+(?:\..*)?\.name$/.test(key))
    return { category: 'Entidades', evidence: 'Prefixo vanilla entity e sufixo .name.' };
  if (uses.some(u => u.type === 'button' || u.parentType === 'button' || u.property === '$button_text'))
    return { category: 'Botões', evidence: 'Referenciada como texto de botão no JSON UI.' };
  if (uses.some(u => u.property === '$title_text'))
    return { category: 'Títulos', evidence: 'Referenciada no parâmetro $title_text de JSON UI.' };
  if (uses.some(u => u.property === 'tooltip_text' || u.property === '$hover_text'))
    return { category: 'Tooltips', evidence: 'Propriedade de tooltip no JSON UI.' };
  return {
    category: 'Não classificados',
    evidence: 'Sem contexto suficiente para classificar com segurança.',
  };
}

export class LocalizationIndex {
  constructor(assets) {
    this.assets = assets;
    this.signature = '';
    this.files = [];
    this.byLocale = new Map();
    this.usages = new Map();
  }
  rebuild(registry, overrides = []) {
    const files = [];
    for (const source of this.assets.sources.values())
      for (const file of source.texts || [])
        if (/\.lang$/i.test(file.path)) {
          const entry = source.files.find(f => f.path === file.path);
          files.push({
            ...entry,
            text: file.text,
            source: source.id || source.root,
            role: source.role,
            locale: file.path
              .replaceAll('\\', '/')
              .split('/')
              .at(-1)
              .replace(/\.lang$/i, ''),
          });
        }
    for (const doc of overrides)
      if (!files.some(f => f.path === doc.path))
        files.push({
          path: doc.path,
          relative: doc.name || String(doc.path).replaceAll('\\', '/').split('/').at(-1),
          text: doc.text,
          source: doc.source,
          role: doc.readOnly ? 'vanilla' : 'project',
          locale: doc.locale,
        });
    const byPath = new Map(overrides.map(d => [d.path, d]));
    for (const file of files) if (byPath.has(file.path)) file.text = byPath.get(file.path).text;
    if (
      this.revision === registry.revision &&
      this.previous?.length === files.length &&
      files.every((f, i) => f.path === this.previous[i].path && f.text === this.previous[i].text)
    )
      return false;
    this.previous = files.map(f => ({ path: f.path, text: f.text }));
    this.revision = registry.revision;
    this.files = files.sort(
      (a, b) => (({ vanilla: 0, extra: 1 })[a.role] ?? 2) - ({ vanilla: 0, extra: 1 }[b.role] ?? 2),
    );
    this.parsedFiles ??= new Map();
    const changedLocales = new Set();
    for (const file of this.files) {
      const prior = this.parsedFiles.get(file.path);
      if (!prior || prior.text !== file.text || prior.role !== file.role) changedLocales.add(file.locale);
    }
    for (const [path, old] of this.parsedFiles)
      if (!files.some(f => f.path === path)) {
        changedLocales.add(old.locale);
        this.parsedFiles.delete(path);
      }
    for (const locale of changedLocales) this.byLocale.delete(locale);
    for (const file of this.files) {
      const old = this.parsedFiles.get(file.path),
        rows = old?.text === file.text ? old.rows : langRows(file.text);
      this.parsedFiles.set(file.path, { text: file.text, rows, locale: file.locale, role: file.role });
      if (!changedLocales.has(file.locale)) continue;
      let map = this.byLocale.get(file.locale);
      if (!map) this.byLocale.set(file.locale, (map = new Map()));
      for (const row of rows) {
        const previous = map.get(row.key) || [];
        map.set(row.key, [...previous, { ...row, file }]);
      }
    }
    if (this.usageRevision === registry.revision) return true;
    this.usageRevision = registry.revision;
    this.usages.clear();
    for (const data of registry.documents) {
      const visit = (object, path = [], parentType) => {
        if (!object || typeof object !== 'object') return;
        const type = object.type || parentType;
        for (const [property, value] of Object.entries(object)) {
          if (
            typeof value === 'string' &&
            (/text|caption|tooltip/.test(property) ||
              (property.startsWith('$') && /^[\w]+\.[\w.]+$/.test(value)))
          ) {
            const row = {
              key: value,
              context: data,
              path: [...path, property],
              controlPath: path,
              type: object.type,
              parentType,
              property,
            };
            if (!this.usages.has(value)) this.usages.set(value, []);
            this.usages.get(value).push(row);
          } else if (value && typeof value === 'object')
            visit(value, [...path, Array.isArray(object) ? Number(property) : property], type);
        }
      };
      visit(data);
    }
    return true;
  }
  resolve(key, locale) {
    const stack = this.byLocale.get(locale)?.get(key) || [],
      fallback = stack.length ? null : 'en_US',
      rows = stack.length ? stack : this.byLocale.get('en_US')?.get(key) || [],
      entry = rows.at(-1);
    return {
      key,
      locale,
      entry,
      value: entry?.value.replace(/\\n/g, '\n').replace(/\\t/g, '\t') ?? key,
      fallback: entry ? fallback : null,
      stack: rows,
      usages: this.usages.get(key) || [],
      ...translationCategory(key, this.usages.get(key)),
    };
  }
  thumbnail(key) {
    const type = key.startsWith('tile.')
      ? 'terrain_texture'
      : key.startsWith('item.')
        ? 'item_texture'
        : null;
    if (!type) return null;
    const name = key.replace(/^(tile|item)\./, '').replace(/\.name$/, ''),
      atlas = this.assets.metadata.get('textures/' + type)?.texture_data;
    const entry = atlas?.[name],
      texture =
        typeof entry?.textures === 'string'
          ? entry.textures
          : Array.isArray(entry?.textures)
            ? entry.textures.find(t => typeof t === 'string')
            : null;
    return texture && this.assets.texturePath(texture) ? texture : null;
  }
}
