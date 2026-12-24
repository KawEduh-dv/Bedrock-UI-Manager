import { nudgeOffset } from './offset-nudge.js';
const arrows = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
export class OffsetNudgeSession {
  constructor(host, { idleMs = 100 } = {}) {
    this.host = host;
    this.idleMs = idleMs;
    this.held = new Set();
    this.frame = 0;
    this.timer = 0;
    this.pending = false;
    this.metrics = { steps: 0, previews: 0, commits: 0, cancels: 0 };
    this.requestFrame = host.requestFrame || globalThis.requestAnimationFrame.bind(globalThis);
    this.cancelFrame = host.cancelFrame || globalThis.cancelAnimationFrame.bind(globalThis);
    this.setTimer = host.setTimer || globalThis.setTimeout.bind(globalThis);
    this.clearTimer = host.clearTimer || globalThis.clearTimeout.bind(globalThis);
  }
  press(key, target, repeat = false) {
    if (!arrows.has(key)) return false;
    if (this.blocked && repeat && this.blocked.key === key && this.blocked.target === target.key) return true;
    this.blocked = null;
    try {
      if (this.session && !this.session.valid()) {
        this.invalidate();
        if (repeat) return true;
        this.blocked = null;
      }
      if (
        this.session &&
        ((!this.held.size && this.session.lastKey !== key) || this.session.target.key !== target.key)
      )
        this.flush();
      if (!this.session) {
        const state = this.host.begin(target, key);
        if (!state) return true;
        this.session = {
          ...state,
          value: structuredClone(state.offset),
          original: structuredClone(state.offset),
          count: 0,
          lastKey: key,
          target: state.target || target,
        };
      }
      const state = this.session,
        next = nudgeOffset(state.value, key);
      if (!state.count) state.start?.();
      state.value = next;
      state.count++;
      state.lastKey = key;
      this.metrics.steps++;
      this.held.add(key);
      this.clearTimer(this.timer);
      this.timer = 0;
      this.markPending(JSON.stringify(next) !== JSON.stringify(state.original));
      if (!this.frame)
        this.frame = this.requestFrame(() => {
          this.frame = 0;
          if (!this.session) return;
          if (!this.session.valid()) {
            this.invalidate();
            return;
          }
          try {
            this.session.preview(this.session.value);
            this.metrics.previews++;
          } catch (error) {
            this.cancel();
            this.host.error?.(error);
          }
        });
      return true;
    } catch (error) {
      this.blocked = { key, target: target.key };
      this.cancel();
      this.host.error?.(error);
      return true;
    }
  }
  release(key) {
    if (!arrows.has(key)) return;
    if (this.blocked?.key === key) this.blocked = null;
    this.held.delete(key);
    if (this.session && !this.held.size) {
      this.clearTimer(this.timer);
      this.timer = this.setTimer(() => this.flush(), this.idleMs);
    }
  }
  markPending(value) {
    if (this.pending === value) return;
    this.pending = value;
    this.host.pending?.(value);
  }
  clearSchedule() {
    this.cancelFrame(this.frame);
    this.clearTimer(this.timer);
    this.frame = this.timer = 0;
    this.held.clear();
  }
  flush() {
    const state = this.session;
    if (!state) return;
    this.session = null;
    this.clearSchedule();
    try {
      if (!state.valid()) {
        state.restore();
        state.redraw();
        this.metrics.cancels++;
        this.host.error?.(Error('A composição mudou; movimento por setas cancelado.'));
        return;
      }
      state.restore();
      if (JSON.stringify(state.value) !== JSON.stringify(state.original)) {
        const at = globalThis.performance.now();
        state.commit(state.value);
        this.metrics.lastCommitMs = globalThis.performance.now() - at;
        this.metrics.commits++;
      } else state.redraw();
    } catch (error) {
      state.redraw();
      this.metrics.cancels++;
      this.host.error?.(error);
    } finally {
      this.markPending(false);
    }
  }
  cancel({ redraw = true } = {}) {
    const state = this.session;
    this.session = null;
    this.clearSchedule();
    if (!state) return;
    try {
      state.restore();
      if (redraw) state.redraw();
      this.metrics.cancels++;
    } finally {
      this.markPending(false);
    }
  }
  invalidate({ redraw = true } = {}) {
    const state = this.session;
    if (!state || state.valid()) return;
    this.blocked = { key: state.lastKey, target: state.target.key };
    this.cancel({ redraw });
    this.host.error?.(Error('A composição mudou; movimento por setas cancelado.'));
  }
  bind(document) {
    this.listeners = [];
    const on = (target, type, run, capture = true) => {
      target.addEventListener(type, run, capture);
      this.listeners.push(() => target.removeEventListener(type, run, capture));
    };
    on(document, 'keyup', event => this.release(event.key));
    on(document, 'keydown', event => {
      if (!this.session) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.cancel();
        return;
      }
      if (arrows.has(event.key) && !event.ctrlKey && !event.altKey && !event.metaKey) return;
      this.flush();
    });
    on(document, 'pointerdown', () => this.flush());
    on(document, 'click', () => this.flush());
    on(document, 'focusin', event => {
      if (event.target.closest('input,textarea,select,.cm-editor,.monaco-editor,.studio-code-editor'))
        this.flush();
    });
    on(document.defaultView, 'blur', () => this.flush());
    on(document, 'visibilitychange', () => {
      if (document.hidden) this.flush();
    });
    on(document.defaultView, 'beforeunload', () => this.flush());
    return this;
  }
  dispose() {
    this.flush();
    for (const remove of this.listeners || []) remove();
    this.listeners = [];
  }
}
