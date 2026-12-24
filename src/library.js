import { progressPresets, progressPreset } from './progress-presets.js';
import { get } from './model.js';
import { copyControl, preparePaste } from './operations.js';
const layoutKeys = [
  'anchor_from',
  'anchor_to',
  'offset',
  'size',
  'min_size',
  'max_size',
  'layer',
  'orientation',
  'grid_dimensions',
];
export class EditorLibrary {
  constructor(host) {
    this.host = host;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'library-dialog';
    document.body.append(this.dialog);
  }
  button(text, run) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () =>
      Promise.resolve()
        .then(run)
        .catch(e => {
          this.error.textContent = e.message;
        });
    return b;
  }
  async open() {
    this.data = await window.studio.library();
    this.render();
    this.dialog.showModal();
  }
  render() {
    this.dialog.replaceChildren();
    const title = document.createElement('h2');
    title.textContent = 'Layouts e templates';
    const note = document.createElement('p');
    note.textContent =
      'Biblioteca salva nos dados do aplicativo. Aplicações mostram as mudanças antes de alterar o JSON.';
    this.error = document.createElement('p');
    this.error.className = 'hint';
    const name = document.createElement('input');
    name.placeholder = 'Nome do preset ou template';
    name.setAttribute('aria-label', 'Nome na biblioteca');
    this.dialog.append(
      title,
      note,
      name,
      this.button('Salvar layout selecionado', async () => {
        const { document, path } = this.host.selection();
        const value = get(document.data, path);
        if (!name.value.trim() || !value || !path?.length)
          throw Error('Selecione um controle e informe o nome.');
        this.data.presets.push({
          name: name.value.trim(),
          value: Object.fromEntries(layoutKeys.filter(k => Object.hasOwn(value, k)).map(k => [k, value[k]])),
        });
        await window.studio.library(this.data);
        this.render();
      }),
      this.button('Salvar controle como template', async () => {
        const { document, path } = this.host.selection();
        if (!name.value.trim() || !path?.length) throw Error('Selecione um controle e informe um nome.');
        this.data.templates.push({ name: name.value.trim(), control: copyControl(document, path) });
        await window.studio.library(this.data);
        this.render();
      }),
    );
    const presets = [
      ...[
        'top_left',
        'top_middle',
        'top_right',
        'left_middle',
        'center',
        'right_middle',
        'bottom_left',
        'bottom_middle',
        'bottom_right',
      ].map(anchor => ({ name: anchor, value: { anchor_from: anchor, anchor_to: anchor, offset: [0, 0] } })),
      {
        name: 'Preencher pai',
        value: { anchor_from: 'top_left', anchor_to: 'top_left', offset: [0, 0], size: ['100%', '100%'] },
      },
      ...this.data.presets,
    ];
    const list = document.createElement('div');
    list.className = 'library-list';
    for (const preset of progressPresets)
      list.append(
        this.button('Preset · ' + preset.name, () => {
          this.dialog.close();
          this.host.insert(progressPreset(preset.id));
        }),
      );
    for (const preset of presets)
      list.append(
        this.button('Layout · ' + preset.name, () => {
          const { document, path } = this.host.selection();
          if (!get(document.data, path)) throw Error('Selecione um controle.');
          this.dialog.close();
          this.host.preview(
            document,
            Object.entries(preset.value).map(([key, value]) => ({ path: [...path, key], value })),
            'Aplicar layout ' + preset.name,
          );
        }),
      );
    for (const template of this.data.templates)
      list.append(
        this.button('Template · ' + template.name, () => {
          const { document, path } = this.host.selection();
          const patches = preparePaste(document, path, template.control);
          this.dialog.close();
          this.host.preview(document, patches, 'Inserir template ' + template.name);
        }),
      );
    this.dialog.append(
      list,
      this.error,
      this.button('Fechar', () => this.dialog.close()),
    );
  }
}
