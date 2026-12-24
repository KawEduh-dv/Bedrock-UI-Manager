import { compoundId, compoundPreset } from './compound-presets.js';
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
export class CompoundPresetForm {
  constructor(parent, { change, document }) {
    this.document = document;
    this.change = change;
    this.element = el('section');
    this.element.className = 'compound-preset-form';
    parent.append(this.element);
    this.fields = {};
    for (const [key, label, type, value] of [
      ['title', 'Título do menu', 'text', 'Menu'],
      [
        'entries',
        'Opções · uma por linha',
        'textarea',
        'Introdução | Bem-vindo!\nControles | Aprenda os controles.\nDicas | Explore seu mundo.',
      ],
      ['selected', 'Opção inicial', 'select', '0'],
      ['width', 'Largura', 'number', '280'],
      ['height', 'Altura', 'number', '170'],
    ]) {
      const field = el('label', label),
        input = el(type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input');
      if (input.tagName === 'INPUT') input.type = type;
      input.ariaLabel = label;
      input.value = value;
      if (type === 'number') {
        input.min = key === 'width' ? '120' : '80';
        input.max = key === 'width' ? '1200' : '900';
      }
      if (type === 'textarea') input.rows = 4;
      this.fields[key] = input;
      field.append(input);
      this.element.append(field);
      input.addEventListener(type === 'select' ? 'change' : 'input', () => {
        this.options();
        this.change();
      });
    }
    this.note = el('p');
    this.element.append(this.note);
    this.element.hidden = true;
  }
  options() {
    const select = this.fields.selected,
      previous = select.value,
      entries = this.entries();
    select.replaceChildren(...entries.map((e, i) => new Option(e.label, String(i))));
    select.value = entries[Number(previous)] ? previous : '0';
  }
  entries() {
    return this.fields.entries.value
      .split(/\r?\n/)
      .filter(s => s.trim())
      .map(line => {
        const at = line.indexOf('|');
        return {
          label: (at < 0 ? line : line.slice(0, at)).trim(),
          body: at < 0 ? '' : line.slice(at + 1).trim(),
        };
      });
  }
  show(kind) {
    this.kind = kind;
    this.element.hidden = !kind;
    if (!kind) return;
    this.fields.title.parentElement.hidden = kind === 'tabs';
    this.note.textContent =
      kind === 'tabs'
        ? 'Abas e páginas independentes. Use Nome | conteúdo em cada linha. Depois, edite os controles de cada página no preview.'
        : 'Opções com seleção exclusiva e estado inicial. Use o In Game para abrir e escolher. A conexão com ações do jogo depende da tela.';
    this.options();
  }
  payload() {
    return compoundPreset({
      kind: this.kind,
      id: compoundId(this.document()),
      title: this.fields.title.value,
      entries: this.entries(),
      selected: Number(this.fields.selected.value),
      width: Number(this.fields.width.value),
      height: Number(this.fields.height.value),
    });
  }
}
