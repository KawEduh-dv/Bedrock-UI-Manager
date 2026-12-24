const installed = new WeakMap();
import { rangeProgress } from './range-progress.js';

export function installRangeDesign(document = globalThis.document) {
  if (installed.has(document)) return installed.get(document);
  const design = new RangeDesign(document);
  installed.set(document, design);
  return design;
}
// Decorate native controls in place. There are no wrappers, synthetic input
// events, idle animation loops, or changes to HTMLInputElement.prototype.
class RangeDesign {
  constructor(document) {
    this.document = document;
    this.window = document.defaultView;
    this.states = new WeakMap();
    this.enhanced = 0;
    this.listeners = [];
    this.formats = new Map();
    this.resizeObserver = new this.window.ResizeObserver(() => this.position(true));
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'ore-range-value';
    this.tooltip.setAttribute('role', 'tooltip');
    this.tooltip.hidden = true;
    document.body.append(this.tooltip);
    this.listen(document, 'input', event => this.sync(event.target));
    this.listen(document, 'change', event => this.sync(event.target));
    this.listen(document, 'pointerover', event => {
      if (this.isRange(event.target)) {
        this.hovered = event.target;
        this.show(event.target);
      }
    });
    this.listen(document, 'pointerout', event => {
      if (event.target === this.hovered) {
        this.hovered = null;
        if (document.activeElement !== event.target) this.hide();
      }
    });
    this.listen(document, 'focusin', event => {
      if (this.isRange(event.target)) this.show(event.target);
    });
    this.listen(document, 'focusout', event => {
      if (event.target === this.active && this.hovered !== event.target) this.hide();
    });
    this.listen(
      document,
      'close',
      event => {
        if (this.active && event.target.contains(this.active)) {
          this.hovered = null;
          this.hide();
        }
      },
      true,
    );
    this.listen(this.window, 'blur', () => this.hide());
    this.listen(this.window, 'resize', () => this.position(true));
    this.listen(document, 'animationend', () => this.position(true), true);
    this.listen(document, 'scroll', () => this.position(true), true);
    this.observer = new this.window.MutationObserver(records => {
      const added = new Set(),
        removed = new Set();
      for (const record of records) {
        if (record.type === 'attributes') {
          if (this.isRange(record.target)) this.enhance(record.target);
          else this.release(record.target);
        } else {
          for (const node of record.addedNodes) if (node.nodeType === 1) added.add(node);
          for (const node of record.removedNodes) if (node.nodeType === 1) removed.add(node);
        }
      }
      for (const root of removed) {
        if (root.isConnected) continue;
        this.release(root);
        for (const input of root.querySelectorAll('input')) this.release(input);
      }
      for (const root of added) {
        if (root.isConnected) this.scan(root);
      }
      if (this.active && !this.active.isConnected) this.hide();
    });
    this.observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['type', 'min', 'max', 'step', 'value', 'disabled'],
    });
    this.scan(document.body);
  }
  listen(target, type, handler, capture = false) {
    target.addEventListener(type, handler, capture);
    this.listeners.push(() => target.removeEventListener(type, handler, capture));
  }
  isRange(node) {
    return node instanceof this.window.HTMLInputElement && node.type === 'range';
  }
  scan(root) {
    if (this.isRange(root)) this.enhance(root);
    for (const input of root.querySelectorAll('input[type=range]')) this.enhance(input);
  }
  enhance(input) {
    if (!this.states.has(input)) {
      const state = { hooks: [] };
      this.states.set(input, state);
      this.enhanced++;
      // Per-element native accessors keep programmatic playback values in sync.
      // A pre-existing framework accessor is respected and never overwritten.
      for (const key of ['value', 'valueAsNumber']) {
        if (Object.hasOwn(input, key)) continue;
        const native = Object.getOwnPropertyDescriptor(this.window.HTMLInputElement.prototype, key);
        if (!native?.get || !native?.set) continue;
        const setter = value => {
          native.set.call(input, value);
          this.sync(input);
        };
        try {
          Object.defineProperty(input, key, {
            configurable: true,
            enumerable: native.enumerable,
            get: () => native.get.call(input),
            set: setter,
          });
          state.hooks.push({ key, setter });
        } catch {
          /* Keep native behavior for non-extensible controls. */
        }
      }
    }
    this.sync(input);
  }
  sync(input) {
    if (this.disposed || !this.isRange(input)) return;
    const progress = rangeProgress(
        input.value,
        input.min === '' ? 0 : input.min,
        input.max === '' ? 100 : input.max,
      ),
      fill = Number((progress * 100).toFixed(4)) + '%';
    if (input.style.getPropertyValue('--range-fill') !== fill) input.style.setProperty('--range-fill', fill);
    if (input === this.active) {
      if (input.disabled) {
        this.hide();
        return;
      }
      const raw = Number(input.value),
        step = String(input.step),
        digits = Math.min(6, (step.split('.')[1] || '').length),
        locale = this.document.documentElement.lang || 'pt-BR',
        key = locale + '|' + digits;
      let format = this.formats.get(key);
      if (!format) {
        format = new Intl.NumberFormat(locale, { maximumFractionDigits: Math.max(digits, 2) });
        if (this.formats.size > 12) this.formats.clear();
        this.formats.set(key, format);
      }
      const value = Number.isFinite(raw) ? format.format(raw) : input.value,
        unit = input.dataset.unit || '';
      this.tooltip.textContent = value + (unit ? ' ' + unit : '');
      this.progress = progress;
      this.position();
    }
  }
  show(input) {
    if (input.disabled) return;
    this.enhance(input);
    const root = input.closest('dialog[open]') || this.document.body;
    if (this.tooltip.parentNode !== root) root.append(this.tooltip);
    this.active = input;
    this.rect = null;
    this.resizeObserver.disconnect();
    this.resizeObserver.observe(input);
    this.tooltip.hidden = false;
    this.sync(input);
  }
  position(refresh = false) {
    if (!this.active || this.tooltip.hidden) return;
    if (refresh || !this.rect) {
      this.rect = this.active.getBoundingClientRect();
      this.rtl = this.window.getComputedStyle(this.active).direction === 'rtl';
    }
    const rect = this.rect;
    if (!rect.width || !rect.height) {
      this.hide();
      return;
    }
    const progress = this.rtl ? 1 - this.progress : this.progress,
      x = rect.left + 11 + Math.max(0, rect.width - 22) * progress;
    this.tooltip.style.left = Math.max(32, Math.min(this.window.innerWidth - 32, x)) + 'px';
    this.tooltip.style.top = (rect.top >= 38 ? rect.top - 33 : rect.bottom + 5) + 'px';
  }
  hide() {
    this.active = null;
    this.rect = null;
    this.tooltip.hidden = true;
    this.resizeObserver.disconnect();
  }
  release(input) {
    const state = this.states.get(input);
    if (!state) return;
    for (const { key, setter } of state.hooks)
      if (Object.getOwnPropertyDescriptor(input, key)?.set === setter) delete input[key];
    this.states.delete(input);
    this.enhanced--;
    if (input === this.active) this.hide();
    if (input === this.hovered) this.hovered = null;
  }
  dispose() {
    this.disposed = true;
    this.observer.disconnect();
    for (const remove of this.listeners) remove();
    for (const input of this.document.querySelectorAll('input')) this.release(input);
    this.hide();
    this.tooltip.remove();
    installed.delete(this.document);
  }
}
