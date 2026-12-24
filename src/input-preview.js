import { PREVIEW_FONT_DEFAULT } from './text.js';
export class InputPreview {
  constructor(preview, interactions, change, { paint = () => {}, document: owner = () => null } = {}) {
    Object.assign(this, { preview, interactions, change, paint, owner });
    this.reposition = () => this.position();
  }
  flush() {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.owner() === this.document) this.paint();
  }
  position() {
    if (!this.field || !this.item) return;
    const a = this.preview.coordinates().toClient({ x: this.item.x, y: this.item.y });
    const b = this.preview
      .coordinates()
      .toClient({ x: this.item.x + this.item.w, y: this.item.y + this.item.h });
    const scale = this.item.w ? (b.x - a.x) / this.item.w : 1;
    Object.assign(this.field.style, {
      left: a.x + 'px',
      top: a.y + 'px',
      width: Math.max(30, b.x - a.x) + 'px',
      height: Math.max(25, b.y - a.y) + 'px',
      fontSize: 10 * scale + 'px',
    });
  }
  update(scene) {
    if (!this.field) return;
    const item = scene.items.find(n => n.key === this.item.key);
    if (
      this.owner() !== this.document ||
      !item ||
      item.hidden ||
      item.stateHidden ||
      item.value.enabled === false
    ) {
      this.close(false);
      return;
    }
    this.item = item;
    this.position();
  }
  close(flush = true) {
    const field = this.field;
    this.field = null;
    if (field) field.onblur = null;
    if (flush) this.flush();
    else if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    field?.remove();
    this.item = null;
    window.removeEventListener('resize', this.reposition);
    window.removeEventListener('scroll', this.reposition, true);
    this.observer?.disconnect();
    this.observer = null;
  }
  open(item) {
    this.close();
    this.document = this.owner();
    this.item = item;
    const field = document.createElement('textarea');
    this.field = field;
    field.className = 'preview-text-input';
    field.setAttribute('aria-label', 'Texto da prévia');
    field.value =
      this.interactions.state(item.key).text ??
      item.vars[item.vars.$text_edit_box_content_binding_name] ??
      item.value.text ??
      '';
    if (/^[#$]/.test(field.value)) field.value = '';
    field.maxLength = Number(item.value.max_length) > 0 ? Number(item.value.max_length) : 100000;
    Object.assign(field.style, {
      position: 'fixed',
      zIndex: 300,
      fontFamily: PREVIEW_FONT_DEFAULT,
      resize: 'none',
    });
    field.oninput = () => {
      if (this.owner() !== this.document) {
        this.close(false);
        return;
      }
      // Native input and bindings commit synchronously; only canvas painting is coalesced.
      this.interactions.text(this.item, field.value);
      this.change(this.item, field.value);
      if (!this.frame)
        this.frame = requestAnimationFrame(() => {
          this.frame = 0;
          if (this.owner() === this.document) this.paint();
        });
    };
    field.onblur = () => this.close();
    field.onkeydown = e => {
      e.stopPropagation();
      if (
        e.key === 'Escape' ||
        (e.key === 'Enter' &&
          (e.ctrlKey ||
            (this.item.value.text_edit_box_multiline !== true && this.item.value.multiline !== true)))
      ) {
        e.preventDefault();
        field.blur();
      }
    };
    document.body.append(field);
    this.position();
    window.addEventListener('resize', this.reposition);
    window.addEventListener('scroll', this.reposition, true);
    this.observer = new ResizeObserver(this.reposition);
    this.observer.observe(this.preview.canvas);
    field.focus();
  }
}
