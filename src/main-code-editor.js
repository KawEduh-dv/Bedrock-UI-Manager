import { diagnosticRange } from './diagnostic-range.js';
import { EditorState, StateEffect } from '@codemirror/state';
import { createMonacoWorkspace } from './monaco-workspace.js';
import { applyEditorChanges, editorTextChange, sourceOffset, sourcePosition } from './editor-text-change.js';
import { referenceTokenAt } from './reference-token.js';
import { propertyTokenAt } from './property-documentation.js';
import { textureReference } from './resources.js';
import { installCodeControls } from './editor-controls.js';
const scrollEffect = StateEffect.define();
export const codeScrollIntoView = (position, options = {}) => scrollEffect.of({ position, options });
let sequence = 0;
// Keep source offsets aligned with the JSON parser and Monaco, including CRLF.
export const sourceEditorState = text =>
  EditorState.create({ doc: text || '', extensions: [EditorState.lineSeparator.of('\n')] });
// Text/selection compatibility for existing authoring modules; no hidden EditorView.
export class MainCodeEditor {
  constructor(host) {
    this.host = host;
    this.dom = host.parent;
    this.dom.classList.add('studio-code-editor');
    this.dom.tabIndex = 0;
    this._state = sourceEditorState('');
    this.states = new WeakMap();
    this.disposables = [];
    this.ignore = 0;
    this.visible = false;
    this.composing = false;
    this.id = ++sequence;
    this.highlights = [];
    this.diagnosticsByUri = new Map();
    installCodeControls(this);
    this.listener = (type, run) => {
      this.dom.addEventListener(type, run);
      this.disposables.push(() => this.dom.removeEventListener(type, run));
    };
    this.listener('keydown', event => this.loadingKey(event));
    this.listener('paste', event => {
      if (this.workspace || !this.owner) return;
      event.preventDefault();
      this.dispatch(this.state.replaceSelection(event.clipboardData.getData('text/plain')));
    });
    this.listener('compositionstart', () => (this.composing = true));
    this.listener('compositionend', () => (this.composing = false));
    this.listener('contextmenu', event => host.handlers?.contextmenu?.(event, this));
    this.listener('mousemove', event => {
      this.point = { x: event.clientX, y: event.clientY };
      this.ctrl = event.ctrlKey;
      this.updateLink();
    });
    this.listener('mouseleave', () => {
      this.point = null;
      this.updateLink();
    });
    const ctrl = event => {
      if (event.key === 'Control') {
        this.ctrl = event.type === 'keydown';
        this.updateLink();
      }
    };
    window.addEventListener('keydown', ctrl);
    window.addEventListener('keyup', ctrl);
    const blur = () => {
      this.ctrl = false;
      this.updateTextureHover(null);
    };
    window.addEventListener('blur', blur);
    this.disposables.push(() => window.removeEventListener('blur', blur));
    this.disposables.push(() => {
      window.removeEventListener('keydown', ctrl);
      window.removeEventListener('keyup', ctrl);
    });
  }
  get state() {
    return this._state;
  }
  get hasFocus() {
    return !!this.workspace?.editor.hasTextFocus();
  }
  setState(state) {
    this._state = state;
    if (this.owner) this.states.set(this.owner, state);
  }
  openDocument(document) {
    if (!document) return;
    const same = this.owner === document;
    let state = this.states.get(document) || sourceEditorState(document.text);
    const delta = editorTextChange(state.doc.toString(), document.text);
    if (delta) {
      const map = position =>
          position < delta.from
            ? position
            : position > delta.to
              ? position + delta.insert.length - (delta.to - delta.from)
              : delta.from + delta.insert.length,
        selection = state.selection.main;
      state = state.update({
        changes: delta,
        selection: { anchor: map(selection.anchor), head: map(selection.head) },
      }).state;
    }
    this.owner = document;
    this.setState(state);
    if (this.workspace) {
      this.ignore++;
      try {
        this.workspace.open(document);
        this.applySelection();
        this.applyHighlights();
        this.scheduleDiagnostics();
      } finally {
        this.ignore--;
      }
    }
  }
  setVisible(value) {
    this.visible = value;
    if (!value) {
      this.point = null;
      this.updateTextureHover(null);
    }
    if (value) {
      void this.ensure().catch(error => this.host.error?.(error));
      this.requestMeasure();
    }
  }
  async ensure() {
    if (this.workspace) return this.workspace;
    if (this.loading) return this.loading;
    this.loading = createMonacoWorkspace(this.dom, {
      catalog: this.host.catalog,
      editProtected: true,
      documentation: this.host.documentation,
      theme: this.host.settings().theme,
      fontSize: this.host.settings().editorFont,
      options: { contextmenu: false, tabSize: this.host.settings().indent },
      change: (document, text, event) => {
        if (this.ignore || document !== this.owner) return;
        const current = this.state.doc.toString(),
          delta = editorTextChange(current, applyEditorChanges(current, text, event?.changes));
        if (!delta) return;
        this.setState(this.state.update({ changes: delta }).state);
        this.contentTick = true;
        queueMicrotask(() => (this.contentTick = false));
        if (this.workspace) {
          const model = this.workspace.editor.getModel();
          if (model) {
            this.workspace.monaco.editor.setModelMarkers(model, 'bedrock-ui', []);
            this.diagnosticsByUri.delete(model.uri.toString());
          }
        }
        this.emit(true, false);
        this.scheduleDiagnostics();
        this.semanticColors();
      },
      selection: () => {
        if (this.ignore) return;
        const selection = this.workspace?.editor.getSelection(),
          model = this.workspace?.editor.getModel();
        if (!selection || !model) return;
        this.setState(
          this.state.update({
            selection: {
              anchor: this.documentOffset(model, selection.getSelectionStart()),
              head: this.documentOffset(model, selection.getPosition()),
            },
          }).state,
        );
        if (!this.contentTick) this.emit(false, true);
      },
      focus: focused => this.host.handlers?.[focused ? 'focus' : 'blur']?.(),
    }).then(workspace => {
      const focused = document.activeElement === this.dom;
      this.workspace = workspace;
      if (this.disposed) {
        workspace.dispose();
        return workspace;
      }
      this.selectionMarks = workspace.editor.createDecorationsCollection();
      this.semanticMarks = workspace.editor.createDecorationsCollection();
      this.linkMarks = workspace.editor.createDecorationsCollection();
      this.install(workspace);
      if (this.owner) {
        this.ignore++;
        try {
          workspace.open(this.owner);
          this.applySelection();
          this.applyHighlights();
        } finally {
          this.ignore--;
        }
      }
      this.configure(this.host.settings());
      this.forceLinting();
      if (focused) workspace.editor.focus();
      return workspace;
    });
    return this.loading;
  }
  // Com finais de linha mistos, o texto do documento e o do model têm tamanhos diferentes.
  documentOffset(model, position) {
    return this.state.doc.length === model.getValueLength()
      ? model.getOffsetAt(position)
      : sourceOffset(this.state.doc.toString(), position);
  }
  modelPosition(model, offset) {
    return this.state.doc.length === model.getValueLength()
      ? model.getPositionAt(offset)
      : sourcePosition(this.state.doc.toString(), offset);
  }
  emit(docChanged, selectionSet) {
    this.host.update?.({ view: this, state: this.state, docChanged, selectionSet });
  }
  dispatch(spec) {
    const transaction = this.state.update(spec);
    this.setState(transaction.state);
    this.ignore++;
    try {
      if (transaction.docChanged) {
        this.emit(true, transaction.selection !== undefined);
        if (this.workspace && this.owner) this.workspace.sync(this.owner);
        this.scheduleDiagnostics();
      }
      if (transaction.selection) {
        this.applySelection();
        if (!transaction.docChanged) this.emit(false, true);
      }
      if (transaction.scrollIntoView) {
        this.scrollTarget = { position: this.state.selection.main.head };
        this.reveal();
      }
      for (const effect of transaction.effects) {
        if (effect.is(this.host.selectionEffect)) {
          this.highlights = effect.value.map(mark => (typeof mark === 'number' ? mark : mark.from));
          this.applyHighlights();
        } else if (effect.is(scrollEffect)) {
          this.scrollTarget = effect.value;
          this.reveal();
        } else throw Error('Editor effect has not been migrated to Monaco.');
      }
    } finally {
      this.ignore--;
    }
  }
  applySelection() {
    if (!this.workspace) return;
    const model = this.workspace.editor.getModel();
    if (!model) return;
    const range = this.state.selection.main,
      a = this.modelPosition(model, range.anchor),
      b = this.modelPosition(model, range.head);
    this.workspace.editor.setSelection(
      new this.workspace.monaco.Selection(a.lineNumber, a.column, b.lineNumber, b.column),
    );
  }
  applyHighlights() {
    if (!this.workspace) return;
    const { editor, monaco: m } = this.workspace,
      model = editor.getModel();
    if (!model) return;
    this.selectionMarks.set(
      this.highlights
        .filter(offset => offset <= this.state.doc.length)
        .map(offset => {
          const p = this.modelPosition(model, offset);
          return {
            range: new m.Range(p.lineNumber, 1, p.lineNumber, 1),
            options: { isWholeLine: true, className: 'studio-code-selected-control' },
          };
        }),
    );
    this.semanticColors();
  }
  reveal() {
    if (!this.workspace || !this.scrollTarget) return;
    const model = this.workspace.editor.getModel();
    if (!model) return;
    const p = this.modelPosition(model, Math.min(this.state.doc.length, this.scrollTarget.position));
    this.workspace.editor.revealPositionInCenterIfOutsideViewport(p);
    this.scrollTarget = null;
  }
  requestMeasure() {
    this.workspace?.layout();
    if (this.visible)
      void this.ensure()
        .then(() => {
          this.workspace?.layout();
          this.reveal();
        })
        .catch(error => this.host.error?.(error));
  }
  focus() {
    this.visible = true;
    if (!this.workspace) this.dom.focus();
    void this.ensure()
      .then(() => this.workspace.editor.focus())
      .catch(error => this.host.error?.(error));
  }
  triggerCompletion() {
    this.focus();
    void this.ensure().then(() =>
      this.workspace.editor.trigger('studio', 'editor.action.triggerSuggest', {}),
    );
  }
  loadingKey(event) {
    if (this.workspace || !this.owner || event.isComposing) return;
    const key = event.key,
      mod = event.ctrlKey || event.metaKey;
    if (mod && key.toLowerCase() === 'a') {
      event.preventDefault();
      this.dispatch({ selection: { anchor: 0, head: this.state.doc.length } });
      return;
    }
    if (mod || event.altKey) return;
    const range = this.state.selection.main;
    let insert =
      key.length === 1
        ? key
        : key === 'Enter'
          ? '\n'
          : key === 'Tab'
            ? ' '.repeat(this.host.settings().indent)
            : null;
    if (insert !== null) {
      event.preventDefault();
      this.dispatch(this.state.replaceSelection(insert));
    } else if (['Backspace', 'Delete'].includes(key)) {
      event.preventDefault();
      const from = range.empty ? Math.max(0, range.from - (key === 'Backspace' ? 1 : 0)) : range.from,
        to = range.empty ? Math.min(this.state.doc.length, range.to + (key === 'Delete' ? 1 : 0)) : range.to;
      this.dispatch({ changes: { from, to, insert: '' }, selection: { anchor: from } });
    } else if (['ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
      const pos = Math.max(0, Math.min(this.state.doc.length, range.head + (key === 'ArrowLeft' ? -1 : 1)));
      this.dispatch({ selection: { anchor: event.shiftKey ? range.anchor : pos, head: pos } });
    }
  }
  coordsAtPos(offset) {
    const editor = this.workspace?.editor,
      model = editor?.getModel();
    if (!model) return null;
    const point = editor.getScrolledVisiblePosition(
        this.modelPosition(model, Math.min(offset, this.state.doc.length)),
      ),
      bounds = editor.getDomNode().getBoundingClientRect();
    return point
      ? {
          left: bounds.left + point.left,
          right: bounds.left + point.left + (point.width || 1),
          top: bounds.top + point.top,
          bottom: bounds.top + point.top + point.height,
        }
      : null;
  }
  posAtCoords(point) {
    const target = this.workspace?.editor.getTargetAtClientPoint(point.x, point.y),
      model = this.workspace?.editor.getModel();
    return target?.position && model ? this.documentOffset(model, target.position) : null;
  }
  configure(values) {
    if (!this.workspace) return;
    this.workspace.theme(values.theme);
    this.workspace.editor.updateOptions({
      fontSize: values.editorFont,
      tabSize: values.indent,
      quickSuggestions: values.automaticCompletion ? { other: true, comments: false, strings: true } : false,
      suggestOnTriggerCharacters: values.automaticCompletion,
    });
  }
  semanticColors() {
    if (!this.workspace) return;
    const { editor, monaco: m } = this.workspace,
      model = editor.getModel();
    if (!model) return;
    const marks = [];
    for (const visible of editor.getVisibleRanges())
      for (let line = visible.startLineNumber; line <= visible.endLineNumber; line++)
        for (const token of model.getLineContent(line).matchAll(/"(?:[^"\\]|\\.)*"/g)) {
          const value = token[0].slice(1, -1),
            className = /^\$[\w.]+$/.test(value)
              ? 'source-variable'
              : /^#[\w.]+$/.test(value)
                ? 'source-binding'
                : /^@?[\w]+\.[\w.]+$/.test(value)
                  ? 'source-reference'
                  : '';
          if (className)
            marks.push({
              range: new m.Range(line, token.index + 1, line, token.index + token[0].length + 1),
              options: { inlineClassName: className },
            });
        }
    this.semanticMarks.set(marks);
  }
  updateTextureHover(token) {
    const signature =
      token && this.ctrl && this.point && textureReference(token.reference)
        ? this.owner?.revision + ':' + token.reference
        : null;
    if (signature === this.textureHoverSignature && this.textureHoverOwner === this.owner) return;
    this.textureHoverOwner = this.owner;
    this.textureHoverSignature = signature;
    this.textureHover?.remove();
    this.textureHover = null;
    if (!signature) return;
    Promise.resolve(this.host.referencePreview?.(token.reference))
      .then(result => {
        if (!result || this.disposed || signature !== this.textureHoverSignature || !this.ctrl || !this.point)
          return;
        const box = document.createElement('aside');
        box.className = 'studio-code-texture-hover';
        box.setAttribute('role', 'tooltip');
        const image = document.createElement('img');
        image.src = result.url;
        image.alt = token.reference;
        const caption = document.createElement('small');
        caption.textContent = token.reference + ' · ' + result.width + ' × ' + result.height;
        box.append(image, caption);
        box.style.left = Math.max(8, Math.min(window.innerWidth - 240, this.point.x + 16)) + 'px';
        box.style.top = Math.max(8, Math.min(window.innerHeight - 190, this.point.y + 22)) + 'px';
        document.body.append(box);
        this.textureHover = box;
      })
      .catch(() => {});
  }
  updateLink() {
    if (!this.workspace || !this.linkMarks) return;
    const offset = this.point && this.ctrl ? this.posAtCoords(this.point) : null,
      token = offset == null ? null : this.host.navigationToken?.(offset) || referenceTokenAt(this, offset),
      title = token?.title || (token && this.host.referenceHover?.(token.reference, token)),
      model = this.workspace.editor.getModel();
    this.updateTextureHover(token);
    if (!title || !model) {
      if (this.linkSignature) {
        this.linkMarks.clear();
        this.linkSignature = '';
      }
      return;
    }
    const signature = model.uri.toString() + ':' + token.from + ':' + token.to;
    if (signature === this.linkSignature) return;
    this.linkSignature = signature;
    const a = this.modelPosition(model, token.from),
      b = this.modelPosition(model, token.to);
    this.linkMarks.set([
      {
        range: new this.workspace.monaco.Range(a.lineNumber, a.column, b.lineNumber, b.column),
        options: { inlineClassName: 'studio-reference-link' },
      },
    ]);
  }
  scheduleDiagnostics() {
    clearTimeout(this.lintTimer);
    this.lintTimer = setTimeout(() => this.forceLinting(), 450);
  }
  clearDiagnostics() {
    clearTimeout(this.lintTimer);
    if (this.workspace)
      for (const row of this.workspace.models.values())
        this.workspace.monaco.editor.setModelMarkers(row.model, 'bedrock-ui', []);
    this.diagnosticsByUri.clear();
  }
  forceLinting() {
    if (!this.workspace || !this.owner) return;
    if (!this.host.settings().lint) {
      this.clearDiagnostics();
      return;
    }
    const { editor, monaco: m } = this.workspace,
      model = editor.getModel(),
      source = this.owner;
    if (!model) return;
    const issues = this.host
      .diagnostics(source)
      .filter(issue => issue.severity !== 'info' && diagnosticRange(source, issue))
      .slice(0, 300);
    this.diagnosticsByUri.set(model.uri.toString(), { source, revision: source.revision, issues });
    m.editor.setModelMarkers(
      model,
      'bedrock-ui',
      issues.map((issue, index) => {
        const range = diagnosticRange(source, issue),
          start = this.modelPosition(model, range.from),
          end = this.modelPosition(model, range.to);
        return {
          startLineNumber: start.lineNumber,
          startColumn: start.column,
          endLineNumber: end.lineNumber,
          endColumn: end.column,
          severity: issue.severity === 'error' ? m.MarkerSeverity.Error : m.MarkerSeverity.Warning,
          message:
            this.host.translate(issue.message) +
            (issue.recommendation ? ' ' + this.host.translate(issue.recommendation) : ''),
          source: 'Bedrock UI',
          code: source.revision + ':' + index,
        };
      }),
    );
  }
  install({ editor, monaco: m, models }) {
    const own = model => [...models.values()].some(row => row.model === model),
      translate = this.host.translate,
      docs = 'bedrock-property-' + this.id,
      local = 'bedrock-reference-' + this.id,
      fix = 'bedrock-fix-' + this.id;
    this.disposables.push(
      editor.onMouseDown(event => {
        const native = event.event?.browserEvent;
        if (native) this.host.handlers?.mousedown?.(native, this);
      }),
      editor.onDidScrollChange(() => this.semanticColors()),
    );
    this.disposables.push(
      m.editor.registerCommand(docs, (_accessor, property) => this.host.documentation(property)),
      m.editor.registerCommand(local, (_accessor, property) => this.host.reference?.(property)),
      m.editor.registerCommand(fix, (_accessor, uri, revision, index, which) => {
        const row = this.diagnosticsByUri.get(uri);
        if (!row || this.owner !== row.source || row.source.revision !== revision)
          throw Error('O documento mudou; solicite a correção novamente.');
        const action = row.issues[index]?.fixes?.[which];
        if (action) this.host.fix(row.source, action);
      }),
    );
    this.disposables.push(
      m.languages.registerHoverProvider('json', {
        provideHover: (model, position) => {
          if (!own(model) || model !== editor.getModel()) return null;
          this.hoverCalls = (this.hoverCalls || 0) + 1;
          const offset = this.documentOffset(model, position),
            metadata = propertyTokenAt(this.state, offset, this.owner?.tree),
            token = this.host.navigationToken?.(offset) || referenceTokenAt(this, offset),
            reference = token?.title || (token && this.host.referenceHover?.(token.reference, token)),
            escape = text => String(text).replace(/[\\`*_{}[\]()<>#!|]/g, '\\$&');
          if (metadata && !token?.title) {
            const p = this.modelPosition(model, metadata.from),
              q = this.modelPosition(model, metadata.to),
              lines = ['**' + escape(metadata.name) + '**', escape(translate(metadata.description))];
            if (metadata.legacy)
              lines.push(
                '**' +
                  escape(
                    translate(
                      'Legado: a wiki lista esta propriedade como sem efeito nas versões atuais do jogo.',
                    ),
                  ) +
                  '**',
              );
            if (metadata.kindLabel || metadata.kind)
              lines.push(
                escape(translate('Tipo esperado: ')) + escape(translate(metadata.kindLabel || metadata.kind)),
              );
            if (metadata.choices?.length)
              lines.push(escape(translate('Valores: ')) + escape(metadata.choices.join(', ')));
            if (metadata.namedValues?.length)
              lines.push(
                escape(translate('Nomes vistos nos samples: ')) + escape(metadata.namedValues.join(', ')),
              );
            if (metadata.documentedDefault !== undefined)
              lines.push(
                escape(translate('Padrão documentado: ')) +
                  escape(JSON.stringify(metadata.documentedDefault)),
              );
            if (metadata.authoringDefault !== undefined)
              lines.push(
                escape(translate('Valor inicial sugerido pelo aplicativo: ')) +
                  escape(JSON.stringify(metadata.authoringDefault)),
              );
            const argument = encodeURIComponent(JSON.stringify([metadata.name]));
            lines.push(escape(translate('Compatibilidade com a versão-alvo: não verificada.')));
            if (this.host.reference)
              lines.push(
                '[' + escape(translate('Abrir na Biblioteca')) + '](command:' + local + '?' + argument + ')',
              );
            lines.push(
              '[' +
                escape(translate('Abrir documentação desta propriedade')) +
                '](command:' +
                docs +
                '?' +
                encodeURIComponent(JSON.stringify([metadata.name])) +
                ')',
            );
            return {
              range: new m.Range(p.lineNumber, p.column, q.lineNumber, q.column),
              contents: [{ value: lines.join('\n\n'), isTrusted: { enabledCommands: [docs, local] } }],
            };
          }
          return reference ? { contents: [{ value: escape(translate(reference)) }] } : null;
        },
      }),
      m.languages.registerCodeActionProvider('json', {
        provideCodeActions: (model, _range, context) => {
          if (!own(model)) return { actions: [], dispose() {} };
          const row = this.diagnosticsByUri.get(model.uri.toString());
          return {
            actions: row
              ? context.markers
                  .filter(marker => marker.source === 'Bedrock UI')
                  .flatMap(marker => {
                    const [revision, index] = String(marker.code).split(':').map(Number);
                    if (
                      row.source !== this.owner ||
                      row.source.revision !== revision ||
                      row.revision !== revision
                    )
                      return [];
                    return (row.issues[index]?.fixes || []).map((action, which) => ({
                      title: translate(action.title),
                      kind: 'quickfix',
                      diagnostics: [marker],
                      command: {
                        id: fix,
                        title: translate(action.title),
                        arguments: [model.uri.toString(), row.revision, index, which],
                      },
                    }));
                  })
              : [],
            dispose() {},
          };
        },
      }),
    );
  }
  closeDocument(document) {
    if (document === this.owner) {
      this.owner = null;
      this._state = sourceEditorState('');
    }
    this.states.delete(document);
    this.workspace?.close(document);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.textureHover?.remove();
    clearTimeout(this.lintTimer);
    for (const item of this.disposables) typeof item === 'function' ? item() : item.dispose();
    this.workspace?.dispose();
  }
}
