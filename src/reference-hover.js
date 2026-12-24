import { referenceTokenAt } from './reference-token.js';
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
export function referenceHover(resolve) {
  const effect = StateEffect.define(),
    field = StateField.define({
      create: () => Decoration.none,
      update: (value, tr) => {
        if (tr.docChanged) value = Decoration.none;
        for (const e of tr.effects)
          if (e.is(effect))
            value = e.value
              ? Decoration.set([
                  Decoration.mark({ class: 'cm-reference-link', attributes: { title: e.value.title } }).range(
                    e.value.from,
                    e.value.to,
                  ),
                ])
              : Decoration.none;
        return value;
      },
      provide: f => EditorView.decorations.from(f),
    });
  const plugin = ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.view = view;
        this.point = null;
        this.range = '';
        this.key = e => {
          if (e.key === 'Control') this.refreshLink(e.type === 'keydown');
        };
        window.addEventListener('keydown', this.key);
        window.addEventListener('keyup', this.key);
      }
      refreshLink(ctrl) {
        let target = null;
        if (ctrl && this.point) {
          const pos = this.view.posAtCoords(this.point);
          if (pos != null) {
            const token = referenceTokenAt(this.view, pos),
              title = token && resolve(token.reference, token);
            if (title) target = { from: token.from, to: token.to, title };
          }
        }
        const key = target ? target.from + ':' + target.to : '';
        if (this.range === key) return;
        this.range = key;
        this.view.dispatch({ effects: effect.of(target) });
      }
      update(update) {
        if (update.docChanged) this.range = '';
      }
      destroy() {
        window.removeEventListener('keydown', this.key);
        window.removeEventListener('keyup', this.key);
      }
    },
    {
      eventHandlers: {
        mousemove(e) {
          this.point = { x: e.clientX, y: e.clientY };
          this.refreshLink(e.ctrlKey);
        },
        mouseleave() {
          this.point = null;
          this.refreshLink(false);
        },
        blur() {
          this.refreshLink(false);
        },
      },
    },
  );
  return [
    field,
    plugin,
    EditorView.baseTheme({
      '.cm-reference-link': {
        color: '#71ebba',
        textDecoration: 'underline',
        textUnderlineOffset: '3px',
        backgroundColor: '#3c8d4933',
        cursor: 'pointer',
      },
    }),
  ];
}
