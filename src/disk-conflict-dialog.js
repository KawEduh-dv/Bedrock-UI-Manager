import { diskConflictText as text } from './disk-conflict.js';
import { diffExcerpt, lineDiff } from './text-diff.js';
import './disk-conflict.css';
const el = (tag, content) => {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  return node;
};
const marks = { same: '  ', removed: '− ', added: '+ ' };
function differences(disk, local, open) {
  const box = el('details'),
    { rows, changed, truncated } = diffExcerpt(lineDiff(disk, local));
  box.className = 'disk-conflict-diff';
  box.open = open;
  box.append(el('summary', text.differences));
  if (!changed) {
    box.append(el('p', text.noDifference));
    return box;
  }
  const code = el('pre');
  for (const row of rows) {
    const line = el('span', row.kind === 'skip' ? '⋯ ' + row.count : marks[row.kind] + row.text);
    line.className = 'disk-diff-' + row.kind;
    code.append(line);
  }
  box.append(el('p', text.legend), code);
  if (truncated) box.append(el('p', text.cut));
  return box;
}
// Answers 'reload', 'overwrite', 'export' or 'cancel'. The file name and path are the only
// variable parts, kept apart from the sentences so the dictionary can translate them.
export function diskConflictDialog({ name, path, missing, lossless, text: disk, local, compare = false }) {
  return new Promise(resolve => {
    const dialog = el('dialog'),
      unreadable = !missing && !lossless,
      title = missing ? text.missingTitle : text.title,
      file = el('p', path || name),
      actions = el('div');
    dialog.className = 'studio-tool disk-conflict';
    dialog.setAttribute('aria-label', title);
    file.className = 'disk-conflict-file';
    file.dataset.userContent = '';
    actions.className = 'disk-conflict-actions';
    const finish = answer => {
      dialog.close();
      dialog.remove();
      resolve(answer);
    };
    const action = (choice, label, hint, disabled = false) => {
      const button = el('button', label),
        detail = el('span', hint);
      button.type = 'button';
      button.disabled = disabled;
      button.onclick = () => finish(choice);
      actions.append(button, detail);
      return button;
    };
    action('reload', text.reload, text.reloadHint, missing || unreadable);
    if (missing) action('overwrite', text.recreate, text.recreateHint);
    else action('overwrite', text.overwrite, text.overwriteHint, unreadable);
    action('export', text.export, text.exportHint);
    const cancel = action('cancel', text.cancel, text.cancelHint);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      finish('cancel');
    });
    dialog.append(
      el('h2', title),
      file,
      el('p', missing ? text.missing : unreadable ? text.unreadable : text.changed),
      ...(missing ? [] : [differences(disk, local, compare)]),
      actions,
    );
    document.body.append(dialog);
    dialog.showModal();
    // The safest answer is the one a stray Enter gives.
    cancel.focus();
  });
}
// The warning of the active tab. It stays out of the way of the work: nothing here is modal.
export class DiskChangeBanner {
  constructor({ compare, reload, keep }) {
    const action = (label, run) => {
      const button = el('button', label);
      button.type = 'button';
      button.onclick = run;
      return button;
    };
    this.element = el('div');
    this.element.id = 'disk-change-banner';
    this.element.className = 'disk-change-banner';
    this.element.setAttribute('role', 'alert');
    this.element.hidden = true;
    this.message = el('span');
    this.reload = action(text.reload, reload);
    this.element.append(this.message, action(text.compare, compare), this.reload, action(text.keep, keep));
  }
  show({ missing, lossless }) {
    const unreadable = !missing && !lossless,
      message = missing ? text.missingBanner : unreadable ? text.unreadableBanner : text.changedBanner;
    if (this.shown !== message) this.message.textContent = this.shown = message;
    this.reload.disabled = missing || unreadable;
    this.element.hidden = false;
  }
  hide() {
    this.element.hidden = true;
  }
}
