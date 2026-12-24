import { completionSeparators } from './completion-separators.js';
import { editorTextChange } from './editor-text-change.js';
import { completionSource, completionLocation } from './completion.js';
import { documentLimitIssue } from './document-limits.js';
let loading,
  workspaceSequence = 0;
export async function createMonacoWorkspace(parent, host = {}) {
  const runtime = await (loading ??= import('./monaco-runtime.js')),
    lease = runtime.acquire(),
    m = lease.monaco,
    models = new Map(),
    untitled = new WeakMap();
  let serial = 0,
    current = null,
    silent = false,
    disposed = false,
    frame = 0;
  const element = document.createElement('div');
  element.className = 'studio-monaco-surface';
  element.style.cssText = 'height:100%;width:100%;min-height:80px;';
  parent.append(element);
  const css = getComputedStyle(document.documentElement),
    color = (key, fallback) => css.getPropertyValue(key).trim() || fallback;
  for (const light of [false, true])
    m.editor.defineTheme(light ? 'ore-editor-light' : 'ore-editor-dark', {
      base: light ? 'vs' : 'vs-dark',
      inherit: true,
      rules: [
        { token: 'string.key.json', foreground: light ? '174d6b' : '9eddf4' },
        { token: 'string.value.json', foreground: light ? '76511f' : 'd8ad78' },
        { token: 'number', foreground: light ? '326423' : 'a9ce8b' },
        { token: 'comment', foreground: light ? '5b6c65' : '83938b' },
      ],
      colors: {
        'editor.background': light ? '#f5f5f0' : '#1b2022',
        'editor.foreground': light ? '#202820' : '#edf1ed',
        'editorCursor.foreground': light ? '#357a26' : '#90c857',
        'editor.selectionBackground': light ? '#c5dfb9' : '#395632',
        'list.focusBackground': light ? '#d3e9c8' : '#34573e',
        'list.focusForeground': light ? '#172616' : '#ffffff',
        'list.activeSelectionBackground': light ? '#d3e9c8' : '#34573e',
        'list.activeSelectionForeground': light ? '#172616' : '#ffffff',
        'list.focusOutline': light ? '#38732a' : '#9bda72',
        'editorSuggestWidget.selectedBackground': light ? '#d3e9c8' : '#34573e',
        'editorSuggestWidget.selectedForeground': light ? '#172616' : '#ffffff',
        'editorSuggestWidget.highlightForeground': light ? '#236217' : '#b9ec91',
      },
    });
  const editor = m.editor.create(element, {
    model: null,
    theme: host.theme === 'light' ? 'ore-editor-light' : 'ore-editor-dark',
    fontSize: host.fontSize || 13,
    minimap: { enabled: false },
    automaticLayout: false,
    scrollBeyondLastLine: false,
    smoothScrolling: false,
    renderWhitespace: 'selection',
    fixedOverflowWidgets: true,
    contextmenu: true,
    quickSuggestions: { other: true, comments: false, strings: true },
    suggestOnTriggerCharacters: true,
    wordBasedSuggestions: 'off',
    unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false },
    ...host.options,
  });
  const listeners = [
    editor.onDidChangeModelContent(event => {
      if (!silent && current) host.change?.(current.document, editor.getValue(), event);
    }),
    editor.onDidChangeCursorSelection(event => {
      if (!silent && current) host.selection?.(current.document, event);
    }),
    editor.onDidFocusEditorText(() => host.focus?.(true)),
    editor.onDidBlurEditorText(() => host.focus?.(false)),
  ];
  listeners.push(
    editor.onKeyUp(event => {
      if (
        event.browserEvent.key !== '"' ||
        event.browserEvent.isComposing ||
        !editor.getOption(m.editor.EditorOption.suggestOnTriggerCharacters)
      )
        return;
      const model = editor.getModel(),
        position = editor.getPosition(),
        selection = editor.getSelection();
      if (!model || !selection?.isEmpty()) return;
      const text = model.getValue();
      if (documentLimitIssue(text)) return;
      const pos = model.getOffsetAt(position),
        location = completionLocation(text, pos),
        node = location.previousNode;
      // Só o par de aspas pede a volta para dentro. Com uma aspa só, o cursor já está no lugar certo.
      if (
        location.isAtPropertyKey &&
        node?.type === 'property' &&
        node.value === '' &&
        node.length >= 2 &&
        pos === node.offset + node.length
      ) {
        editor.setPosition(model.getPositionAt(pos - 1));
        editor.trigger('studio', 'editor.action.triggerSuggest', {});
      }
    }),
  );
  const information = new WeakMap(),
    docsCommand = 'bedrock-completion-docs-' + ++workspaceSequence;
  if (host.documentation)
    listeners.push(
      m.editor.registerCommand(docsCommand, (_accessor, property) => host.documentation(property)),
    );
  const valueCommand = 'bedrock-completion-values-' + workspaceSequence;
  listeners.push(
    m.editor.registerCommand(valueCommand, () =>
      queueMicrotask(() => {
        if (!disposed) editor.trigger('studio', 'editor.action.triggerSuggest', {});
      }),
    ),
  );
  const own = model => [...models.values()].some(row => row.model === model);
  if (host.catalog) {
    const complete = completionSource(host.catalog);
    listeners.push(
      m.languages.registerCompletionItemProvider('json', {
        triggerCharacters: ['"', '$', '#', '@', '.', '/', ':'],
        provideCompletionItems(model, position, context, token) {
          if (!own(model) || token.isCancellationRequested) return { suggestions: [] };
          const text = model.getValue(),
            pos = model.getOffsetAt(position),
            result = complete({
              state: { doc: { toString: () => text } },
              pos,
              explicit: context.triggerKind === m.languages.CompletionTriggerKind.Invoke,
              matchBefore(regexp) {
                const match = new RegExp('(?:' + regexp.source + ')$').exec(text.slice(0, pos));
                return match ? { from: pos - match[0].length, to: pos, text: match[0] } : null;
              },
            });
          if (!result) return { suggestions: [] };
          const start = model.getPositionAt(result.from),
            range = new m.Range(start.lineNumber, start.column, position.lineNumber, position.column);
          const separator = completionSeparators(
            text,
            result.propertyKey
              ? { keyStart: result.node?.offset ?? result.from }
              : { valueEnd: result.inString ? result.node.offset + result.node.length : pos },
          );
          return {
            suggestions: result.options.map((option, index) => {
              let itemRange = range,
                additionalTextEdits = [],
                insertText = typeof option.apply === 'string' ? option.apply : option.label,
                command;
              if (option.propertyKey) {
                const end = result.inString ? result.node.offset + result.node.length : pos,
                  tail = text.slice(end);
                if (result.inString) {
                  const a = model.getPositionAt(result.node.offset + 1),
                    b = model.getPositionAt(result.closedKey ? end : text[end - 1] === '"' ? end - 1 : end);
                  itemRange = new m.Range(a.lineNumber, a.column, b.lineNumber, b.column);
                }
                if (result.closedKey) insertText = option.label + '"';
                if (!/^(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*(?:\n|$))*:/.test(tail)) {
                  const endPoint = model.getPositionAt(end);
                  itemRange = new m.Range(
                    itemRange.startLineNumber,
                    itemRange.startColumn,
                    endPoint.lineNumber,
                    endPoint.column,
                  );
                  insertText = result.inString ? option.label + '": ' : JSON.stringify(option.label) + ': ';
                  command = { id: valueCommand, title: 'Valores da propriedade' };
                }
              } else if (option.wholeString && result.inString) {
                const a = model.getPositionAt(result.node.offset),
                  b = model.getPositionAt(result.node.offset + result.node.length);
                itemRange = new m.Range(a.lineNumber, a.column, b.lineNumber, b.column);
              }

              if (separator.before !== null) {
                const a = model.getPositionAt(separator.before);
                additionalTextEdits.push({
                  range: new m.Range(a.lineNumber, a.column, a.lineNumber, a.column),
                  text: ',',
                });
              }
              if (separator.after !== null) {
                if (!result.inString || option.wholeString) insertText += ',';
                else {
                  const a = model.getPositionAt(separator.after);
                  additionalTextEdits.push({
                    range: new m.Range(a.lineNumber, a.column, a.lineNumber, a.column),
                    text: ',',
                  });
                }
              }
              const item = {
                label: option.label,
                additionalTextEdits,
                sortText: option.snippet ? '0' + String(index).padStart(3, '0') : '1' + option.label,
                filterText: result.closedKey
                  ? option.label + '"'
                  : option.wholeString && result.inString
                    ? '"' + option.label
                    : undefined,
                kind:
                  {
                    property: m.languages.CompletionItemKind.Property,
                    enum: m.languages.CompletionItemKind.EnumMember,
                    variable: m.languages.CompletionItemKind.Variable,
                    class: m.languages.CompletionItemKind.Class,
                    constant: m.languages.CompletionItemKind.Constant,
                  }[option.type] || m.languages.CompletionItemKind.Text,
                insertText,
                insertTextRules: option.snippet
                  ? m.languages.CompletionItemInsertTextRule.InsertAsSnippet
                  : undefined,
                range: itemRange,
                command,
                detail: option.detail,
              };
              information.set(item, option);
              return item;
            }),
          };
        },
        async resolveCompletionItem(item, token) {
          const option = information.get(item);
          if (!option?.info) return item;
          const info = typeof option.info === 'function' ? await option.info() : option.info;
          if (token.isCancellationRequested || !info) return item;
          const escape = text => String(text).replace(/[\\`*_{}[\]()<>#!|]/g, '\\$&'),
            parts =
              typeof info === 'string'
                ? [escape(info)]
                : [...info.children]
                    .filter(node => node.tagName !== 'BUTTON' && node.tagName !== 'IMG')
                    .map(node => escape(node.textContent)),
            image = typeof info === 'object' && info.querySelector?.('img');
          if (image && /^(?:data:image\/|file:|blob:)/.test(image.src))
            parts.push(
              '![' +
                String(image.alt || option.label)
                  .replaceAll(']', '\\]')
                  .replace(/[\r\n]/g, ' ') +
                '](' +
                image.src.replaceAll(')', '%29') +
                ')',
            );
          if (host.documentation && option.type === 'property')
            parts.push(
              '[Documentation](command:' +
                docsCommand +
                '?' +
                encodeURIComponent(JSON.stringify([option.label])) +
                ')',
            );
          return {
            ...item,
            documentation: {
              value: parts.join('\n\n'),
              isTrusted: { enabledCommands: [docsCommand] },
              supportHtml: false,
            },
          };
        },
      }),
    );
  }
  const schedule = () => {
      if (disposed || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!disposed) editor.layout();
      });
    },
    observer = new ResizeObserver(schedule);
  observer.observe(element);
  const identity = document => {
    if (document.path) return m.Uri.file(document.path.replaceAll('\\', '/')).toString();
    if (!untitled.has(document))
      untitled.set(
        document,
        m.Uri.parse(
          'inmemory://bedrock-ui/' + ++serial + '/' + encodeURIComponent(document.name || 'untitled.json'),
        ).toString(),
      );
    return untitled.get(document);
  };
  const sync = (row, text) => {
    // O model tem um só final de linha: comparar no mesmo padrão evita regravar o arquivo inteiro.
    const change = editorTextChange(row.model.getValue(), text.replace(/\r\n|\r|\n/g, row.model.getEOL()));
    if (!change) return;
    const a = row.model.getPositionAt(change.from),
      b = row.model.getPositionAt(change.to);
    silent = true;
    try {
      // A model made from a single line took the line ending of the system. Now the text has its
      // own, and the next keystroke would rewrite every line of the file with the other one.
      if (row.model.getLineCount() === 1 && text.includes('\n'))
        row.model.setEOL(
          text.includes('\r\n') ? m.editor.EndOfLineSequence.CRLF : m.editor.EndOfLineSequence.LF,
        );
      const edits = [
        { range: new m.Range(a.lineNumber, a.column, b.lineNumber, b.column), text: change.insert },
      ];
      // A read-only editor refuses edits, but its text still has to follow the document.
      if (row !== current || !editor.executeEdits('document-sync', edits))
        row.model.pushEditOperations([], edits, () => null);
    } finally {
      silent = false;
    }
  };
  // A protected reference may be edited into a copy; a file that cannot be written back may not.
  const blocksTyping = document =>
    !!document.readOnly && (!host.editProtected || document.lossless === false);
  return {
    editor,
    monaco: m,
    models,
    element,
    open(document) {
      if (disposed) throw Error('Monaco workspace disposed');
      const key = identity(document);
      if (current === models.get(key)) {
        current.document = document;
        sync(current, document.text || '');
        editor.updateOptions({ readOnly: blocksTyping(document) });
        schedule();
        return current.model;
      }
      const previous = current?.document === document ? current : null;
      if (current) current.view = editor.saveViewState();
      let row = models.get(key);
      if (!row) {
        row = {
          document,
          view: previous?.view,
          model: m.editor.createModel(document.text || '', 'json', m.Uri.parse(key)),
        };
        models.set(key, row);
      } else {
        row.document = document;
        sync(row, document.text || '');
      }
      silent = true;
      try {
        current = row;
        editor.setModel(row.model);
        editor.updateOptions({ readOnly: blocksTyping(document) });
        if (row.view) editor.restoreViewState(row.view);
        if (previous && previous !== row) {
          models.delete(previous.model.uri.toString());
          previous.model.dispose();
        }
      } finally {
        silent = false;
      }
      schedule();
      return row.model;
    },
    sync(document) {
      const row = models.get(identity(document));
      if (row) sync(row, document.text || '');
    },
    close(document) {
      const key = identity(document),
        row = models.get(key);
      if (!row) return;
      if (current === row) {
        editor.setModel(null);
        current = null;
      }
      row.model.dispose();
      models.delete(key);
    },
    theme(value) {
      m.editor.setTheme(value === 'light' ? 'ore-editor-light' : 'ore-editor-dark');
    },
    layout: schedule,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const listener of listeners) listener.dispose();
      editor.dispose();
      for (const row of models.values()) row.model.dispose();
      models.clear();
      element.remove();
      lease.release();
    },
  };
}
