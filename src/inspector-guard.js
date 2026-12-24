const textEntry =
  'textarea,[contenteditable="true"],input:not([type]),input[type=text],input[type=search],input[type=number],input[type=url]';
/**
 * Keeps events from outside the app away from the field someone is typing in.
 *
 * Rebuilding the Inspector removes the focused input, and removing it fires `change` with whatever
 * was typed so far, which commits half a path to the document and drops the next keys. So a rebuild
 * asked for by an outside event waits until the person leaves the field.
 *
 * Example: wrap what an outside event redraws, and ask before rebuilding.
 *   const guard = new InspectorGuard({ root, active: () => document.activeElement, rebuild });
 *   guard.external(() => render());
 *   function renderInspector() { if (guard.holds()) return; ... }
 *
 * Example: catch up when the field is released.
 *   root.addEventListener('focusout', () => setTimeout(() => guard.flush()));
 *
 * Warning: only what runs inside `external` waits. A rebuild the person asked for, like selecting
 * another control, always happens at once.
 */
export class InspectorGuard {
  constructor({ root, active, rebuild }) {
    Object.assign(this, { root, active, rebuild });
    this.depth = 0;
    this.stale = false;
  }
  typing() {
    const element = this.active();
    return !!element && this.root().contains(element) && element.matches(textEntry);
  }
  external(run) {
    this.depth++;
    try {
      return run();
    } finally {
      this.depth--;
    }
  }
  holds() {
    if (this.depth && this.typing()) {
      this.stale = true;
      return true;
    }
    this.stale = false;
    return false;
  }
  flush() {
    if (this.stale && !this.typing()) this.rebuild();
  }
}
