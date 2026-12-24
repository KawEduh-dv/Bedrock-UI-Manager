import { basicSetup } from 'codemirror';
import { EditorView, keymap } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import {
  LangDocument,
  LocalizationIndex,
  langRows,
  translationCategory,
  validateLang,
} from './localization-model.js';
import { linter, lintGutter } from '@codemirror/lint';
import { diskConflictText } from './disk-conflict.js';

const langSyntax = StreamLanguage.define({
  startState: () => ({ value: false }),
  token(stream, state) {
    if (stream.sol()) state.value = false;
    if (stream.match(/^\s*#.*/)) return 'comment';
    if (stream.match(/^\t#.*/)) return 'comment';
    if (!state.value && stream.match(/[^=]+(?==)/)) return 'propertyName';
    if (stream.eat('=')) {
      state.value = true;
      return 'operator';
    }
    stream.next();
    return state.value ? 'string' : null;
  },
});
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export class LocalizationStudio {
  constructor(host) {
    this.host = host;
    this.index = new LocalizationIndex(host.assets);
    this.documents = new Map();
    this.dialog = el('dialog');
    this.dialog.className = 'studio-tool localization-studio';
    this.dialog.setAttribute('aria-label', 'Localização / LANG');
    document.body.append(this.dialog);
    this.page = 0;
    this.changedKeys = new Map();
  }
  get dirty() {
    return this.unsaved.length > 0;
  }
  get unsaved() {
    return [...this.documents.values()].filter(d => d.dirty);
  }
  button(text, run) {
    const b = el('button', text);
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => (this.message.textContent = e.message));
    return b;
  }
  refreshIndex() {
    this.index.rebuild(this.host.registry, [...this.documents.values()]);
  }
  async open(key, locale = this.host.assets.locale) {
    this.refreshIndex();
    this.key = key || this.key;
    this.locale = locale;
    this.view?.destroy();
    this.dialog.replaceChildren();
    this.message = el('p');
    this.message.setAttribute('role', 'status');
    this.title = el('h2', 'Localização / LANG');
    const row = el('div');
    row.className = 'tool-row';
    this.locales = el('select');
    this.locales.setAttribute('aria-label', 'Idioma LANG');
    for (const language of this.index.byLocale.keys()) this.locales.append(new Option(language, language));
    this.locales.value = locale;
    this.locales.onchange = () => this.open(this.key, this.locales.value);
    this.files = el('select');
    this.files.setAttribute('aria-label', 'Arquivo LANG');
    for (const file of this.index.files.filter(f => f.locale === locale))
      this.files.append(
        new Option((file.role === 'vanilla' ? 'Vanilla · ' : file.role + ' · ') + file.relative, file.path),
      );
    const resolution = key && this.index.resolve(key, locale);
    if (resolution?.entry?.file.locale === locale) this.files.value = resolution.entry.file.path;
    this.files.onchange = () => this.openFile(this.index.files.find(f => f.path === this.files.value));
    this.search = el('input');
    this.search.placeholder = 'Pesquisar chave ou tradução';
    this.search.setAttribute('aria-label', 'Buscar tradução');
    this.search.value = key || '';
    this.category = el('select');
    this.category.setAttribute('aria-label', 'Categoria LANG');
    for (const category of [
      'Todas',
      'Blocos',
      'Itens',
      'Entidades',
      'Botões',
      'Títulos',
      'Tooltips',
      'Não classificados',
    ])
      this.category.append(new Option(category, category));
    this.category.onchange = this.search.oninput = () => {
      this.page = 0;
      this.renderList();
    };
    row.append(this.locales, this.files, this.search, this.category);
    this.content = el('div');
    this.content.className = 'localization-columns';
    this.list = el('section');
    this.entry = el('section');
    this.entry.className = 'translation-entry';
    this.content.append(this.list, this.entry);
    this.code = el('div');
    this.code.className = 'lang-code';
    this.dialog.append(
      this.title,
      row,
      this.content,
      this.code,
      this.message,
      this.button('Desfazer tradução', () => {
        this.current?.undo();
        this.refreshDocument();
      }),
      this.button('Refazer tradução', () => {
        this.current?.redo();
        this.refreshDocument();
      }),
      this.button('Salvar LANG', () => this.save()),
      this.button('Criar override no pack', () => this.saveOverride()),
      this.button('Nova tradução', () => {
        this.key = 'nova.chave';
        this.renderEntry(true);
      }),
      this.button('Registrar idioma no languages.json', () => this.registerLocale()),
      this.button('Fechar', () => this.dialog.close()),
    );
    const file = this.index.files.find(f => f.path === this.files.value);
    if (file) await this.load(file);
    else {
      this.message.textContent = 'Nenhum arquivo LANG neste idioma. Importe um pack ou uma base vanilla.';
      this.renderList();
    }
    if (!this.dialog.open) this.dialog.showModal();
  }
  async openFile(file) {
    if (!file) return;
    if (!this.dialog.open)
      await this.open(
        undefined,
        file.locale ||
          String(file.path)
            .replaceAll('\\', '/')
            .split('/')
            .at(-1)
            .replace(/\.lang$/i, ''),
      );
    if (this.files.querySelector(`option[value="${CSS.escape(file.path)}"]`)) this.files.value = file.path;
    await this.load(file);
  }
  async load(file) {
    let doc = this.documents.get(file.path);
    if (!doc) {
      const opened = file.text === undefined ? await window.studio.read(file.path) : null,
        text = file.text ?? opened.text;
      doc = new LangDocument({
        ...file,
        text,
        readOnly: file.role === 'vanilla' || file.readOnly || file.lossless === false || opened?.readOnly,
        locale: file.locale || this.locale,
      });
      this.documents.set(file.path, doc);
    }
    this.current = doc;
    this.locale = doc.locale;
    this.view?.destroy();
    this.code.replaceChildren();
    let silent = false;
    this.view = new EditorView({
      parent: this.code,
      state: EditorState.create({
        doc: doc.text,
        extensions: [
          basicSetup,
          langSyntax,
          lintGutter(),
          linter(view => validateLang(view.state.doc.toString()), { delay: 300 }),
          EditorView.lineWrapping,
          EditorView.theme({
            '&': { height: '240px', backgroundColor: 'var(--code-bg)', color: 'var(--code-text)' },
            '.cm-scroller': { overflow: 'auto' },
          }),
          keymap.of([
            {
              key: 'Mod-s',
              run: () => {
                void this.saveFromKey();
                return true;
              },
            },
            {
              key: 'Mod-z',
              run: () => {
                doc.undo();
                this.refreshDocument();
                return true;
              },
            },
            {
              key: 'Mod-y',
              run: () => {
                doc.redo();
                this.refreshDocument();
                return true;
              },
            },
          ]),
          EditorView.updateListener.of(update => {
            if (update.docChanged && !this.syncing) {
              doc.setText(update.state.doc.toString());
              clearTimeout(this.editTimer);
              this.editTimer = setTimeout(() => this.refreshDocument(false), 180);
            }
          }),
        ],
      }),
    });
    this.refreshDocument();
  }
  refreshDocument(sync = true) {
    const doc = this.current;
    if (!doc) return;
    const oldKeys = this.changedKeys.get(doc.path) || new Set(langRows(doc.saved).map(r => r.key)),
      changed = new Set([...oldKeys, ...doc.rows.map(r => r.key)]);
    this.changedKeys.set(doc.path, new Set(doc.rows.map(r => r.key)));
    this.refreshIndex();
    const dictionary = this.host.assets.languages.get(doc.locale) || {};
    for (const key of changed) {
      const row = this.index.byLocale.get(doc.locale)?.get(key)?.at(-1);
      if (row) dictionary[key] = row.value.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
      else delete dictionary[key];
    }
    this.host.assets.languages.set(doc.locale, dictionary);
    this.host.assets.translationRevision = (this.host.assets.translationRevision || 0) + 1;
    if (sync && this.view?.state.doc.toString() !== doc.text) {
      this.syncing = true;
      this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: doc.text } });
      this.syncing = false;
    }
    this.message.textContent =
      (doc.readOnly ? 'Referência protegida · salve uma cópia ou crie override. ' : '') +
      (doc.dirty ? 'Alterações não salvas. ' : '') +
      doc.rows.length +
      ' chaves · ' +
      doc.path;
    this.renderList();
    this.renderEntry();
    this.host.changed?.();
  }
  renderList() {
    this.list.replaceChildren();
    const text = this.search?.value.toLocaleLowerCase() || '',
      category = this.category?.value || 'Todas',
      map = this.index.byLocale.get(this.locale) || new Map();
    const rows = [...map.keys()]
      .filter(key => {
        const value = map.get(key).at(-1).value;
        return (
          (!text || key.toLowerCase().includes(text) || value.toLowerCase().includes(text)) &&
          (category === 'Todas' || translationCategory(key, this.index.usages.get(key)).category === category)
        );
      })
      .sort();
    for (const key of rows.slice(this.page * 100, (this.page + 1) * 100)) {
      const resolved = this.index.resolve(key, this.locale),
        b = this.button(key + '\n' + resolved.value.slice(0, 90), async () => {
          this.key = key;
          const file = resolved.entry.file;
          if (file.path !== this.current?.path) {
            this.files.value = file.path;
            await this.load(file);
          } else this.renderEntry();
        });
      b.className = 'translation-row';
      this.list.append(b);
    }
    const pages = el('div');
    pages.className = 'tool-row';
    pages.append(
      this.button('Anterior', () => {
        this.page = Math.max(0, this.page - 1);
        this.renderList();
      }),
      el(
        'span',
        Math.min(rows.length, this.page * 100 + 1) +
          '–' +
          Math.min(rows.length, (this.page + 1) * 100) +
          ' / ' +
          rows.length,
      ),
      this.button('Próxima', () => {
        if ((this.page + 1) * 100 < rows.length) this.page++;
        this.renderList();
      }),
    );
    this.list.append(pages);
  }
  renderEntry(isNew = false) {
    this.entry.replaceChildren();
    if (!this.key) return;
    const resolved = this.index.resolve(this.key, this.locale),
      row = this.current?.entries.get(this.key) || resolved.entry,
      key = el('input'),
      value = el('textarea'),
      comment = el('input');
    key.value = this.key;
    key.setAttribute('aria-label', 'Chave LANG');
    value.value = isNew ? '' : row?.value || '';
    value.setAttribute('aria-label', 'Valor da tradução');
    value.rows = 4;
    comment.value = row?.comment || '';
    comment.setAttribute('aria-label', 'Comentário LANG');
    const preview = el('p', resolved.value);
    preview.className = 'translation-sample';
    value.oninput = () => (preview.textContent = value.value.replace(/\\n/g, '\n'));
    const source = el('pre');
    source.textContent = JSON.stringify(
      {
        categoria: resolved.category,
        evidência: resolved.evidence,
        idioma: this.locale,
        arquivo: resolved.entry?.file.path,
        fallback: resolved.fallback,
        precedência: resolved.stack.map(r => ({ arquivo: r.file.path, role: r.file.role })),
        usos: resolved.usages.length,
      },
      null,
      2,
    );
    this.entry.append(
      el('h3', 'Tradução e origem'),
      key,
      value,
      comment,
      preview,
      this.button('Aplicar tradução', () => {
        if (!this.current) throw Error('Selecione um arquivo.');
        this.current.edit(this.key, { key: key.value, value: value.value, comment: comment.value });
        this.key = key.value;
        this.refreshDocument();
      }),
      source,
    );
    const thumbnail = this.index.thumbnail(this.key);
    if (thumbnail) {
      const img = el('img');
      img.width = 48;
      img.height = 48;
      img.style.imageRendering = 'pixelated';
      window.studio
        .image(this.host.assets.texturePath(thumbnail))
        .then(src => {
          if (src) img.src = src;
        })
        // The thumbnail only illustrates the entry, and the texture has its own diagnostics.
        .catch(() => img.remove());
      this.entry.append(img);
    }
    for (const locale of this.index.byLocale.keys()) {
      const translation = this.index.resolve(this.key, locale);
      if (translation.entry?.file.locale === locale)
        this.entry.append(
          this.button(locale + ' · ' + translation.value.slice(0, 100), () => this.open(this.key, locale)),
        );
    }
    for (const use of resolved.usages.slice(0, 100))
      this.entry.append(
        this.button('Uso · ' + use.context.namespace + ' / ' + use.controlPath.join('/'), () => {
          this.dialog.close();
          this.host.open(use.context, use.controlPath);
        }),
      );
  }
  // The keyboard has no button to show a failure next to, so it goes to the dialog's message.
  saveFromKey() {
    return this.save().catch(e => (this.message.textContent = e.message));
  }
  async save(doc = this.current) {
    if (!doc) return false;
    let result = await window.studio.save({
      file: doc.path,
      text: doc.text,
      copy: doc.readOnly,
      expected: doc.saved,
      hint: doc.linked === false ? doc.path : undefined,
    });
    if (result?.conflict) result = await this.host.diskConflict(doc, result);
    if (!result) return false;
    doc.saved = result.text;
    if (!doc.readOnly) {
      const source = this.host.assets.sources.get(doc.source);
      const file = source?.texts.find(f => f.path === doc.path);
      if (file) file.text = result.text;
    }
    if (doc === this.current) this.refreshDocument();
    else {
      this.refreshIndex();
      this.host.changed?.();
    }
    return true;
  }
  // Ctrl+Z brings back what the document had, the same as in a JSON tab.
  reload(doc, disk) {
    doc.setText(disk.text);
    doc.saved = disk.text;
    this.refreshDocument();
    this.message.textContent = diskConflictText.reloaded;
  }
  async saveOverride() {
    const doc = this.current,
      assets = this.host.assets,
      project = assets.sources.get(assets.project);
    if (!doc || !project || project.role === 'vanilla')
      throw Error('Abra um pack de projeto para criar um override.');
    if (!window.studio.saveProjectText) throw Error('Salvar override de LANG requer o aplicativo desktop.');
    const relative = 'texts/' + doc.locale + '.lang',
      file = project.files.find(f => f.relative === relative),
      source = file && project.texts.find(f => f.path === file.path),
      merged = new LangDocument({ text: source?.text || '', path: file?.path });
    const original = new Map(langRows(doc.saved).map(r => [r.key, r]));
    for (const row of doc.rows) {
      const old = original.get(row.key);
      if (old?.value === row.value && old?.comment === row.comment) continue;
      merged.edit(row.key, { value: row.value, comment: row.comment });
    }
    const result = await window.studio.saveProjectText({
      project: assets.project,
      relative,
      text: merged.text,
      expected: source?.text ?? null,
    });
    await assets.add(result.folder);
    this.host.refresh?.();
    doc.saved = doc.text;
    this.message.textContent = 'Override salvo em ' + relative;
    this.refreshIndex();
    this.host.changed?.();
  }
  async registerLocale() {
    const assets = this.host.assets,
      project = assets.sources.get(assets.project);
    if (!project || !window.studio.saveProjectText) throw Error('Abra um pack no aplicativo desktop.');
    const file = project.files.find(f => f.relative === 'texts/languages.json'),
      source = file && project.texts.find(f => f.path === file.path),
      list = source ? JSON.parse(source.text.replace(/^﻿/, '')) : [];
    if (!Array.isArray(list)) throw Error('languages.json precisa ser uma lista.');
    if (!list.includes(this.locale)) list.push(this.locale);
    const result = await window.studio.saveProjectText({
      project: assets.project,
      relative: 'texts/languages.json',
      text: JSON.stringify(list, null, 2) + '\n',
      expected: source?.text ?? null,
    });
    await assets.add(result.folder);
    this.host.refresh?.();
    this.message.textContent = 'Idioma registrado: ' + this.locale;
  }
  // Rascunho guardado: volta ligado ao arquivo de origem. Sem ele, salvar pede o destino.
  async restoreDraft(draft) {
    const path = draft.path ?? draft.origin ?? 'texts/' + draft.locale + '.lang';
    if (this.documents.get(path)?.dirty)
      throw Error(
        'Esta tradução já tem alterações abertas. Salve ou descarte antes de restaurar este rascunho.',
      );
    const restored = new LangDocument({
      path,
      name: draft.name,
      text: draft.text,
      locale: draft.locale,
      readOnly: !draft.linked || !!draft.readOnly,
      linked: !!draft.linked,
    });
    restored.saved = draft.linked ? (draft.saved ?? '') : '';
    restored.recoveryId = draft.id;
    this.documents.set(path, restored);
    await this.openFile({ path, locale: draft.locale });
  }
}
