const grouped = v =>
  !!v.radio_toggle_group ||
  Number(v.toggle_group_forced_index) >= 0 ||
  (typeof v.toggle_group_forced_index === 'string' && /^[#$]/.test(v.toggle_group_forced_index));
import { identifier, evaluate } from './expression.js';
export function runtimeName(item) {
  return item.runtimeName || item.name.split('@')[0];
}
export function activeControl(v, state = {}) {
  const disabled = v.enabled === false,
    hover = !!state.hover,
    pressed = !!state.pressed;
  if (['toggle', 'dropdown'].includes(v.type)) {
    const checked =
      state.checked ??
      (Number(v.toggle_group_forced_index) >= 0
        ? Number(v.toggle_group_forced_index) === Number(v.toggle_group_default_selected || 0)
        : v.toggle_default_state === true);
    const base = checked ? 'checked' : 'unchecked';
    return (
      v[
        base +
          (disabled
            ? hover
              ? '_locked_hover_control'
              : '_locked_control'
            : hover
              ? '_hover_control'
              : '_control')
      ] || v[base + '_control']
    );
  }
  return disabled
    ? (hover && v.locked_hover_control) || v.locked_control || v.default_control
    : pressed
      ? v.pressed_control || v.hover_control || v.default_control
      : hover
        ? v.hover_control || v.default_control
        : v.default_control;
}
export class Interactions {
  constructor() {
    this.states = new Map();
    this.bindings = Object.create(null);
    this.events = [];
    this.hover = null;
    this.pressed = null;
  }
  setDocument(document) {
    this.documentStates ??= new WeakMap();
    if (this.currentDocument === document) return;
    if (this.hover) this.state(this.hover).hover = false;
    this.cancel();
    if (this.currentDocument)
      this.documentStates.set(this.currentDocument, {
        states: this.states,
        bindings: this.bindings,
        events: this.events,
      });
    const saved = this.documentStates.get(document);
    this.states = saved?.states || new Map();
    this.bindings = saved?.bindings || Object.create(null);
    this.events = saved?.events || [];
    this.hover = null;
    this.pressed = null;
    this.currentDocument = document;
  }
  state(key) {
    if (!this.states.has(key)) this.states.set(key, {});
    return this.states.get(key);
  }
  hit(items, point, { includeDisabled = false } = {}) {
    const inside = n =>
      point.x >= n.x &&
      point.x <= n.x + n.w &&
      point.y >= n.y &&
      point.y <= n.y + n.h &&
      (!n.clip ||
        (point.x >= n.clip.x &&
          point.x <= n.clip.x + n.clip.w &&
          point.y >= n.clip.y &&
          point.y <= n.clip.y + n.clip.h));
    const hit = [...items]
      .reverse()
      .find(
        n =>
          (['button', 'toggle', 'dropdown', 'slider', 'slider_box', 'edit_box', 'text_edit'].includes(
            n.value.type,
          ) ||
            !!n.value.hover_control ||
            (n.value.type === 'input_panel' &&
              n.kids?.some(child => child.value.renderer === 'hover_text_renderer'))) &&
          (includeDisabled || n.value.enabled !== false) &&
          !n.hidden &&
          !n.stateHidden &&
          !n.editorHidden &&
          n.alpha > 0 &&
          inside(n),
      );
    for (let p = hit?.parent; p?.key; p = p.parent)
      if (p.value.type === 'slider' && inside(p) && p.value.enabled !== false) return p;
    return hit;
  }
  move(item) {
    const key = item?.key ?? null;
    if (key === this.hover) return false;
    if (this.hover) this.state(this.hover).hover = false;
    this.hover = key;
    if (key) this.state(key).hover = true;
    return true;
  }
  down(item) {
    this.pressed = item?.key ?? null;
    if (this.pressed) this.state(this.pressed).pressed = true;
  }
  cancel() {
    if (this.pressed) this.state(this.pressed).pressed = false;
    this.pressed = null;
  }
  activate(item, items, { input = 'button.menu_select' } = {}) {
    this.lastBindingUpdates = new Set();
    if (!item || item.value.enabled === false) return [];
    const v = item.value,
      name = runtimeName(item),
      state = this.state(item.key);
    const bind = (key, value) => {
      this.bindings[key] = value;
      this.lastBindingUpdates.add(key);
    };
    if (['toggle', 'dropdown'].includes(v.type)) {
      const initial =
        typeof item.vars?.['#toggle_state'] === 'boolean'
          ? item.vars['#toggle_state']
          : Number(v.toggle_group_forced_index) >= 0
            ? Number(v.toggle_group_forced_index) === Number(v.toggle_group_default_selected || 0)
            : v.toggle_default_state === true;
      const radio = grouped(v);
      state.checked = radio ? true : !(state.checked ?? initial);
      for (const peer of items.filter(n => ['toggle', 'dropdown'].includes(n.value.type))) {
        const sameGroup =
          radio &&
          grouped(peer.value) &&
          peer.value.toggle_name === v.toggle_name &&
          (v.toggle_name || peer.parent?.key === item.parent?.key);
        if (peer.key !== item.key && !sameGroup) continue;
        if (sameGroup && peer.key !== item.key) this.state(peer.key).checked = false;
        const checked = this.state(peer.key).checked;
        if (checked !== undefined) bind('#' + runtimeName(peer) + '.toggle_state', checked);
        const bound = identifier(
          peer.raw.$toggle_state_binding_name || '$toggle_state_binding_name',
          peer.vars,
        );
        if (checked !== undefined && typeof bound === 'string' && bound.startsWith('#')) bind(bound, checked);
      }
      bind('#' + name + '.toggle_state', state.checked);
      if (typeof v.toggle_name === 'string' && v.toggle_name.startsWith('#'))
        bind(v.toggle_name, state.checked);
      const bound = identifier(
        item.raw.$toggle_state_binding_name || '$toggle_state_binding_name',
        item.vars,
      );
      if (typeof bound === 'string' && bound.startsWith('#')) bind(bound, state.checked);
    }
    const events = Array.isArray(v.button_mappings)
      ? v.button_mappings
          .map(m => ({
            ...m,
            from_button_id: identifier(m.from_button_id, item.vars || {}),
            to_button_id: identifier(m.to_button_id, item.vars || {}),
            mapping_type: identifier(m.mapping_type, item.vars || {}),
          }))
          .filter(
            m =>
              ['pressed', 'focused', undefined].includes(m.mapping_type) &&
              [input, undefined].includes(m.from_button_id) &&
              evaluate(m.ignored, item.vars || {}) !== true,
          )
          .map(m => m.to_button_id)
          .filter(s => typeof s === 'string' && s)
      : [];
    const mappedCount = events.length,
      simulatedTransition = ['toggle', 'dropdown'].includes(v.type);
    if (simulatedTransition)
      events.push(
        state.checked ? v.toggle_on_button || 'toggle.toggle_on' : v.toggle_off_button || 'toggle.toggle_off',
      );
    if (!events.length) events.push('preview.click.' + name);
    // These state-transition events are synthesized by the preview. A named
    // toggle input is not evidence that Minecraft emits it after every click.
    this.events.push(
      ...events.map((event, index) => ({
        event,
        control: name,
        time: Date.now(),
        ...(simulatedTransition && index >= mappedCount
          ? { simulatedOnly: true, origin: 'toggle-state-preview' }
          : {}),
      })),
    );
    this.events = this.events.slice(-50);
    return events;
  }
  text(item, text) {
    const key = identifier(item.raw.$text_edit_box_content_binding_name || item.raw.text_box_name, item.vars);
    this.state(item.key).text = text;
    if (typeof key === 'string' && key.startsWith('#') && !item.collectionName) this.bindings[key] = text;
    this.bindings['#' + runtimeName(item) + '.text'] = text;
    return key;
  }
  slider(item, point) {
    let value = Math.max(0, Math.min(1, (point.x - item.x) / Math.max(1, item.w)));
    const steps = Math.max(1, Number(item.value.slider_steps) || Number(item.vars['#slider_steps']) || 1);
    if (steps > 1) value = Math.round(value * steps) / steps;
    this.state(item.key).value = value;
    const key = identifier(item.raw.$slider_value_binding_name, item.vars);
    if (typeof key === 'string' && key.startsWith('#')) this.bindings[key] = value;
    this.bindings['#' + runtimeName(item) + '.slider_value'] = value;
    return value;
  }
  reset() {
    this.states.clear();
    this.bindings = Object.create(null);
    this.events = [];
    this.hover = null;
    this.pressed = null;
  }
}
